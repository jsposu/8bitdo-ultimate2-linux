// O Ultimate 2 em 3D, montado peça por peça com as medidas de shape.ts. Tudo aqui é geometria e material do three.js,
// sem WebGL: dá pra montar e testar fora do navegador. Quem desenha na tela é o Pad3D.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Raycaster,
  RingGeometry, Shape, ShapeGeometry, Vector2,
} from 'three'
import type { Material } from 'three'
import type { LiveInput } from '../../../domain/live-input'
import {
  CX, CY, DOT, DPAD, DPAD_ARM, DPAD_HALF, DPAD_WELL, FACE, FACE_COLOR, FACE_R, FRONT, HOME, HOME_RING, OUTLINE, PILL,
  PLAYER_LEDS, RING, SCALE, SMALL, SMALL_R, STEEP, STICKS, backDepth, backSlope, frontHeight, frontSlope, inside, nearest,
} from './shape'
import type { Part, Pt } from './shape'
import type { Shell } from './support'

export type { Shell }
// cor de um LED do anel apagado: o difusor fosco
export const LED_DARK = '#161616'
const STICK_TILT = 0.38

// px da foto -> coordenadas do grupo em px (centro do controle na origem, y pra cima)
const at = ([x, y]: Pt): [number, number] => [x - CX, CY - y]

interface Look {
  body: string
  trim: string
  icon: string
}
const LOOKS: Record<Shell, Look> = {
  black: { body: '#0c0c0d', trim: '#0c0c0d', icon: '#3a3a40' },
  white: { body: '#e7e6e1', trim: '#efeeea', icon: '#9a9aa0' },
}

// ---------- geometria ----------

// corpo "inflado" a partir do contorno: uma malha na frente e outra nas costas, q se encontram na borda. Os pontos
// de fora do contorno são puxados pra cima dele, então a silhueta sai lisa mesmo com a grade grossa
function body(step: number): { front: BufferGeometry; back: BufferGeometry } {
  const xs = OUTLINE.map((p) => p[0])
  const ys = OUTLINE.map((p) => p[1])
  const x0 = Math.min(...xs) - step
  const y0 = Math.min(...ys) - step
  const nx = Math.ceil((Math.max(...xs) + step - x0) / step) + 1
  const ny = Math.ceil((Math.max(...ys) + step - y0) / step) + 1
  const n = nx * ny
  const pos = { front: new Float32Array(n * 3), back: new Float32Array(n * 3) }
  // normal exata da superfície (sem o facetado da grade): o arredondado depende só da distância até a borda
  const nor = { front: new Float32Array(n * 3), back: new Float32Array(n * 3) }
  const isIn = new Uint8Array(n)
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const p: Pt = [x0 + i * step, y0 + j * step]
      const near = nearest(p)
      const inner = inside(p)
      isIn[k] = inner ? 1 : 0
      const q = inner ? p : near.at
      const d = inner ? near.d : 0
      const [x, y] = at(q)
      pos.front.set([x, y, frontHeight(d)], k * 3)
      pos.back.set([x, y, -backDepth(q, d)], k * 3)
      // direção pra dentro (em y pra cima); na borda vira a normal pra fora, igual nas duas malhas
      const len = Math.max(near.d, 1e-9)
      const gx = (inner ? p[0] - near.at[0] : near.at[0] - p[0]) / len
      const gy = -(inner ? p[1] - near.at[1] : near.at[1] - p[1]) / len
      const fs = inner ? frontSlope(d) : STEEP
      const bs = inner ? backSlope(q, d) : STEEP
      const f = Math.hypot(fs, 1)
      const b = Math.hypot(bs, 1)
      nor.front.set([(-fs * gx) / f, (-fs * gy) / f, 1 / f], k * 3)
      nor.back.set([(-bs * gx) / b, (-bs * gy) / b, -1 / b], k * 3)
    }
  }
  const front: number[] = []
  const back: number[] = []
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i
      const b = a + 1
      const c = a + nx
      const d = c + 1
      if (!(isIn[a] || isIn[b] || isIn[c] || isIn[d])) continue
      front.push(a, c, b, b, c, d)
      back.push(a, b, c, b, d, c)
    }
  }
  const make = (p: Float32Array, normal: Float32Array, index: number[]) => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('normal', new BufferAttribute(normal, 3))
    g.setIndex(index)
    return g
  }
  return { front: make(pos.front, nor.front, front), back: make(pos.back, nor.back, back) }
}

