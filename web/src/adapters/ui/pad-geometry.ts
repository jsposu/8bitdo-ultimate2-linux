// Exact pixel coordinates measured on the real transparent PNG photographs of the 8BitDo Ultimate 2 (Front, Top, Back).
import type { LivePart } from '../../domain/live-input'

export type Pt = readonly [number, number]
export type Box = readonly [x: number, y: number, w: number, h: number]
export type PanelKey = 'buttons' | 'sticks' | 'triggers' | 'rumble' | 'gyro' | 'leds' | 'macros' | 'profile'
export type PadPart = LivePart | 'LT' | 'RT' | 'L4' | 'R4' | 'PL' | 'PR' | 'Star'
export type Part = PadPart | 'Profile' | 'LedL' | 'LedR'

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
    { part: 'LT' as const, box: [111, 17, 206, 59] as Box, d: ptsToPath([[128, 56], [150, 38], [186, 25], [228, 19], [268, 22], [298, 32], [308, 45], [248, 44], [180, 48]]) },
    { part: 'RT' as const, box: [644, 17, 204, 59] as Box, d: ptsToPath([[780, 48], [712, 44], [652, 45], [662, 32], [692, 22], [732, 19], [774, 25], [810, 38], [832, 56]]) },
  ],
  bumpers: [
    { part: 'LB' as const, d: ptsToPath([[108, 86], [134, 58], [176, 44], [240, 36], [296, 36], [312, 48], [244, 49], [176, 58], [122, 86]]) },
    { part: 'RB' as const, d: ptsToPath([[838, 86], [784, 58], [716, 49], [648, 48], [664, 36], [720, 36], [784, 44], [826, 58], [852, 86]]) },
  ],
  extras: [
    { part: 'L4' as const, d: ptsToPath([[306, 28], [336, 24], [358, 30], [354, 44], [310, 44]]) },
    { part: 'R4' as const, d: ptsToPath([[650, 44], [606, 44], [602, 30], [624, 24], [654, 28]]) },
  ],
  face: [
    { part: 'Y' as const, cx: 744, cy: 134, r: 32 },
    { part: 'X' as const, cx: 678, cy: 199, r: 32 },
    { part: 'B' as const, cx: 809, cy: 199, r: 32 },
    { part: 'A' as const, cx: 744, cy: 264, r: 32 },
  ],
  small: [
    { part: 'Select' as const, cx: 360, cy: 121, r: 22 },
    { part: 'Home' as const, cx: 480, cy: 120, r: 29 },
    { part: 'Start' as const, cx: 600, cy: 121, r: 22 },
    { part: 'Star' as const, cx: 542, cy: 189, r: 22 },
  ],
  profile: { x: 456, y: 255, w: 48, h: 23, rx: 11 },
  dpadArms: [
    { part: 'Up' as const, x: 322, y: 264, w: 52, h: 50, rx: 7 },
    { part: 'Right' as const, x: 374, y: 314, w: 50, h: 52, rx: 7 },
    { part: 'Down' as const, x: 322, y: 366, w: 52, h: 52, rx: 7 },
    { part: 'Left' as const, x: 272, y: 314, w: 50, h: 52, rx: 7 },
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
