import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDLE } from '../../../domain/live-input'
import { buildModel, pick, pose } from './model'
import type { Model } from './model'
import Pad3D, { partName } from './Pad3D'
import { createStage } from './webgl'

// sem GPU nos testes: o palco finge desenhar, e o modelo sai mais grosso (mais rápido de montar)
vi.mock('./webgl', () => ({ createStage: vi.fn() }))
vi.mock('./model', async (load) => {
  const real = await load<typeof import('./model')>()
  return {
    ...real,
    buildModel: vi.fn((shell: 'black' | 'white') => real.buildModel(shell, 40)),
    pick: vi.fn(() => null),
    pose: vi.fn(real.pose),
  }
})

const stage = { render: vi.fn(), setSize: vi.fn(), light: vi.fn(), dispose: vi.fn() }
const leds = vi.fn((t: number) => Array.from({ length: 24 }, () => (t < 1 ? '#00acac' : '#ff0000')))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  vi.mocked(createStage).mockReturnValue(stage)
  vi.mocked(pick).mockReturnValue(null)
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  document.documentElement.style.removeProperty('--accent')
})

type Props = ComponentProps<typeof Pad3D>
function setup(props: Partial<Props> = {}) {
  const all: Props = { input: IDLE, demo: false, leds, shell: 'black', fallback: <p>desenho</p>, ...props }
  const view = render(<Pad3D {...all} />)
  const canvas = document.querySelector('canvas') as HTMLCanvasElement
  const model = () => vi.mocked(buildModel).mock.results.at(-1)?.value as Model
  const frames = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  return { ...view, canvas, model, frames, all }
}
const tip = () => document.querySelector('.pad-tip')