// perfil (raio, altura) em px girado em volta do eixo z
function lathe(profile: [number, number][], segments = 64): BufferGeometry {
  const g = new LatheGeometry(profile.map(([r, z]) => new Vector2(r, z)), segments)
  g.rotateX(Math.PI / 2)
  return g
}

// traço com pontas redondas, pra letras e ícones (pontos em px, y pra cima)
export function stroke(lines: readonly (readonly Pt[])[], width: number): BufferGeometry {
  const pos: number[] = []
  const h = width / 2
  const dot = ([x, y]: Pt) => {
    for (let s = 0; s < 12; s++) {
      const a1 = (s / 12) * Math.PI * 2
      const a2 = ((s + 1) / 12) * Math.PI * 2
      pos.push(x, y, 0, x + h * Math.cos(a1), y + h * Math.sin(a1), 0, x + h * Math.cos(a2), y + h * Math.sin(a2), 0)
    }
  }
  for (const line of lines) {
    line.forEach((a, i) => {
      dot(a)
      const b = line[i + 1]
      if (!b) return
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const nx = (-(b[1] - a[1]) / len) * h
      const ny = ((b[0] - a[0]) / len) * h
      pos.push(a[0] + nx, a[1] + ny, 0, a[0] - nx, a[1] - ny, 0, b[0] - nx, b[1] - ny, 0)
      pos.push(a[0] + nx, a[1] + ny, 0, b[0] - nx, b[1] - ny, 0, b[0] + nx, b[1] + ny, 0)
    })
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 2 ? 1 : 0))), 3))
  return g
}

const arcPts = (cx: number, cy: number, r: number, from: number, to: number, n = 10): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })

// letras dos botões de frente, em unidades da altura da letra (centro na origem)
const LETTERS: Record<'A' | 'B' | 'X' | 'Y', Pt[][]> = {
  Y: [[[-0.36, 0.5], [0, 0.02], [0.36, 0.5]], [[0, 0.02], [0, -0.5]]],
  X: [[[-0.36, 0.5], [0.36, -0.5]], [[0.36, 0.5], [-0.36, -0.5]]],
  A: [[[-0.38, -0.5], [0, 0.5], [0.38, -0.5]], [[-0.22, -0.12], [0.22, -0.12]]],
  B: [
    [[-0.3, -0.5], [-0.3, 0.5], [0.08, 0.5], ...arcPts(0.08, 0.27, 0.23, 90, -90), [-0.3, 0.04]],
    [[-0.3, 0.04], [0.1, 0.04], ...arcPts(0.1, -0.23, 0.27, 90, -90), [-0.3, -0.5]],
  ],
}
const scaled = (lines: Pt[][], s: number) => lines.map((l) => l.map(([x, y]): Pt => [x * s, y * s]))

function polygon(points: readonly Pt[]): ShapeGeometry {
  return new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))))
}

function star(outer: number, inner: number): ShapeGeometry {
  return polygon(Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? inner : outer
    return [r * Math.cos(a), r * Math.sin(a)]
  }))
}

