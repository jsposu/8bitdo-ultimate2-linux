import { Color, Mesh, PerspectiveCamera, Vector3 } from 'three'
import type { BufferAttribute, MeshStandardMaterial } from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { IDLE } from '../../../domain/live-input'
import { LED_DARK, buildModel, dispose, paint, pick, pose, stroke } from './model'
import type { Model } from './model'
import type { Part } from './shape'

let m: Model
beforeAll(() => {
  m = buildModel('black')
})

const piece = (p: Part) => m.parts.get(p) as NonNullable<ReturnType<Model['parts']['get']>>
const glow = (p: Part) => (piece(p).glow[0] as MeshStandardMaterial).emissiveIntensity
// cor do vértice do anel mais perto do ângulo pedido (0 = em cima, horário)
function ringAt(mesh: Mesh, deg: number): [number, number, number, number] {
  const angles = mesh.userData.deg as Float32Array
  const col = mesh.geometry.getAttribute('color') as BufferAttribute
  let best = 0
  angles.forEach((a, i) => {
    if (Math.abs(a - deg) < Math.abs((angles[best] as number) - deg)) best = i
  })
  return [col.getX(best), col.getY(best), col.getZ(best), col.itemSize === 4 ? col.getW(best) : 1]
}

describe('modelo 3D', () => {
  it('tem todas as peças clicáveis', () => {
    expect([...m.parts.keys()].sort()).toEqual([
      'A', 'B', 'Down', 'Home', 'L3', 'L4', 'LB', 'LT', 'LedL', 'LedR', 'Left', 'PL', 'PR', 'Profile', 'R3', 'R4', 'RB',
      'RT', 'Right', 'Select', 'Star', 'Start', 'Up', 'X', 'Y',
    ])
    expect(m.rings).toHaveLength(2)
  })

  it('o branco troca o corpo e mantém os botões de frente pretos', () => {
    const white = buildModel('white', 30)
    const body = (model: Model) => ((model.root.children[0]?.children[0] as Mesh).material as MeshStandardMaterial).color.getHexString()
    expect(body(white)).toBe('e7e6e1')
    expect(body(m)).toBe('0c0c0d')
    const face = (model: Model) => ((model.parts.get('A')?.obj.children[0] as Mesh).material as MeshStandardMaterial).color.getHexString()
    expect(face(white)).toBe(face(m))
    dispose(white)
  })

  it('pinta os anéis LED por LED, misturando os vizinhos; apagado não brilha', () => {
    const colors = Array<string | null>(24).fill(null)
    colors[0] = '#ff0000'
    colors[3] = '#0000ff'
    paint(m, colors)
    const [band, glowRing] = [(m.rings[0] as Model['rings'][number]).band, (m.rings[0] as Model['rings'][number]).glow]
    const red = new Color('#ff0000')
    expect(ringAt(band, 0).slice(0, 3)).toEqual([red.r, red.g, red.b].map((v) => expect.closeTo(v, 1)))
    expect(ringAt(band, 90)[2]).toBeCloseTo(1, 1)
    const dark = new Color(LED_DARK)
    expect(ringAt(band, 200)[0]).toBeCloseTo(dark.r, 2)
    // brilho somado em preto: não acende nada
    expect(ringAt(glowRing, 200).slice(0, 3)).toEqual([0, 0, 0])
    // a meio caminho entre o LED 1 (vermelho) e o 2 (apagado)
    expect(ringAt(band, 15)[0]).toBeLessThan(red.r)
    // o outro anel ficou todo apagado
    expect(ringAt((m.rings[1] as Model['rings'][number]).band, 0)[0]).toBeCloseTo(dark.r, 2)
    paint(m, (i) => (i < 12 ? '#00ff00' : null))
    expect(ringAt(band, 180)[1]).toBeCloseTo(1, 1)
  })

  it('apertar afunda e acende; hover só acende de leve', () => {
    const z = piece('A').rest[2]
    pose(m, { ...IDLE, pressed: ['A'] }, null, 'B', '#00acac')
    expect(piece('A').obj.position.z).toBe(z - 4)
    expect(glow('A')).toBe(0.55)
    expect(glow('B')).toBe(0.28)
    expect((piece('B').glow[0] as MeshStandardMaterial).emissive.getHexString()).toBe('00acac')
    pose(m, IDLE, 'LB', null, '#00acac')
    expect(piece('A').obj.position.z).toBe(z)
    expect(piece('LB').obj.position.y).toBe(piece('LB').rest[1] - 4)
    expect(glow('A')).toBe(0)
  })

  it('D-pad inclina pro lado apertado e acende inteiro', () => {
    pose(m, { ...IDLE, pressed: ['Up', 'Right'] }, null, null, '#fff')
    expect(m.dpad.rotation.x).toBeLessThan(0)
    expect(m.dpad.rotation.y).toBeGreaterThan(0)
    expect(glow('Up')).toBe(0.55)
    pose(m, { ...IDLE, pressed: ['Down'] }, 'Left', null, '#fff')
    expect(m.dpad.rotation.x).toBeGreaterThan(0)
    expect(m.dpad.rotation.y).toBeLessThan(0)
    pose(m, IDLE, null, 'Right', '#fff')
    expect(glow('Up')).toBe(0.28)
    expect(m.dpad.rotation.x).toBe(0)
  })

  it('analógicos inclinam com o eixo e gatilhos giram com o quanto foram puxados', () => {
    pose(m, { ...IDLE, left: [1, 0], right: [0, -1], lt: 0.5 }, 'RT', null, '#fff')
    expect(m.sticks.L3.rotation.y).toBeCloseTo(0.38)
    expect(m.sticks.R3.rotation.x).toBeCloseTo(-0.38)
    expect(m.triggers.LT.rotation.x).toBeCloseTo(0.21)
    expect(m.triggers.RT.rotation.x).toBeCloseTo(0.42)
    pose(m, IDLE, 'LT', null, '#fff')
    expect(m.triggers.LT.rotation.x).toBeCloseTo(0.42)
    expect(m.triggers.RT.rotation.x).toBe(0)
  })

  it('acha a peça embaixo do ponteiro', () => {
    const cam = new PerspectiveCamera(20, 4 / 3, 1, 200)
    cam.position.set(0, 0, 33)
    cam.updateMatrixWorld()
    m.root.updateMatrixWorld(true)
    const ndc = (p: Part) => {
      const v = piece(p).obj.getWorldPosition(new Vector3()).project(cam)
      return [v.x, v.y] as [number, number]
    }
    expect(pick(m, cam, ndc('Y'))).toBe('Y')
    expect(pick(m, cam, ndc('Home'))).toBe('Home')
    expect(pick(m, cam, ndc('L3'))).toBe('L3')
    // fora do controle e no corpo liso: nada
    expect(pick(m, cam, [0.98, 0.98])).toBeNull()
    expect(pick(m, cam, [0, -0.15])).toBeNull()
  })

  it('traço com pontas redondas', () => {
    const g = stroke([[[0, 0], [10, 0]]], 2)
    // 2 pontas de 12 triângulos + o retângulo
    expect(g.getAttribute('position').count).toBe((24 + 2) * 3)
  })

  it('libera geometria e materiais', () => {
    const model = buildModel('black', 30)
    const spy = vi.fn()
    model.root.traverse((o) => {
      if (o instanceof Mesh) o.geometry.addEventListener('dispose', spy)
    })
    dispose(model)
    expect(spy).toHaveBeenCalled()
  })
})
