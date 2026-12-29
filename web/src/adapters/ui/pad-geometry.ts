// Single source of truth for both the Editor.tsx button-mapping outline and the exact pixel coordinates
// measured on the real transparent PNG photographs of the 8BitDo Ultimate 2 (Front, Top, Back).
import type { LivePart } from '../../domain/live-input'

export type Pt = readonly [number, number]
export type Box = readonly [x: number, y: number, w: number, h: number]
export type PanelKey = 'buttons' | 'sticks' | 'triggers' | 'rumble' | 'gyro' | 'leds' | 'macros' | 'profile'
export type PadPart = LivePart | 'LT' | 'RT' | 'L4' | 'R4' | 'PL' | 'PR' | 'Star'
export type Part = PadPart | 'Profile' | 'LedL' | 'LedR'

// ==================== Editor.tsx button-mapping outline (legacy measured space) ====================
export const CX = 648

const LEFT_OUTLINE: Pt[] = [
  [648, 388], [560, 388], [470, 389], [420, 391], [360, 393], [300, 398], [250, 411], [224, 430], [200, 464],
  [184, 492], [167, 530], [155, 570], [146, 610], [139, 650], [133, 690], [128, 730], [123, 770], [119, 810],
  [116, 850], [113, 890], [112, 930], [114, 970], [120, 1010], [133, 1050], [150, 1080], [172, 1104], [198, 1119],
  [226, 1124], [250, 1113], [270, 1093], [289, 1070], [303, 1050], [315, 1030], [326, 1010], [338, 990], [350, 970],
  [362, 950], [375, 930], [392, 910], [416, 896], [450, 890], [520, 889], [648, 889],
]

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

const mirrorOutline = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]): Pt => [2 * CX - x, y]).reverse()

export const OUTLINE: Pt[] = smooth([...LEFT_OUTLINE, ...mirrorOutline(LEFT_OUTLINE).slice(1, -1)], 4)