// retângulo de cantos redondos centrado na origem
function rounded(w: number, h: number, r: number): Shape {
  const s = new Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

// cruz do D-pad com os cantos de dentro e de fora arredondados
function cross(arm: number, half: number, r: number): Shape {
  const corners: Pt[] = [
    [half, arm], [half, half], [arm, half], [arm, -half], [half, -half], [half, -arm],
    [-half, -arm], [-half, -half], [-arm, -half], [-arm, half], [-half, half], [-half, arm],
  ]
  const s = new Shape()
  corners.forEach((c, i) => {
    const prev = corners[(i + corners.length - 1) % corners.length] as Pt
    const next = corners[(i + 1) % corners.length] as Pt
    const toward = (p: Pt): Pt => {
      const len = Math.hypot(p[0] - c[0], p[1] - c[1])
      return [c[0] + ((p[0] - c[0]) / len) * r, c[1] + ((p[1] - c[1]) / len) * r]
    }
    const a = toward(prev)
    const b = toward(next)
    if (i === 0) s.moveTo(a[0], a[1])
    else s.lineTo(a[0], a[1])
    s.quadraticCurveTo(c[0], c[1], b[0], b[1])
  })
  s.closePath()
  return s
}

// faixa q acompanha a borda de cima entre x1 e x2 (px da foto): de `from` a `to` px pra fora do contorno. A parte
// de fora sobe em corcova (fina nas pontas, alta no meio), como os ombros do controle
function band(x1: number, x2: number, from: number, to: number): Shape {
  const top = OUTLINE.filter(([x, y]) => x >= x1 && x <= x2 && y < 470)
  // o ponto i empurrado d px pra fora: nessa faixa o contorno vai da direita pra esquerda, então a normal pra
  // fora é a tangente girada (-ty, tx)
  const push = (i: number, d: number): Vector2 => {
    const p = top[i] as Pt
    const a = top[Math.max(0, i - 1)] as Pt
    const b = top[Math.min(top.length - 1, i + 1)] as Pt
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [x, y] = at([p[0] - ((b[1] - a[1]) / len) * d, p[1] + ((b[0] - a[0]) / len) * d])
    return new Vector2(x, y)
  }
  const last = top.length - 1
  const outer = top.map((_, i) => push(i, from + (to - from) * Math.pow(Math.sin(Math.PI * (0.12 + (i / last) * 0.88)), 0.45)))
  const inner = top.map((_, i) => push(i, from)).reverse()
  return new Shape([...outer, ...inner])
}

// ---------- materiais ----------

// DoubleSide: as peças de torno têm as faces pra dentro ou pra fora conforme o perfil; assim não some nenhuma
const matte = (color: string, roughness = 0.74) => new MeshPhysicalMaterial({ color, roughness, metalness: 0, side: DoubleSide })
const gloss = (color: string) => new MeshPhysicalMaterial({
  color, roughness: 0.3, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 0.22, side: DoubleSide,
})
const flat = (color: string) => new MeshBasicMaterial({ color, side: DoubleSide })
const light = (color: string) => new MeshBasicMaterial({ color, toneMapped: false, side: DoubleSide })

// ---------- modelo ----------

interface Piece {
  obj: Object3D
  // materiais q acendem com hover/aperto
  glow: MeshStandardMaterial[]
  // posição de repouso, pra afundar e voltar
  rest: [number, number, number]
  // pra onde o botão anda quando aperta (px)
  travel: [number, number, number]
}

export interface Model {
  root: Group
  parts: Map<Part, Piece>
  // anéis dos analógicos: faixa e brilho de cada lado
  rings: { band: Mesh; glow: Mesh }[]
  sticks: Record<'L3' | 'R3', Group>
  triggers: Record<'LT' | 'RT', Group>
  dpad: Group
}

const BUTTON_TRAVEL: [number, number, number] = [0, 0, -4]

function addPart(model: Model, part: Part, obj: Object3D, glow: MeshStandardMaterial[], travel = BUTTON_TRAVEL) {
  obj.traverse((o) => (o.userData.part = part))
  model.parts.set(part, { obj, glow, rest: [obj.position.x, obj.position.y, obj.position.z], travel })
}

function ringMeshes(inner: number, outer: number, glowWidth: number): { band: Mesh; glow: Mesh } {
  const bandGeo = new RingGeometry(inner, outer, 96, 1)
  bandGeo.setAttribute('color', new BufferAttribute(new Float32Array(bandGeo.getAttribute('position').count * 3), 3))
  const mid = (inner + outer) / 2
  const glowGeo = new RingGeometry(Math.max(0, mid - glowWidth), mid + glowWidth, 96, 8)
  const count = glowGeo.getAttribute('position').count
  glowGeo.setAttribute('color', new BufferAttribute(new Float32Array(count * 4), 4))
  const band = new Mesh(bandGeo, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))
  const glow = new Mesh(glowGeo, new MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }))
  glow.renderOrder = 2
  // o brilho é só luz: não pega clique
  glow.raycast = () => {}
  // ângulo (0 em cima, horário) e intensidade de cada vértice, calculados uma vez só
  const prepare = (mesh: Mesh, fade: boolean) => {
    const pos = mesh.geometry.getAttribute('position')
    const deg = new Float32Array(pos.count)
    const alpha = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      deg[i] = (((90 - (Math.atan2(y, x) * 180) / Math.PI) % 360) + 360) % 360
      alpha[i] = fade ? Math.exp(-(((Math.hypot(x, y) - mid) / (glowWidth * 0.45)) ** 2)) * 0.85 : 1
    }
    mesh.userData.deg = deg
    mesh.userData.alpha = alpha
  }
  prepare(band, false)
  prepare(glow, true)
  return { band, glow }
}

