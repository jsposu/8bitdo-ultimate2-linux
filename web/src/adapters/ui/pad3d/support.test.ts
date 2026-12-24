import { afterEach, describe, expect, it, vi } from 'vitest'
import { SHELL_KEY, savedShell, webglSupported } from './support'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.removeItem(SHELL_KEY)
})

describe('WebGL e cor do controle', () => {
  it('sem WebGL 2 nem tenta criar contexto', () => {
    const get = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    expect(webglSupported()).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('com WebGL 2 confere se a placa entrega o contexto', () => {
    vi.stubGlobal('WebGL2RenderingContext', function WebGL2RenderingContext() {})
    const get = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    get.mockReturnValueOnce({} as RenderingContext)
    expect(webglSupported()).toBe(true)
    get.mockReturnValueOnce(null)
    expect(webglSupported()).toBe(false)
    get.mockImplementationOnce(() => {
      throw new Error('bloqueado')
    })
    expect(webglSupported()).toBe(false)
  })

  it('preto por padrão; branco fica salvo', () => {
    expect(savedShell()).toBe('black')
    localStorage.setItem(SHELL_KEY, 'white')
    expect(savedShell()).toBe('white')
    localStorage.setItem(SHELL_KEY, 'roxo')
    expect(savedShell()).toBe('black')
  })
})