export function svgPath(pts: readonly Pt[]): string {
  return `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
}

export const BODY_PATH = svgPath(OUTLINE)

export const STICKS: Record<'L3' | 'R3', Pt> = { L3: [338, 579], R3: [798, 753] }
export const RING = { inner: 64, outer: 80 } as const
export const FACE: Record<'A' | 'B' | 'X' | 'Y', Pt> = { Y: [957, 505], X: [881, 581], B: [1034, 581], A: [957, 658] }
export const FACE_R = 37
export const SMALL: Record<'Select' | 'Start' | 'Star', Pt> & { Shot: Pt } = {
  Select: [508, 490], Start: [788, 490], Shot: [575, 571], Star: [720, 571],
}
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

export const DPAD_CROSS_PATH = (() => {
  const [x, y] = DPAD
  const [a, h] = [DPAD_ARM, DPAD_HALF]
  const pts: Pt[] = [
    [-h, -a], [h, -a], [h, -h], [a, -h], [a, h], [h, h],
    [h, a], [-h, a], [-h, h], [-a, h], [-a, -h], [-h, -h],
  ]
  return `M${pts.map(([dx, dy]) => `${x + dx} ${y + dy}`).join('L')}Z`
})()

// ==================== Real Photo Coordinate Maps (1:1 pixels of assets/*.png) ====================
const ptsToPath = (pts: readonly Pt[]) => `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`

// Front photo (960 × 683, clean dock-free matte-black studio photo with neutral unlit rings & Xbox ABXY)
export const FRONT_PHOTO = {
  w: 960,
  h: 683,
  sticks: [
    { part: 'L3' as const, ledPart: 'LedL' as const, cx: 214, cy: 199, r: 52, box: [159, 144, 111, 111] as Box, ringBox: 184 },
    { part: 'R3' as const, ledPart: 'LedR' as const, cx: 607, cy: 345, r: 51, box: [553, 291, 109, 109] as Box, ringBox: 182 },
  ],
  triggers: [
    { part: 'LT' as const, box: [111, 17, 206, 59] as Box, d: ptsToPath([[104, 72], [124, 42], [168, 22], [222, 12], [274, 14], [304, 28], [312, 54], [250, 56], [170, 62]]) },
    { part: 'RT' as const, box: [644, 17, 204, 59] as Box, d: ptsToPath([[790, 62], [710, 56], [648, 54], [656, 28], [686, 14], [738, 12], [792, 22], [836, 42], [856, 72]]) },
  ],
  bumpers: [
    { part: 'LB' as const, d: ptsToPath([[102, 92], [138, 56], [218, 36], [296, 34], [312, 48], [242, 50], [168, 62], [114, 96]]) },
    { part: 'RB' as const, d: ptsToPath([[846, 96], [792, 62], [718, 50], [648, 48], [664, 34], [742, 36], [822, 56], [858, 92]]) },
  ],
  extras: [
    { part: 'L4' as const, d: ptsToPath([[306, 28], [336, 24], [358, 30], [354, 44], [310, 44]]) },
    { part: 'R4' as const, d: ptsToPath([[650, 44], [606, 44], [602, 30], [624, 24], [654, 28]]) },
  ],
  face: [
    { part: 'Y' as const, cx: 748, cy: 142, r: 31 },
    { part: 'X' as const, cx: 680, cy: 209, r: 31 },
    { part: 'B' as const, cx: 816, cy: 209, r: 31 },
    { part: 'A' as const, cx: 748, cy: 276, r: 31 },
  ],
  small: [
    { part: 'Select' as const, cx: 360, cy: 123, r: 20 },
    { part: 'Home' as const, cx: 480, cy: 123, r: 29 },
    { part: 'Start' as const, cx: 600, cy: 123, r: 20 },
    { part: 'Star' as const, cx: 542, cy: 194, r: 20 },
  ],
  profile: { x: 456, y: 260, w: 48, h: 22, rx: 11 },
  dpadArms: [
    { part: 'Up' as const, x: 330, y: 264, w: 54, h: 55, rx: 8 },
    { part: 'Right' as const, x: 383, y: 318, w: 55, h: 54, rx: 8 },
    { part: 'Down' as const, x: 330, y: 371, w: 54, h: 55, rx: 8 },
    { part: 'Left' as const, x: 276, y: 318, w: 55, h: 54, rx: 8 },
  ],
} as const

// Top photo (900 × 378, user's exact photo unflipped: left = R1/R2/R4/R3, right = L1/L2/L4/L3)
export const TOP_PHOTO = {
  w: 900,
  h: 378,
  sticks: [
    { part: 'R3' as const, box: [270, 0, 112, 62] as Box, axis: 'right' as const },
    { part: 'L3' as const, box: [654, 0, 112, 62] as Box, axis: 'left' as const },
  ],
  triggers: [
    {
      part: 'RT' as const,
      box: [94, 183, 120, 135] as Box,
      d: ptsToPath([[99, 198], [112, 188], [194, 188], [208, 200], [206, 290], [186, 312], [122, 312], [104, 292]]),
    },
    {
      part: 'LT' as const,
      box: [687, 183, 120, 135] as Box,
      d: ptsToPath([[796, 292], [778, 312], [714, 312], [694, 290], [692, 200], [706, 188], [788, 188], [801, 198]]),
    },
  ],
  bumpers: [
    {
      part: 'RB' as const,
      d: ptsToPath([[94, 128], [112, 108], [258, 108], [278, 122], [282, 152], [222, 154], [212, 166], [210, 188], [104, 188], [94, 174]]),
    },
    {
      part: 'LB' as const,
      d: ptsToPath([[806, 174], [796, 188], [690, 188], [688, 166], [678, 154], [618, 152], [622, 122], [642, 108], [788, 108], [806, 128]]),
    },
  ],
  extras: [
    {
      part: 'R4' as const,
      d: ptsToPath([[216, 160], [278, 160], [285, 174], [282, 212], [268, 222], [222, 222], [214, 210]]),
    },
    {
      part: 'L4' as const,
      d: ptsToPath([[686, 210], [678, 222], [632, 222], [618, 212], [615, 174], [622, 160], [684, 160]]),
    },
  ],
} as const

// Back photo (760 × 549, user's exact photo unflipped: left = PR/RT/RB/R4, right = PL/LT/LB/L4)
export const BACK_PHOTO = {
  w: 760,
  h: 549,
  triggers: [
    {
      part: 'RT' as const,
      box: [84, 34, 117, 77] as Box,
      d: ptsToPath([[88, 92], [96, 62], [126, 44], [168, 38], [194, 48], [196, 86], [174, 102], [118, 106], [92, 102]]),
    },
    {
      part: 'LT' as const,
      box: [560, 34, 117, 77] as Box,
      d: ptsToPath([[668, 102], [642, 106], [586, 102], [564, 86], [566, 48], [592, 38], [634, 44], [664, 62], [672, 92]]),
    },
  ],
  bumpers: [
    { part: 'RB' as const, d: ptsToPath([[106, 52], [134, 26], [176, 17], [194, 22], [192, 44], [154, 40], [120, 48]]) },
    { part: 'LB' as const, d: ptsToPath([[640, 48], [606, 40], [568, 44], [566, 22], [584, 17], [626, 26], [654, 52]]) },
  ],
  extras: [
    { part: 'R4' as const, d: ptsToPath([[194, 24], [206, 16], [242, 20], [249, 34], [246, 48], [202, 46]]) },
    { part: 'L4' as const, d: ptsToPath([[558, 46], [514, 48], [511, 34], [518, 20], [554, 16], [566, 24]]) },
  ],
  paddles: [
    {
      part: 'PR' as const,
      d: ptsToPath([[180, 272], [183, 248], [193, 232], [208, 230], [249, 230], [261, 238], [261, 275], [252, 283], [222, 285], [212, 294], [207, 317], [196, 326], [186, 314], [180, 292]]),
    },
    {
      part: 'PL' as const,
      d: ptsToPath([[580, 292], [574, 314], [564, 326], [553, 317], [548, 294], [538, 285], [508, 283], [499, 275], [499, 238], [511, 230], [552, 230], [567, 232], [577, 248], [580, 272]]),
    },
  ],
} as const

// Navigation target for each clickable hardware part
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
