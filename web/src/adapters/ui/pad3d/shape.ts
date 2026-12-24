// Medidas do Ultimate 2 tiradas de uma foto de frente (1072 px de largura = ~155 mm), em px dessa foto: x pra
// direita, y pra baixo, o centro do controle em x = CX. O modelo 3D converte pra unidades de cena com toScene.
import type { PanelKey } from '../pad-geometry'

export type Pt = readonly [number, number]

export const CX = 648
export const CY = 750
// px da foto por unidade de cena
export const SCALE = 100

export const toScene = ([x, y]: Pt): Pt => [(x - CX) / SCALE, (CY - y) / SCALE]

// metade esquerda do contorno, do meio da borda de cima até o meio da borda de baixo (entre as pegadas)
const LEFT: Pt[] = [
  [648, 388], [560, 388], [470, 389], [420, 391], [360, 393], [300, 398], [250, 411], [224, 430], [200, 464],
  [184, 492], [167, 530], [155, 570], [146, 610], [139, 650], [133, 690], [128, 730], [123, 770], [119, 810],
  [116, 850], [113, 890], [112, 930], [114, 970], [120, 1010], [133, 1050], [150, 1080], [172, 1104], [198, 1119],
  [226, 1124], [250, 1113], [270, 1093], [289, 1070], [303, 1050], [315, 1030], [326, 1010], [338, 990], [350, 970],
  [362, 950], [375, 930], [392, 910], [416, 896], [450, 890], [520, 889], [648, 889],
]

// Catmull-Rom fechado: passa por todos os pontos e não deixa quina
function smooth(pts: readonly Pt[], steps: number): Pt[] {
  const n = pts.length
  const at = (i: number) => pts[(i + n) % n] as Pt
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      const c = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)
      out.push([c(0), c(1)])
    }
  }
  return out
}

const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]): Pt => [2 * CX - x, y]).reverse()

// contorno inteiro no sentido anti-horário da tela (esquerda, embaixo, direita), sem repetir o meio
export const OUTLINE: Pt[] = smooth([...LEFT, ...mirror(LEFT).slice(1, -1)], 4)

// distância de p até o contorno e o ponto mais perto dele
export function nearest(p: Pt, outline: readonly Pt[] = OUTLINE): { d: number; at: Pt } {
  let best = Infinity
  let at: Pt = p
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i] as Pt
    const b = outline[(i + 1) % outline.length] as Pt
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    const q: Pt = [a[0] + t * dx, a[1] + t * dy]
    const d = Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d < best) {
      best = d
      at = q
    }
  }
  return { d: best, at }
}

export function inside(p: Pt, outline: readonly Pt[] = OUTLINE): boolean {
  let hit = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i] as Pt
    const [xj, yj] = outline[j] as Pt
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

// altura da frente e fundo das costas (px) a d px da borda: frente plana com a borda arredondada; as costas são
// mais fundas nas pegadas, como no controle de verdade
export const FRONT = 46
const FRONT_ROUND = 58
const BACK_ROUND = 150
const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const round = (d: number, r: number) => {
  const s = Math.min(d / r, 1)
  return Math.sqrt(1 - (1 - s) * (1 - s))
}
// derivada do arredondado (quanto sobe por px andado pra dentro); na borda a parede é vertical, então tem teto
export const STEEP = 60
const slope = (h: number, d: number, r: number) => {
  const s = d / r
  if (s >= 1) return 0
  return Math.min(STEEP, (h * (1 - s)) / Math.sqrt(Math.max(1e-6, 1 - (1 - s) * (1 - s))) / r)
}
const backMax = ([x, y]: Pt) => 118 + 120 * smoothstep(700, 1010, y) * smoothstep(120, 260, Math.abs(x - CX))
export const frontHeight = (d: number) => FRONT * round(d, FRONT_ROUND)
export const frontSlope = (d: number) => slope(FRONT, d, FRONT_ROUND)
export const backDepth = (p: Pt, d: number) => backMax(p) * round(d, BACK_ROUND)
export const backSlope = (p: Pt, d: number) => slope(backMax(p), d, BACK_ROUND)

// tudo q dá pra apertar ou clicar no modelo
export type Part =
  | 'A' | 'B' | 'X' | 'Y' | 'LB' | 'RB' | 'LT' | 'RT' | 'L4' | 'R4' | 'PL' | 'PR' | 'L3' | 'R3'
  | 'Up' | 'Down' | 'Left' | 'Right' | 'Select' | 'Start' | 'Home' | 'Star' | 'Profile' | 'LedL' | 'LedR'

// botões da frente: centro, raio
export const STICKS: Record<'L3' | 'R3', Pt> = { L3: [338, 579], R3: [798, 753] }
export const RING = { inner: 64, outer: 80 } as const
export const FACE: Record<'A' | 'B' | 'X' | 'Y', Pt> = { Y: [957, 505], X: [881, 581], B: [1034, 581], A: [957, 658] }
export const FACE_R = 37
export const FACE_COLOR: Record<'A' | 'B' | 'X' | 'Y', string> = { Y: '#f5dc3c', X: '#2ec4f2', B: '#ef2b2b', A: '#2fd35a' }
export const SMALL: Record<'Select' | 'Start' | 'Star', Pt> & { Shot: Pt } = { Select: [508, 490], Start: [788, 490], Shot: [575, 571], Star: [720, 571] }
export const SMALL_R = 25
export const HOME: Pt = [648, 490]
export const HOME_RING = { inner: 27.5, outer: 33.5 } as const
export const DOT: Pt = [648, 572]
export const PILL: Pt = [648, 662]
export const PLAYER_LEDS: Pt[] = [[648, 733], [648, 752], [648, 772]]
export const DPAD: Pt = [500, 752]
export const DPAD_WELL = 106
export const DPAD_ARM = 93
export const DPAD_HALF = 32

// pra onde cada parte leva no editor (painel e campo q recebe o foco)
export const TARGET: Record<Part, { panel: PanelKey; field: string }> = {
  A: { panel: 'buttons', field: 'map-A' }, B: { panel: 'buttons', field: 'map-B' },
  X: { panel: 'buttons', field: 'map-X' }, Y: { panel: 'buttons', field: 'map-Y' },
  LB: { panel: 'buttons', field: 'map-LB' }, RB: { panel: 'buttons', field: 'map-RB' },
  L4: { panel: 'buttons', field: 'map-P3' }, R4: { panel: 'buttons', field: 'map-P4' },
  PL: { panel: 'buttons', field: 'map-P2' }, PR: { panel: 'buttons', field: 'map-P1' },
  Up: { panel: 'buttons', field: 'map-Up' }, Down: { panel: 'buttons', field: 'map-Down' },
  Left: { panel: 'buttons', field: 'map-Left' }, Right: { panel: 'buttons', field: 'map-Right' },
  Select: { panel: 'buttons', field: 'map-Select' }, Start: { panel: 'buttons', field: 'map-Start' },
  Home: { panel: 'buttons', field: 'map-Home' }, Star: { panel: 'buttons', field: 'map-Star' },
  LT: { panel: 'triggers', field: 'triggers-left_start' }, RT: { panel: 'triggers', field: 'triggers-right_start' },
  L3: { panel: 'sticks', field: 'sticks-left_start' }, R3: { panel: 'sticks', field: 'sticks-right_start' },
  LedL: { panel: 'leds', field: 'led-theme' }, LedR: { panel: 'leds', field: 'led-theme' },
  Profile: { panel: 'profile', field: 'profile-name' },
}
