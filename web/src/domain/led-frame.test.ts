import { describe, expect, it } from 'vitest'
import { LED_COUNT, ledFrame, mix } from './led-frame'

const slot = {
  led_dynamic: { flag: 'enabled', color: '#ff0000ff', bg_color: '#0000ffff' },
  led_hotwheel: { flag: 'enabled', color: '#00ff00', bg_color: '#000000', speed: 5 },
  led_single: { flag: 'enabled', colors: ['#112233ff', ...Array<string>(22).fill('#445566')] },
}

describe('ledFrame', () => {
  it('mistura duas cores', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#ff0000', '#0000ff', 0)).toBe('#ff0000')
  })

  it('personalizado: a cor de cada LED, sem o alfa; LED faltando fica preto', () => {
    const f = ledFrame(4, slot, 0)
    expect(f).toHaveLength(LED_COUNT)
    expect(f[0]).toBe('#112233')
    expect(f[1]).toBe('#445566')
    expect(f[23]).toBe('#000000')
  })

  it('roda: três LEDs acesos em cada anel, andando com o tempo', () => {
    const a = ledFrame(3, slot, 0)
    expect(a.filter((c) => c === '#00ff00')).toHaveLength(6)
    expect(a.slice(0, 3)).toEqual(['#00ff00', '#00ff00', '#00ff00'])
    const b = ledFrame(3, slot, 1)
    expect(b).not.toEqual(a)
    expect(b.filter((c) => c === '#00ff00')).toHaveLength(6)
  })

  it('dinâmico: onda entre a cor e o fundo; os dois anéis iguais', () => {
    const f = ledFrame(2, slot, 0.3)
    expect(f[0]).toMatch(/^#[0-9a-f]{6}$/)
    expect(f.slice(0, 12)).toEqual(f.slice(12))
    expect(new Set(f).size).toBeGreaterThan(1)
  })

  it('desligado ou sem tema: tudo apagado', () => {
    expect(ledFrame(5, slot, 0).every((c) => c === null)).toBe(true)
    expect(ledFrame(null, slot, 0).every((c) => c === null)).toBe(true)
  })
})
