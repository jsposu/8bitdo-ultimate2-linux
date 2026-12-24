// Sem importar o three.js: decide se vale baixar o modelo 3D ou se a página fica com o desenho em SVG.
export function webglSupported(): boolean {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export type Shell = 'black' | 'white'
export const SHELL_KEY = 'shell'

export function savedShell(): Shell {
  return localStorage.getItem(SHELL_KEY) === 'white' ? 'white' : 'black'
}