describe('controle 3D', () => {
  it('desenha com luz de estúdio, enquadra e pinta os anéis com o tema', () => {
    const { frames } = setup()
    frames(50)
    expect(stage.light).toHaveBeenCalledTimes(1)
    expect(stage.setSize).toHaveBeenCalledWith(1, 1)
    expect(stage.render).toHaveBeenCalled()
    expect(leds).toHaveBeenCalled()
    expect(screen.getByText('Arraste pra girar')).toBeInTheDocument()
  })

  it('parado e com a mesma cor não redesenha; cor nova redesenha', () => {
    const { frames } = setup()
    frames(200)
    stage.render.mockClear()
    frames(300)
    expect(stage.render).not.toHaveBeenCalled()
    // depois de 1 s as cores de `leds` mudam
    frames(800)
    expect(stage.render).toHaveBeenCalled()
  })

  it('para de desenhar fora da tela e reenquadra quando a caixa muda', () => {
    const watched: IntersectionObserverCallback[] = []
    const resized: ResizeObserverCallback[] = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: IntersectionObserverCallback) { watched.push(cb) }
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: ResizeObserverCallback) { resized.push(cb) }
      observe() {}
      disconnect() {}
    })
    const { frames } = setup()
    const see = (isIntersecting: boolean) => watched.forEach((cb) => cb([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver))
    see(false)
    stage.render.mockClear()
    frames(2000)
    expect(stage.render).not.toHaveBeenCalled()
    see(true)
    resized.forEach((cb) => cb([], {} as ResizeObserver))
    frames(50)
    expect(stage.setSize).toHaveBeenCalledTimes(2)
    expect(stage.render).toHaveBeenCalled()
  })

  it('sem WebGL de verdade fica o desenho', () => {
    vi.mocked(createStage).mockReturnValue(null)
    setup()
    expect(screen.getByText('desenho')).toBeInTheDocument()
    expect(document.querySelector('canvas')).toBeNull()
  })

  it('hover mostra o nome da peça; clique leva pro ajuste dela', () => {
    const onPick = vi.fn()
    const { canvas } = setup({ onPick })
    vi.mocked(pick).mockReturnValue('A')
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 30 })
    expect(tip()).toHaveTextContent('AClique pra ajustar')
    expect(canvas.style.cursor).toBe('pointer')
    fireEvent.pointerDown(canvas, { clientX: 40, clientY: 30 })
    // tremida pequena ainda é clique
    fireEvent.pointerMove(canvas, { clientX: 42, clientY: 31 })
    fireEvent.pointerUp(canvas, { clientX: 42, clientY: 31 })
    expect(onPick).toHaveBeenCalledWith('A')
    fireEvent.pointerLeave(canvas)
    expect(tip()).toBeNull()
    expect(canvas.style.cursor).toBe('grab')
  })

  it('só é clique se soltar na mesma peça, e precisa de peça', () => {
    const onPick = vi.fn()
    const { canvas } = setup({ onPick })
    vi.mocked(pick).mockReturnValueOnce('A').mockReturnValueOnce('B')
    fireEvent.pointerDown(canvas)
    fireEvent.pointerUp(canvas)
    vi.mocked(pick).mockReturnValue(null)
    fireEvent.pointerDown(canvas)
    fireEvent.pointerUp(canvas)
    // soltar sem ter apertado (ponteiro veio de fora)
    fireEvent.pointerUp(canvas)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('arrastar gira até o limite, não clica e depois volta sozinho pra frente', () => {
    const onPick = vi.fn()
    const capture = vi.fn()
    HTMLCanvasElement.prototype.setPointerCapture = capture
    try {
      const { canvas, model, frames } = setup({ onPick })
      vi.mocked(pick).mockReturnValue('X')
      fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 3 })
      expect(capture).toHaveBeenCalledWith(3)
      fireEvent.pointerMove(canvas, { clientX: 160, clientY: 100 })
      fireEvent.pointerMove(canvas, { clientX: 900, clientY: 900 })
      expect(tip()).toBeNull()
      expect(canvas.style.cursor).toBe('grabbing')
      // sair do canvas no meio do arrasto não some com nada
      fireEvent.pointerLeave(canvas)
      frames(20)
      expect(model().root.rotation.y).toBeCloseTo(0.8)
      expect(model().root.rotation.x).toBeCloseTo(-0.1 + 0.55)
      fireEvent.pointerUp(canvas, { clientX: 900, clientY: 900 })
      expect(onPick).not.toHaveBeenCalled()
      frames(1000)
      expect(model().root.rotation.y).toBeCloseTo(0.8)
      frames(6000)
      expect(model().root.rotation.y).toBeCloseTo(0, 2)
    } finally {
      delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).setPointerCapture
    }
  })

  it('demo: apertar com o ponteiro acende a peça até soltar', () => {
    const { canvas, frames } = setup({ demo: true })
    vi.mocked(pick).mockReturnValue('B')
    fireEvent.pointerDown(canvas)
    frames(20)
    expect(vi.mocked(pose).mock.calls.at(-1)?.[2]).toBe('B')
    fireEvent.pointerUp(canvas)
    frames(20)
    expect(vi.mocked(pose).mock.calls.at(-1)?.[2]).toBeNull()
    // apertar no corpo liso não acende nada
    vi.mocked(pick).mockReturnValue(null)
    fireEvent.pointerDown(canvas)
    frames(20)
    expect(vi.mocked(pose).mock.calls.at(-1)?.[2]).toBeNull()
  })

  it('sem onPick o hover só mostra o nome', () => {
    const { canvas, frames } = setup()
    vi.mocked(pick).mockReturnValue('L3')
    fireEvent.pointerMove(canvas)
    expect(tip()).toHaveTextContent(/^Analógico esquerdo$/)
    expect(canvas.style.cursor).toBe('grab')
    fireEvent.pointerDown(canvas)
    fireEvent.pointerUp(canvas)
    frames(20)
    expect(vi.mocked(pose).mock.calls.at(-1)?.[3]).toBe('L3')
  })

  it('usa a cor de destaque da página no realce', () => {
    document.documentElement.style.setProperty('--accent', '#ff7a6e')
    const { frames } = setup()
    frames(20)
    expect(vi.mocked(pose).mock.calls.at(-1)?.[4]).toBe('#ff7a6e')
  })

  it('tela inicial: balança de leve sozinho', () => {
    const { model, frames } = setup({ sway: true })
    frames(4000)
    expect(Math.abs(model().root.rotation.y)).toBeGreaterThan(0.05)
  })

  it('trocar a cor do controle monta o modelo de novo; desmontar libera a GPU', () => {
    const { rerender, all, frames, unmount } = setup()
    frames(20)
    rerender(<Pad3D {...all} shell="white" />)
    frames(20)
    expect(vi.mocked(buildModel).mock.calls.map((c) => c[0])).toEqual(['black', 'white'])
    unmount()
    expect(stage.dispose).toHaveBeenCalled()
  })

  it('nome de cada peça', () => {
    expect(partName('R3')).toBe('Analógico direito')
    expect(partName('Profile')).toBe('Botão de perfil')
    expect(partName('Up')).toBe('D-pad ↑')
    expect(partName('Select')).toBe('− Select')
    expect(partName('RT')).toBe('RT')
  })
})