export function buildModel(shell: Shell = 'black', step = 9): Model {
  const look = LOOKS[shell]
  const px = new Group()
  px.scale.setScalar(1 / SCALE)
  const root = new Group()
  root.add(px)
  const model: Model = { root, parts: new Map(), rings: [], sticks: {} as Model['sticks'], triggers: {} as Model['triggers'], dpad: new Group() }
  const put = (obj: Object3D, p: Pt, z = FRONT) => {
    const [x, y] = at(p)
    obj.position.set(x, y, z)
    px.add(obj)
    return obj
  }

  // corpo
  const shellMat = matte(look.body)
  const { front, back } = body(step)
  px.add(new Mesh(front, shellMat), new Mesh(back, shellMat))

  // analógicos: colar alto em volta, anel de luz, poço e o miolo com haste de metal
  const collarMat = matte(look.body, 0.5)
  const rubber = new MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.85, side: DoubleSide })
  const metal = new MeshStandardMaterial({ color: '#b8bbc1', metalness: 1, roughness: 0.3, side: DoubleSide })
  ;(['L3', 'R3'] as const).forEach((part, i) => {
    const c = STICKS[part]
    put(new Mesh(lathe([[104, 0.5], [97, 4], [89, 7], [82, 7], [80.5, 4]]), collarMat), c)
    put(new Mesh(lathe([[64, 4], [62, 0], [58, -12], [0, -12]]), matte('#0b0b0c', 0.8)), c)
    const ring = ringMeshes(RING.inner, RING.outer, 21)
    ring.band.userData.side = i
    put(ring.band, c, FRONT + 3)
    put(ring.glow, c, FRONT + 9)
    model.rings.push(ring)
    addPart(model, i ? 'LedR' : 'LedL', ring.band, [])
    const capMat = rubber.clone()
    const stick = new Group()
    const shaft = new Mesh(new CylinderGeometry(17, 19, 56, 32), metal)
    shaft.rotation.x = Math.PI / 2
    shaft.position.z = 26
    const cap = new Mesh(lathe([[0, 77], [25, 78], [42, 80.5], [50, 82.5], [55, 81], [57, 77], [57, 58], [54, 53], [30, 50], [18, 50]]), capMat)
    stick.add(shaft, cap)
    put(stick, c, FRONT - 30)
    model.sticks[part] = stick
    addPart(model, part, stick, [capMat], [0, 0, -7])
  })

  // botões de frente: domo preto brilhante com a letra colorida
  const faceGap = flat('#050506')
  ;(Object.keys(FACE) as (keyof typeof FACE)[]).forEach((part) => {
    put(new Mesh(new RingGeometry(FACE_R - 0.5, FACE_R + 4, 48), faceGap), FACE[part], FRONT + 0.4)
    const mat = gloss('#0e0e10')
    const button = new Group()
    const letter = new Mesh(stroke(scaled(LETTERS[part], 40), 8.5), light(FACE_COLOR[part]))
    letter.position.z = 20.4
    button.add(new Mesh(lathe([[0, 20], [20, 19.5], [30, 18], [35, 15], [37, 11], [37, 0]]), mat), letter)
    addPart(model, part, put(button, FACE[part]), [mat])
  })

  // botões pequenos do meio, com o ícone em relevo
  const iconMat = new MeshStandardMaterial({ color: look.icon, roughness: 0.5, side: DoubleSide })
  const icons: Record<keyof typeof SMALL, BufferGeometry> = {
    Select: stroke([[[-8, 0], [8, 0]]], 4),
    Start: stroke([[[-8, 0], [8, 0]], [[0, -8], [0, 8]]], 4),
    Shot: stroke([[[-8, -8], [8, -8], [8, 8], [-8, 8], [-8, -8]], [[-8, 8], [8, -8]]], 2.6),
    Star: star(10, 4.3),
  }
  ;(Object.keys(SMALL) as (keyof typeof SMALL)[]).forEach((key) => {
    put(new Mesh(new RingGeometry(SMALL_R - 0.5, SMALL_R + 3, 40), faceGap), SMALL[key], FRONT + 0.4)
    const mat = matte(look.trim, 0.58)
    const button = new Group()
    const icon = new Mesh(icons[key], iconMat)
    icon.position.z = 9.2
    button.add(new Mesh(lathe([[0, 9], [18, 8.6], [23, 7], [25, 4], [25, 0]]), mat), icon)
    put(button, SMALL[key])
    // o botão de print não é configurável: fica de enfeite
    if (key !== 'Shot') addPart(model, key, button, [mat])
  })

  // Home: anel de luz branco em volta do botão com o logo de pixels
  put(new Mesh(new RingGeometry(HOME_RING.outer, HOME_RING.outer + 3, 48), faceGap), HOME, FRONT + 0.4)
  put(new Mesh(new RingGeometry(HOME_RING.inner, HOME_RING.outer, 64), light('#f2f5ff')), HOME, FRONT + 1.5)
  const homeGlow = ringMeshes(HOME_RING.inner, HOME_RING.outer, 9).glow
  paintRing(homeGlow, (_, out) => out.set('#dfe8ff'))
  put(homeGlow, HOME, FRONT + 4)
  const homeMat = gloss('#121214')
  const home = new Group()
  const logo = new Mesh(polygonPixels(), iconMat)
  logo.position.z = 9.2
  home.add(new Mesh(lathe([[0, 9], [20, 8.7], [25, 7], [27, 3], [27.4, 0]]), homeMat), logo)
  addPart(model, 'Home', put(home, HOME), [homeMat])

  // furinho do meio, botão de perfil (pílula) e os três LEDs de jogador
  put(new Mesh(new CircleGeometry(5, 20), flat('#050505')), DOT, FRONT + 0.4)
  put(new Mesh(new ShapeGeometry(rounded(58, 30, 15)), faceGap), PILL, FRONT + 0.4)
  const pillMat = matte(look.trim, 0.58)
  const pill = new Mesh(new ExtrudeGeometry(rounded(50, 23, 11.5), { depth: 4, bevelThickness: 2.5, bevelSize: 2, bevelSegments: 3 }), pillMat)
  addPart(model, 'Profile', put(pill, PILL, FRONT + 1), [pillMat])
  PLAYER_LEDS.forEach((p) => put(new Mesh(new CircleGeometry(3.6, 16), flat(shell === 'black' ? '#2c2c31' : '#c9c9ce')), p, FRONT + 0.4))

  // D-pad: bacia funda e a cruz com as setas em relevo
  put(new Mesh(lathe([[DPAD_WELL + 3, 0.3], [DPAD_WELL, -2], [DPAD_WELL - 6, -7], [DPAD_WELL - 11, -9], [0, -9]]), matte(shell === 'black' ? '#08080a' : '#d9d8d3', 0.8)), DPAD)
  const crossMat = matte('#0a0a0b', 0.62)
  const dpad = model.dpad
  const crossMesh = new Mesh(new ExtrudeGeometry(cross(DPAD_ARM, DPAD_HALF, 9), { depth: 9, bevelThickness: 2.5, bevelSize: 2.5, bevelSegments: 3 }), crossMat)
  dpad.add(crossMesh)
  const arrowMat = new MeshStandardMaterial({ color: '#1d1d21', roughness: 0.7, side: DoubleSide })
  ;([[0, 1], [1, 0], [0, -1], [-1, 0]] as const).forEach(([dx, dy]) => {
    const arrow = new Mesh(polygon([[0, 8], [-8, -5], [8, -5]]), arrowMat)
    arrow.rotation.z = Math.atan2(dy, dx) - Math.PI / 2
    arrow.position.set(dx * 64, dy * 64, 11.8)
    dpad.add(arrow)
  })
  const dimple = new Mesh(new CircleGeometry(11, 28), flat('#08080a'))
  dimple.position.z = 11.8
  dpad.add(dimple)
  put(dpad, DPAD, FRONT - 9)
  // cada braço da cruz é uma parte clicável: um disco invisível em cima dele diz qual
  ;(['Up', 'Right', 'Down', 'Left'] as const).forEach((part, i) => {
    const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][i] as [number, number]
    const hit = new Mesh(new CircleGeometry(30, 12), new MeshBasicMaterial({ visible: false }))
    hit.position.set(dx * 60, dy * 60, 12)
    dpad.add(hit)
    addPart(model, part, hit, [], [0, 0, 0])
  })
  model.parts.forEach((p, part) => {
    if (['Up', 'Right', 'Down', 'Left'].includes(part)) p.glow.push(crossMat)
  })

  // em cima: LB/RB na frente; atrás deles o gatilho (por fora) e o L4/R4 (por dentro). PL/PR nas costas das pegadas
  const sides: ['L' | 'R', 1 | -1][] = [['L', 1], ['R', -1]]
  sides.forEach(([s, mirror]) => {
    const flip = (o: Object3D) => {
      o.scale.x = mirror
      return o
    }
    const bumperMat = matte(look.trim, 0.7)
    // ombro redondo: o chanfro grande deixa a frente do LB/RB curva como no controle de verdade
    const bumper = new Mesh(new ExtrudeGeometry(band(222, 452, -20, 15), { depth: 30, bevelThickness: 16, bevelSize: 10, bevelSegments: 8, curveSegments: 4 }), bumperMat)
    bumper.position.z = -36
    const bumperGroup = flip(new Group())
    bumperGroup.add(bumper)
    px.add(bumperGroup)
    addPart(model, `${s}B` as Part, bumperGroup, [bumperMat], [0, -4, 0])

    const triggerMat = matte(look.trim, 0.6)
    const trigger = new Mesh(new ExtrudeGeometry(band(222, 362, -34, 10), { depth: 50, bevelThickness: 15, bevelSize: 8, bevelSegments: 6, curveSegments: 4 }), triggerMat)
    const [tx, ty] = at([292, 392])
    // o gatilho gira em volta da quina de cima/de trás
    const pivot = new Group()
    pivot.position.set(tx, ty + 20, -128)
    trigger.position.set(-tx, -ty - 20, 128 - 122)
    pivot.add(trigger)
    const triggerGroup = flip(new Group())
    triggerGroup.add(pivot)
    px.add(triggerGroup)
    model.triggers[`${s}T` as 'LT' | 'RT'] = pivot
    addPart(model, `${s}T` as Part, triggerGroup, [triggerMat], [0, 0, 0])

    const fourMat = matte(look.trim, 0.6)
    const four = new Mesh(new ExtrudeGeometry(band(370, 450, -16, 12), { depth: 40, bevelThickness: 5, bevelSize: 4, bevelSegments: 3, curveSegments: 4 }), fourMat)
    four.position.z = -100
    const fourGroup = flip(new Group())
    fourGroup.add(four)
    px.add(fourGroup)
    addPart(model, `${s}4` as Part, fourGroup, [fourMat], [0, -4, 0])

    const paddleMat = matte(look.trim, 0.6)
    const paddle = new Mesh(new ExtrudeGeometry(rounded(44, 92, 18), { depth: 6, bevelThickness: 3, bevelSize: 3, bevelSegments: 3 }), paddleMat)
    const spot: Pt = [242, 905]
    const { d } = nearest(spot)
    const [x, y] = at(spot)
    paddle.position.set(x, y, -backDepth(spot, d) - 8)
    paddle.rotation.z = 0.22
    const paddleGroup = flip(new Group())
    paddleGroup.add(paddle)
    px.add(paddleGroup)
    addPart(model, `P${s}` as Part, paddleGroup, [paddleMat], [0, 0, 4])
  })

  paint(model, () => LED_DARK)
  return model
}

