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

  it('renders 3D beveled rim stack, glare, raised thumbsticks, and handles hover/drag micro-orbit', () => {
    render(<LivePad source={source} demo onPick={vi.fn()} />)
    // 8 depth slices per view x 3 views = 24 extruded bevel layers
    expect(document.querySelectorAll('.pad-depth-slice')).toHaveLength(24)
    expect(document.querySelectorAll('.pad-glare')).toHaveLength(3)
    expect(document.querySelectorAll('.stick-3d-cap')).toHaveLength(2)

    const viewport = document.querySelector('.pad-viewport') as HTMLDivElement
    viewport.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
    })
    fireEvent.pointerMove(viewport, { clientX: 200, clientY: 0 })
    expect(viewport.style.getPropertyValue('--rx')).toBe('12.00deg')
    expect(viewport.style.getPropertyValue('--ry')).toBe('12.00deg')
    expect(viewport.style.getPropertyValue('--gx')).toBe('82.0%')
    expect(viewport.style.getPropertyValue('--gy')).toBe('18.0%')
    expect(viewport.style.getPropertyValue('--sx')).toBe('-14.0px')
    expect(viewport.style.getPropertyValue('--sy')).toBe('12.0px')
    expect(viewport).toHaveClass('is-tilting')
    fireEvent.pointerLeave(viewport)
    expect(viewport.style.getPropertyValue('--rx')).toBe('0.00deg')
    expect(viewport.style.getPropertyValue('--ry')).toBe('0.00deg')
    expect(viewport).not.toHaveClass('is-tilting')

    // Drag micro-orbit on open viewport background
    fireEvent.pointerDown(viewport, { clientX: 100, clientY: 50, pointerId: 1 })
    expect(viewport).toHaveClass('is-dragging')
    fireEvent.pointerMove(viewport, { clientX: 240, clientY: -90 })
    expect(viewport.style.getPropertyValue('--rx')).toBe('20.00deg')
    expect(viewport.style.getPropertyValue('--ry')).toBe('20.00deg')
    // Pointer leave while dragging keeps drag active
    fireEvent.pointerLeave(viewport)
    expect(viewport).toHaveClass('is-dragging')
    fireEvent.pointerUp(viewport)
    expect(viewport).not.toHaveClass('is-dragging')
    expect(viewport.style.getPropertyValue('--rx')).toBe('0.00deg')

    // Pressing on an interactive button does NOT start a drag
    fireEvent.pointerDown(document.querySelector('svg[data-side="front"] [data-part="A"]') as Element)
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
  })
})
