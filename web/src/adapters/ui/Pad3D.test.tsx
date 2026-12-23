import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import type * as THREE from 'three'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LivePad } from './Pad'
import { Pad3D, renderers } from './Pad3D'

// renderer de mentira: o jsdom não tem WebGL
function fakeRenderer() {
  const r = {
    domElement: document.createElement('canvas'),
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  }
  return r
}

let frames: FrameRequestCallback[]
let make: typeof renderers.make
const original = renderers.make
const supported = renderers.supported

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  renderers.make = original
  renderers.supported = supported
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const step = () => act(() => frames.shift()?.(1000))

describe('Pad3D', () => {
  it('desenha a cena a cada quadro com o estado ao vivo e os LEDs da hora', () => {
    const r = fakeRenderer()
    make = () => r as unknown as THREE.WebGLRenderer
    renderers.make = make
    renderers.supported = () => true
    const leds = vi.fn(() => Array<string>(24).fill('#00ff00'))
    const { rerender, unmount, container } = render(<Pad3D input={IDLE} leds={leds} />)
    expect(container.querySelector('canvas')).toBe(r.domElement)
    expect(screen.getByRole('img')).toHaveAccessibleName(/arraste/)
    expect(r.setSize).toHaveBeenCalledWith(640, 400)                    // jsdom não mede: largura padrão
    step()
    expect(leds).toHaveBeenCalledWith(1)
    expect(r.render).toHaveBeenCalledTimes(1)
    const pressed: LiveInput = { ...IDLE, pressed: ['A'] }
    rerender(<Pad3D input={pressed} leds={leds} />)
    step()
    expect(r.render).toHaveBeenCalledTimes(2)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    act(() => void dispatchEvent(new Event('resize')))
    expect(r.setSize).toHaveBeenLastCalledWith(800, 500)
    unmount()
    expect(r.dispose).toHaveBeenCalled()
    expect(cancelAnimationFrame).toHaveBeenCalled()
    expect(r.domElement.isConnected).toBe(false)
  })

  it('sem WebGL avisa em vez de quebrar', () => {
    const make = vi.fn()
    renderers.make = make
    renderers.supported = () => false
    render(<Pad3D input={IDLE} leds={() => []} />)
    expect(screen.getByText(/não conseguiu abrir o 3D/)).toBeInTheDocument()
    expect(make).not.toHaveBeenCalled()
  })

  it('de verdade: pergunta ao navegador por WebGL 2 e usa o WebGLRenderer do three', () => {
    // o jsdom não tem contexto WebGL: sem suporte, e o renderer falharia se fosse criado
    expect(supported()).toBe(false)
    expect(() => original()).toThrow()
  })

  it('LivePad no 3D carrega o Pad3D, com LEDs apagados se ninguém passar cor', async () => {
    const r = fakeRenderer()
    renderers.make = () => r as unknown as THREE.WebGLRenderer
    renderers.supported = () => true
    render(<LivePad source={{ onInput: () => () => {} }} view="3d" />)
    await screen.findByRole('img')
    step()
    expect(r.render).toHaveBeenCalled()
  })
})
