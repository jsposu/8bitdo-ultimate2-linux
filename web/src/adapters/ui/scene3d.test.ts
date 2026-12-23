import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { IDLE } from '../../domain/live-input'
import { ACCENT, COLORS, LED_OFF, buildModel, geometry, labelSprite, pose } from './scene3d'
import type { ModelData, PartData } from './scene3d'

const tri: Pick<PartData, 'verts' | 'tris'> = { verts: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], tris: [0, 1, 2, 1, 3, 2] }
const part = (over: Partial<PartData>): PartData => ({ name: '', role: 'btn', smooth: false, side: 'front', ...tri, ...over })
const hex = (c: THREE.Color) => `#${c.getHexString()}`
function get<K, V>(map: Map<K, V>, key: K): V {
  const v = map.get(key)
  if (v === undefined) throw new Error(`sem ${String(key)}`)
  return v
}
const led = (m: { leds: THREE.MeshStandardMaterial[] }, i: number) => m.leds[i] as THREE.MeshStandardMaterial

afterEach(() => vi.restoreAllMocks())

describe('modelo 3D', () => {
  it('monta todas as peças do model3d.json: botões, analógicos e os 24 LEDs', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const m = buildModel()
    expect([...m.parts.keys()]).toEqual(expect.arrayContaining(['A', 'B', 'X', 'Y', 'LT', 'RT', 'LB', 'RB', 'L3', 'R3', 'P1', 'P2', 'Up', 'Home']))
    expect([...m.sticks.keys()].sort()).toEqual(['L3', 'R3'])
    expect(m.leds).toHaveLength(24)
    expect(m.leds.every((l) => l instanceof THREE.MeshStandardMaterial)).toBe(true)
  })

  it('peça curva divide vértices (sombra suave), peça reta não (quina viva)', () => {
    expect(geometry(part({ smooth: true })).index).not.toBeNull()
    const flat = geometry(part({}))
    expect(flat.index).toBeNull()
    expect(flat.getAttribute('normal').count).toBe(6)
  })

  it('cor pelo papel da peça, com o cinza de botão pra papel desconhecido; rótulo na frente da peça', () => {
    const labels: string[] = []
    const make = (text: string) => {
      labels.push(text)
      return new THREE.Object3D()
    }
    const data: ModelData = {
      parts: [
        part({ name: 'A', role: 'face', label: 'A', anchor: [1, 2, 3], normal: [0, 0, 1] }),
        part({ name: 'P1', role: '???', label: 'PR', anchor: [], normal: [0, 0, -1] }),
        part({ name: 'Home', role: 'home', label: 'H', anchor: [0, 0, 0] }),
        part({ name: 'L3', role: 'stick', pivot: [5, 6, 7], smooth: true }),
        part({ name: 'R3', role: 'stick', pivot: [] }),
        part({ role: 'led', led: 0 }),
        part({ role: 'body', label: 'x', anchor: [0, 0, 0] }),
      ],
    }
    const m = buildModel(data, make)
    expect(labels).toEqual(['A', 'PR', 'H', 'x'])
    const a = get(m.parts, 'A')
    expect(hex(a.base)).toBe(COLORS.face)
    expect(a.mesh.children[0]?.position.toArray()).toEqual([1, 2, 4.5])
    expect(hex(get(m.parts, 'P1').base)).toBe(COLORS.btn)
    expect(get(m.parts, 'P1').sink).toBeGreaterThan(0)                 // o paddle de trás afunda pra trás
    expect(get(m.parts, 'P1').mesh.children[0]?.position.z).toBe(-1.5)
    expect(get(m.parts, 'Home').mesh.children[0]?.position.z).toBe(1.5)
    expect(get(m.sticks, 'L3').position.toArray()).toEqual([5, 6, 7])
    expect(get(m.parts, 'L3').mesh.position.toArray()).toEqual([-5, -6, -7])
    expect(get(m.sticks, 'R3').position.toArray()).toEqual([0, 0, 0])
    expect(get(buildModel(data, () => null).parts, 'A').mesh.children).toHaveLength(0)
  })

  it('pose: apertado acende e afunda, gatilho acende pela pressão, analógico inclina, LED com a cor ou apagado', () => {
    const m = buildModel(undefined, () => null)
    const leds = Array<string | null>(24).fill(null)
    leds[0] = '#ff0000'
    pose(m, { ...IDLE, pressed: ['A', 'L3'], lt: 0.5, rt: 0.01, left: [1, -1], right: [0, 0] }, leds)
    const a = get(m.parts, 'A')
    expect(hex(a.mesh.material.color)).toBe(ACCENT)
    expect(a.mesh.position.z).toBe(a.rest + a.sink)
    const l3 = get(m.parts, 'L3')
    expect(l3.mesh.position.z).toBe(l3.rest)                           // analógico apertado não afunda
    const lt = hex(get(m.parts, 'LT').mesh.material.color)
    expect(lt).not.toBe(COLORS.trigger)
    expect(lt).not.toBe(ACCENT)
    expect(hex(get(m.parts, 'RT').mesh.material.color)).toBe(COLORS.trigger)
    expect(get(m.sticks, 'L3').rotation.x).toBeCloseTo(-0.3)
    expect(get(m.sticks, 'L3').rotation.y).toBeCloseTo(0.3)
    expect(get(m.sticks, 'R3').rotation.x).toBe(0)
    expect(hex(led(m, 0).emissive)).toBe('#ff0000')
    expect(hex(led(m, 1).emissive)).toBe(LED_OFF)
    expect(led(m, 0).emissiveIntensity).toBeGreaterThan(led(m, 1).emissiveIntensity)
    pose(m, IDLE, [])
    expect(hex(a.mesh.material.color)).toBe(COLORS.face)
    expect(a.mesh.position.z).toBe(a.rest)
  })

  it('rótulo: textura de canvas com o texto; sem canvas 2D fica sem rótulo', () => {
    const ctx = { fillText: vi.fn() } as unknown as CanvasRenderingContext2D
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
    const sprite = labelSprite('A')
    expect(sprite).toBeInstanceOf(THREE.Sprite)
    expect(ctx.fillText).toHaveBeenCalledWith('A', 32, 34)
    spy.mockReturnValue(null)
    expect(labelSprite('A')).toBeNull()
  })
})
