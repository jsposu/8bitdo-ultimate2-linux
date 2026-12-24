import { describe, expect, it } from 'vitest'
import { CX, OUTLINE, STICKS, TARGET, backDepth, backSlope, frontHeight, frontSlope, inside, nearest, toScene } from './shape'

describe('medidas do controle', () => {
  it('o contorno é simétrico e fecha em volta do controle', () => {
    const xs = OUTLINE.map(([x]) => x)
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(2 * CX, 0)
    expect(inside([CX, 600])).toBe(true)
    expect(inside(STICKS.L3)).toBe(true)
    // entre as pegadas não tem controle
    expect(inside([CX, 1000])).toBe(false)
    expect(inside([50, 50])).toBe(false)
  })

  it('distância até a borda e o ponto mais perto', () => {
    const { d, at } = nearest([CX, 300])
    expect(d).toBeCloseTo(88, 0)
    expect(at[0]).toBeCloseTo(CX, 0)
    expect(nearest([CX, 600]).d).toBeGreaterThan(200)
  })

  it('frente plana com borda redonda; costas mais fundas nas pegadas', () => {
    expect(frontHeight(0)).toBe(0)
    expect(frontHeight(500)).toBe(46)
    expect(frontSlope(500)).toBe(0)
    // na borda a parede é vertical: a inclinação bate no teto
    expect(frontSlope(0)).toBe(60)
    expect(frontSlope(20)).toBeGreaterThan(frontSlope(40))
    expect(backDepth([CX, 600], 400)).toBeCloseTo(118, 0)
    expect(backDepth([230, 950], 400)).toBeGreaterThan(200)
    expect(backSlope([CX, 600], 400)).toBe(0)
  })

  it('cena: centro do controle na origem, y pra cima', () => {
    expect(toScene([CX, 750])).toEqual([0, 0])
    expect(toScene([CX + 100, 650])).toEqual([1, 1])
  })

  it('cada peça leva pra um campo do editor', () => {
    expect(TARGET.PL).toEqual({ panel: 'buttons', field: 'map-P2' })
    expect(TARGET.LedR.panel).toBe('leds')
    expect(TARGET.R3.field).toBe('sticks-right_start')
  })
})
