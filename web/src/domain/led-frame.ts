// Cores dos 24 LEDs num instante t (s): aproximação dos efeitos do firmware, a mesma do app desktop (drawing.led_frame).
// 12 em volta de cada analógico, o 0 em cima e no sentido horário; o esquerdo primeiro.
import type { Slot } from './types'

export const LED_COUNT = 24

type Leds = Pick<Slot, 'led_dynamic' | 'led_hotwheel' | 'led_single'>

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

export function mix(a: string, b: string, t: number): string {
  const ca = hex(a)
  const cb = hex(b)
  return '#' + ca.map((x, i) => Math.round(x + ((cb[i] as number) - x) * t).toString(16).padStart(2, '0')).join('')
}

// tema: 2 dinâmico, 3 roda, 4 personalizado, outro (5 desligado, null) = apagado
export function ledFrame(theme: number | null, slot: Leds, t: number): (string | null)[] {
  const all = Array.from({ length: LED_COUNT }, (_, i) => i)
  if (theme === 4) return all.map((i) => (slot.led_single.colors[i] ?? '#000000').slice(0, 7))
  if (theme === 3) {
    const { color, bg_color: bg, speed } = slot.led_hotwheel
    const head = t * speed * 1.2
    return all.map((i) => ((((i % 12) - head) % 12) + 12) % 12 < 3 ? color.slice(0, 7) : bg.slice(0, 7))
  }
  if (theme === 2) {
    const { color, bg_color: bg } = slot.led_dynamic
    return all.map((i) => mix(color.slice(0, 7), bg.slice(0, 7), (Math.sin(t * 2 + (i % 12) * 0.5) + 1) / 2))
  }
  return all.map(() => null)
}
