import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LivePad } from './Pad'
import { pick } from './pad3d/model'
import { SHELL_KEY } from './pad3d/support'

// navegador com WebGL: a página baixa o modelo 3D (aqui com um palco falso, sem GPU)
vi.mock('./pad3d/support', async (load) => ({ ...(await load<typeof import('./pad3d/support')>()), webglSupported: () => true }))
vi.mock('./pad3d/webgl', () => ({
  createStage: () => ({ render: vi.fn(), setSize: vi.fn(), light: vi.fn(), dispose: vi.fn() }),
}))
vi.mock('./pad3d/model', async (load) => {
  const real = await load<typeof import('./pad3d/model')>()
  return { ...real, buildModel: (shell: 'black' | 'white') => real.buildModel(shell, 40), pick: vi.fn(() => 'Y') }
})

const source = { onInput: () => () => {} }

afterEach(() => {
  localStorage.removeItem(SHELL_KEY)
  vi.mocked(pick).mockClear()
})

describe('controle 3D na página', () => {
  it('troca o desenho pelo modelo 3D e o clique numa peça chega no App', async () => {
    const onPick = vi.fn()
    const { rerender } = render(<LivePad source={source} onPick={onPick} />)
    // enquanto o modelo baixa, o desenho fica no lugar
    expect(document.querySelector('svg.pad')).not.toBeNull()
    const canvas = await screen.findByText('Arraste pra girar').then(() => document.querySelector('canvas') as HTMLCanvasElement)
    fireEvent.pointerDown(canvas)
    fireEvent.pointerUp(canvas)
    expect(onPick).toHaveBeenCalledWith('Y')
    // o App manda uma função nova a cada render: vale sempre a mais nova
    const next = vi.fn()
    rerender(<LivePad source={source} onPick={next} />)
    fireEvent.pointerDown(canvas)
    fireEvent.pointerUp(canvas)
    expect(next).toHaveBeenCalledWith('Y')
  })

  it('preto ou branco, e a escolha fica salva', async () => {
    const user = userEvent.setup()
    render(<LivePad source={source} />)
    await screen.findByText('Arraste pra girar')
    expect(screen.getByRole('radio', { name: 'Preto' })).toBeChecked()
    await act(() => user.click(screen.getByRole('radio', { name: 'Branco' })))
    expect(screen.getByRole('radio', { name: 'Branco' })).toBeChecked()
    expect(localStorage.getItem(SHELL_KEY)).toBe('white')
  })
})