// logo de pixels do botão Home
function polygonPixels(): BufferGeometry {
  const rows = ['.#.#.', '#####', '.###.', '..#..']
  const pos: Pt[][] = []
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '#') return
    const x = (i - 2) * 3.4
    const y = (1.5 - j) * 3.4
    pos.push([[x - 1.5, y - 1.5], [x + 1.5, y - 1.5], [x + 1.5, y + 1.5], [x - 1.5, y + 1.5]])
  }))
  const flatPos = pos.flatMap(([a, b, c, d]) => [a, b, c, a, c, d] as Pt[]).flatMap(([x, y]) => [x, y, 0])
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(flatPos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(flatPos.map((_, i) => (i % 3 === 2 ? 1 : 0))), 3))
  return g
}

// ---------- animação ----------

const tmp = new Color()

// pinta cada vértice com a cor do ângulo dele (0 em cima, horário); o brilho ainda some pras bordas
function paintRing(mesh: Mesh, color: (deg: number, out: Color) => void) {
  const col = mesh.geometry.getAttribute('color') as BufferAttribute
  const deg = mesh.userData.deg as Float32Array
  const alpha = mesh.userData.alpha as Float32Array
  const rgba = col.itemSize === 4
  for (let i = 0; i < deg.length; i++) {
    color(deg[i] as number, tmp)
    const a = alpha[i] as number
    if (rgba) col.setXYZW(i, tmp.r * a, tmp.g * a, tmp.b * a, a)
    else col.setXYZ(i, tmp.r, tmp.g, tmp.b)
  }
  col.needsUpdate = true
}

