// Modelo 3D do controle em three.js, montado do model3d.json (gerado pelo tools/export_model3d.py do app desktop:
// o mesmo modelo dos dois lados). Nada aqui precisa de WebGL, só o renderer do Pad3D.
import * as THREE from 'three'
import type { LiveInput } from '../../domain/live-input'
import model3d from './model3d.json'

export interface PartData {
  name: string
  role: string
  smooth: boolean
  side: string
  verts: number[]
  tris: number[]
  label?: string
  anchor?: number[]
  normal?: number[]
  led?: number
  pivot?: number[]
}

export interface ModelData {
  parts: PartData[]
}

// controle preto (skin "dark" do app desktop)
export const COLORS: Readonly<Record<string, string>> = {
  body: '#232323', btn: '#2e2e2e', face: '#2e2e2e', dpad: '#2e2e2e', stick: '#1e1e1e', shoulder: '#2e2e2e',
  trigger: '#262626', home: '#2e2e2e', well: '#161616', dot: '#3a3a3a', led: '#151515',
}
export const LABEL = '#ececec'
export const ACCENT = '#7c5cd6'
export const LED_OFF = '#2a2a2a'
// quanto um botão afunda apertado e quanto o analógico inclina no fim do curso (rad)
const SINK = 2
const TILT = 0.3

interface Live {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  base: THREE.Color
  rest: number
  sink: number
}

export interface Model {
  root: THREE.Group
  parts: Map<string, Live>
  sticks: Map<string, THREE.Group>
  leds: THREE.MeshStandardMaterial[]
}

export function geometry(p: PartData): THREE.BufferGeometry {
  let g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.verts, 3))
  g.setIndex(p.tris)
  // sem vértice compartilhado a luz fica chapada por face: quina viva onde a peça não é curva
  if (!p.smooth) g = g.toNonIndexed()
  g.computeVertexNormals()
  return g
}

export type LabelMaker = (text: string) => THREE.Object3D | null

// texto do botão numa textura de canvas; sem canvas 2D (jsdom) fica sem rótulo
export function labelSprite(text: string): THREE.Object3D | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = LABEL
  ctx.font = 'bold 34px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 32, 34)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true }))
  sprite.scale.set(16, 16, 1)
  return sprite
}

export function buildModel(data: ModelData = model3d as ModelData, makeLabel: LabelMaker = labelSprite): Model {
  const root = new THREE.Group()
  const model: Model = { root, parts: new Map(), sticks: new Map(), leds: [] }
  for (const p of data.parts) {
    const led = p.led !== undefined
    const material = new THREE.MeshStandardMaterial(led
      ? { color: COLORS.led, emissive: LED_OFF, roughness: 0.4 }
      : { color: COLORS[p.role] ?? COLORS.btn, roughness: p.role === 'body' ? 0.62 : 0.45, metalness: 0.04 })
    const mesh = new THREE.Mesh(geometry(p), material)
    let holder: THREE.Object3D = root
    if (p.pivot) {
      const [x = 0, y = 0, z = 0] = p.pivot
      const group = new THREE.Group()
      group.position.set(x, y, z)
      mesh.position.set(-x, -y, -z)
      root.add(group)
      model.sticks.set(p.name, group)
      holder = group
    }
    holder.add(mesh)
    if (led) model.leds[p.led as number] = material
    if (p.name) {
      const back = (p.normal?.[2] ?? 1) < 0
      model.parts.set(p.name, { mesh, base: material.color.clone(), rest: mesh.position.z, sink: back ? SINK : -SINK })
    }
    if (p.label && p.anchor) {
      const label = makeLabel(p.label)
      if (label) {
        const [x = 0, y = 0, z = 0] = p.anchor
        const [, , nz = 1] = p.normal ?? []
        label.position.set(x, y, z + nz * 1.5)
        mesh.add(label)
      }
    }
  }
  return model
}

const tmp = new THREE.Color()
const accent = new THREE.Color(ACCENT)

// estado ao vivo: o q tá apertado acende e afunda, gatilho acende conforme a pressão, analógico inclina, LEDs com a cor
export function pose(m: Model, input: LiveInput, leds: readonly (string | null)[]): void {
  for (const [name, part] of m.parts) {
    const lit = (input.pressed as readonly string[]).includes(name)
    const level = name === 'LT' ? input.lt : name === 'RT' ? input.rt : 0
    const color = part.mesh.material.color
    if (lit) color.copy(accent)
    else if (level > 0.02) color.copy(tmp.copy(part.base).lerp(accent, level))
    else color.copy(part.base)
    part.mesh.position.z = lit && !m.sticks.has(name) ? part.rest + part.sink : part.rest
  }
  for (const [name, group] of m.sticks) {
    const [x, y] = name === 'L3' ? input.left : input.right
    group.rotation.set(y * TILT, x * TILT, 0)
  }
  m.leds.forEach((material, i) => {
    const c = leds[i]
    material.emissive.set(c ?? LED_OFF)
    material.emissiveIntensity = c ? 2.6 : 1
  })
}
