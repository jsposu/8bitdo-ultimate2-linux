import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LED_OFF, LivePad, Pad, ringGradient } from './Pad'

const source = { onInput: () => () => {} }

afterEach(() => {
  vi.restoreAllMocks()
})

describe('real-photo Pad views', () => {
  it('renders real photo layers and switches All/Front/Top/Back views', async () => {
    const user = userEvent.setup()
    render(<LivePad source={source} demo onPick={vi.fn()} />)
    // default without sway is 'all': Top + Front + Back real PNG photos mounted together
    expect(document.querySelector('svg.pad[data-side="top"] image.photo-base')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="front"] image.photo-base')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="back"] image.photo-base')).not.toBeNull()

    const viewGroup = screen.getByRole('radiogroup', { name: 'Vista do controle' })
    await user.click(within(viewGroup).getByRole('radio', { name: 'Topo' }))
    expect(document.querySelector('svg.pad[data-side="top"]')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="front"]')).toBeNull()
    expect(document.querySelector('svg.pad[data-side="back"]')).toBeNull()

    await user.click(within(viewGroup).getByRole('radio', { name: 'Trás' }))
    expect(document.querySelector('svg.pad[data-side="back"]')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="top"]')).toBeNull()

    await user.click(within(viewGroup).getByRole('radio', { name: 'Frente' }))
    expect(document.querySelector('svg.pad[data-side="front"]')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="back"]')).toBeNull()

    await user.click(within(viewGroup).getByRole('radio', { name: 'Todos' }))
    expect(document.querySelectorAll('svg.pad')).toHaveLength(3)
  })

  it('defaults hero mode (sway) to front view only', () => {
    render(<LivePad source={source} sway />)
    expect(document.querySelector('svg.pad[data-side="front"]')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="top"]')).toBeNull()
    expect(document.querySelector('svg.pad[data-side="back"]')).toBeNull()
    expect(document.querySelector('.pad-stage')).toHaveClass('is-hero')
  })

  it('renders static flat 2D real photos without 3D rim slices, glare, or tilt movement', () => {
    render(<LivePad source={source} demo onPick={vi.fn()} />)
    expect(document.querySelectorAll('.pad-depth-slice')).toHaveLength(0)
    expect(document.querySelectorAll('.pad-glare')).toHaveLength(0)
    expect(document.querySelectorAll('canvas.pad-3d-canvas')).toHaveLength(0)
    expect(document.querySelectorAll('svg[data-side="front"] .thumb image')).toHaveLength(2)

    const viewport = document.querySelector('.pad-viewport') as HTMLDivElement
    fireEvent.pointerMove(viewport, { clientX: 200, clientY: 0 })
    expect(viewport.style.getPropertyValue('--rx')).toBe('')
    expect(viewport.style.getPropertyValue('--ry')).toBe('')
    expect(viewport).not.toHaveClass('is-tilting')
    expect(viewport).not.toHaveClass('is-dragging')
  })

  it('moves real-photo triggers & thumbsticks, highlights back paddles, and updates telemetry', () => {
    const input: LiveInput = {
      pressed: ['A', 'LB', 'L3', 'Up', 'Home', 'Start'],
      lt: 0.5,
      rt: 1,
      left: [1, -0.5],
      right: [-0.5, 0.25],
    }
    const onPick = vi.fn()
    const onPress = vi.fn()
    render(<Pad input={input} held="A" view="all" onPress={onPress} onPick={onPick} />)

    const frontLT = document.querySelector('svg[data-side="front"] [data-part="LT"]') as SVGGElement
    const topLT = document.querySelector('svg[data-side="top"] [data-part="LT"]') as SVGGElement
    const backLT = document.querySelector('svg[data-side="back"] [data-part="LT"]') as SVGGElement
    expect(frontLT).toHaveAttribute('data-pull', '0.5')
    expect(frontLT.style.transform).toBe('translateY(7px)')
    expect(topLT.style.transform).toBe('translateY(-12px) scaleY(0.93)')
    expect(backLT.style.transform).toBe('translateY(6.5px) scaleY(0.94)')

    const backRT = document.querySelector('svg[data-side="back"] [data-part="RT"]') as SVGGElement
    expect(backRT).toHaveAttribute('data-pull', '1')
    expect(backRT).toHaveClass('lit')

    const frontL3 = document.querySelector('svg[data-side="front"] [data-part="L3"] .thumb') as SVGGElement
    expect(frontL3.style.transform).toBe('translate(22px, -11px)')

    const topL3 = document.querySelector('svg[data-side="top"] [data-part="L3"] .thumb-top') as SVGGElement
    expect(topL3.style.transform).toBe('translate(20px, -2.5px)')

    const telemetry = screen.getByLabelText('Entrada ao vivo')
    expect(telemetry).toHaveTextContent('50%')
    expect(telemetry).toHaveTextContent('100%')
    expect(telemetry).toHaveTextContent('LB')

    // Back paddle clicks & pointer press
    const pr = document.querySelector('svg[data-side="back"] [data-part="PR"]') as SVGGElement
    fireEvent.pointerDown(pr)
    expect(onPress).toHaveBeenCalledWith('PR')
    fireEvent.pointerUp(pr)
    expect(onPress).toHaveBeenLastCalledWith(null)
    fireEvent.pointerLeave(pr)
    expect(onPress).toHaveBeenLastCalledWith(null)
    fireEvent.click(pr)
    expect(onPick).toHaveBeenCalledWith('PR')

    // Clickable LED rings & Profile pill
    fireEvent.click(document.querySelector('svg[data-side="front"] [data-part="LedL"]') as Element)
    expect(onPick).toHaveBeenCalledWith('LedL')
    fireEvent.click(document.querySelector('svg[data-side="front"] [data-part="LedR"]') as Element)
    expect(onPick).toHaveBeenCalledWith('LedR')
    fireEvent.click(document.querySelector('svg[data-side="front"] [data-part="Profile"]') as Element)
    expect(onPick).toHaveBeenCalledWith('Profile')
  })

  it('supports default Pad props, non-interactive clicks, held non-pressed chip, and ringGradient null colors', () => {
    const g = ringGradient(Array.from({ length: 24 }, (_, i) => (i === 0 ? null : '#00acac')), 0)
    expect(g).toContain(`${LED_OFF} 0deg`)
    expect(g).toContain('#00acac 30deg')

    const { rerender } = render(<Pad />)
    expect(document.querySelector('svg.pad[data-side="front"]')).not.toBeNull()
    expect(document.querySelector('svg.pad[data-side="front"]')).not.toHaveClass('press')

    const onPick = vi.fn()
    rerender(<LivePad source={source} onPick={onPick} demo />)
    fireEvent.pointerDown(document.querySelector('svg[data-side="back"] [data-part="PL"]') as Element)
    expect(screen.getByLabelText('Entrada ao vivo')).toHaveTextContent('PL')
    expect(document.querySelector('svg[data-side="back"] [data-part="PL"]')).toHaveClass('lit')
    fireEvent.click(document.querySelector('svg[data-side="back"] [data-part="PL"]') as Element)
    expect(onPick).toHaveBeenCalledWith('PL')

    const nextPick = vi.fn()
    rerender(<LivePad source={source} onPick={nextPick} demo />)
    fireEvent.click(document.querySelector('svg[data-side="back"] [data-part="PR"]') as Element)
    expect(nextPick).toHaveBeenCalledWith('PR')

    rerender(<Pad input={IDLE} view="back" />)
    expect(document.querySelector('svg[data-side="back"] [data-part="PL"]')).not.toHaveClass('lit')

    // Idle triggers keep a visible hover hit-shape (no inline opacity: 0 hiding hover) and selected marks the active button
    rerender(<Pad input={IDLE} selected="A" view="all" onPick={vi.fn()} />)
    expect(document.querySelector('svg[data-side="front"] [data-part="A"]')).toHaveClass('selected')
    for (const side of ['front', 'top', 'back']) {
      for (const trig of ['LT', 'RT']) {
        const g = document.querySelector(`svg[data-side="${side}"] [data-part="${trig}"]`) as SVGGElement
        const hit = g.querySelector('.hit-shape') as SVGPathElement
        expect(hit).not.toBeNull()
        expect(hit.style.opacity).toBe('')
        expect(g.querySelector('.trigger-glow')).toBeNull()
      }
    }
  })
})