const OFF = new Color(LED_DARK)
const BLACK = new Color(0, 0, 0)
// 24 cores (12 por anel, a partir do LED de cima); null = apagado. Entre dois LEDs a luz se mistura como no difusor
export function paint(model: Model, colors: ((i: number) => string | null) | readonly (string | null)[]) {
  const pick = typeof colors === 'function' ? colors : (i: number) => colors[i] ?? null
  model.rings.forEach(({ band, glow }, side) => {
    const leds = Array.from({ length: 12 }, (_, n) => {
      const c = pick(side * 12 + n)
      return c === null ? null : new Color(c)
    })
    const mixAt = (deg: number, out: Color, off: Color) => {
      const f = deg / 30
      const n = Math.floor(f)
      const a = leds[n % 12] ?? off
      const b = leds[(n + 1) % 12] ?? off
      out.copy(a).lerp(b, f - n)
    }
    paintRing(band, (deg, out) => mixAt(deg, out, OFF))
    // apagado não brilha
    paintRing(glow, (deg, out) => mixAt(deg, out, BLACK))
  })
}

// aplica o q tá apertado (controle e ponteiro), o hover e os eixos; `accent` é a cor de destaque da página
export function pose(model: Model, input: LiveInput, held: Part | null, hover: Part | null, accent: string) {
  const pressed = new Set<Part>([...input.pressed, ...(held ? [held] : [])])
  model.parts.forEach((piece, part) => {
    const down = pressed.has(part)
    const [x, y, z] = piece.rest
    const [dx, dy, dz] = piece.travel
    piece.obj.position.set(x + (down ? dx : 0), y + (down ? dy : 0), z + (down ? dz : 0))
    const glow = down ? 0.55 : hover === part ? 0.28 : 0
    piece.glow.forEach((m) => {
      m.emissive.set(accent)
      m.emissiveIntensity = glow
    })
  })
  // o D-pad acende inteiro se qualquer braço tá apertado ou com hover
  const arms = (['Up', 'Right', 'Down', 'Left'] as const)
  const armGlow = arms.some((a) => pressed.has(a)) ? 0.55 : arms.some((a) => a === hover) ? 0.28 : 0
  ;(model.parts.get('Up') as Piece).glow.forEach((m) => (m.emissiveIntensity = armGlow))
  const tilt = 0.13
  model.dpad.rotation.set((pressed.has('Down') ? tilt : 0) - (pressed.has('Up') ? tilt : 0),
    (pressed.has('Right') ? tilt : 0) - (pressed.has('Left') ? tilt : 0), 0)
  ;(['L3', 'R3'] as const).forEach((part, i) => {
    const [sx, sy] = i ? input.right : input.left
    model.sticks[part].rotation.set(sy * STICK_TILT, sx * STICK_TILT, 0)
  })
  model.triggers.LT.rotation.x = (held === 'LT' ? 1 : input.lt) * 0.42
  model.triggers.RT.rotation.x = (held === 'RT' ? 1 : input.rt) * 0.42
}

// a parte embaixo do ponteiro (ndc: -1 a 1, y pra cima)
export function pick(model: Model, camera: Parameters<Raycaster['setFromCamera']>[1], ndc: [number, number]): Part | null {
  const ray = new Raycaster()
  ray.setFromCamera(new Vector2(ndc[0], ndc[1]), camera)
  const [hit] = ray.intersectObject(model.root, true)
  return (hit?.object.userData.part as Part | undefined) ?? null
}

export function dispose(model: Model) {
  const mats = new Set<Material>()
  model.root.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    // aqui toda malha tem um material só
    mats.add(o.material as Material)
  })
  mats.forEach((m) => m.dispose())
}
