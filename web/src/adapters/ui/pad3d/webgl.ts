// A única parte que fala com a GPU. Sem WebGL 2 (navegador velho, aceleração desligada, jsdom dos testes) a página
// fica com o desenho em SVG. Fica fora da cobertura dos testes unitários: precisa de uma GPU de verdade.
import { ACESFilmicToneMapping, PMREMGenerator, SRGBColorSpace, WebGLRenderer } from 'three'
import type { Camera, Scene } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export interface Stage {
  render(scene: Scene, camera: Camera): void
  setSize(width: number, height: number): void
  // reflexo de estúdio pros materiais; chamar uma vez por cena
  light(scene: Scene): void
  dispose(): void
}

export function createStage(canvas: HTMLCanvasElement): Stage | null {
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch {
    return null
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.035).texture
  room.dispose()
  pmrem.dispose()
  return {
    render: (scene, camera) => renderer.render(scene, camera),
    setSize: (w, h) => renderer.setSize(w, h, false),
    light: (scene) => {
      scene.environment = env
      // estúdio fraco: o preto fosco continua preto, só com o brilho nas bordas
      scene.environmentIntensity = 0.28
    },
    dispose: () => {
      env.dispose()
      renderer.dispose()
    },
  }
}
