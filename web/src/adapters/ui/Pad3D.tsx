// Controle em 3D (three.js): arrasta pra girar. Acende o q tá apertado e mostra os LEDs ao vivo.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { LiveInput } from '../../domain/live-input'
import { buildModel, pose } from './scene3d'
import { t } from './i18n'

export type LedSource = (t: number) => readonly (string | null)[]

// ponto de troca pros testes: o jsdom não tem WebGL
export const renderers = {
  supported: (): boolean => !!document.createElement('canvas').getContext('webgl2'),
  make: (): THREE.WebGLRenderer => new THREE.WebGLRenderer({ antialias: true, alpha: true }),
}

// largura / altura da área do desenho
const ASPECT = 1.6

export function Pad3D({ input, leds }: { input: LiveInput; leds: LedSource }) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef({ input, leds })
  const [failed] = useState(() => !renderers.supported())

  useEffect(() => {
    live.current = { input, leds }
  }, [input, leds])

  useEffect(() => {
    if (failed) return
    const el = host.current as HTMLDivElement
    const renderer = renderers.make()
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, ASPECT, 10, 5000)
    camera.position.set(-250, 220, 660)
    scene.add(new THREE.HemisphereLight('#ffffff', '#30303a', 1.6))
    const key = new THREE.DirectionalLight('#ffffff', 2.4)
    key.position.set(-300, 500, 600)
    const rim = new THREE.DirectionalLight('#b9a1ec', 1.2)
    rim.position.set(400, 200, -500)
    scene.add(key, rim)
    const model = buildModel()
    scene.add(model.root)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0, -40)
    // a roda do mouse continua rolando a página
    controls.enablePan = false
    controls.enableZoom = false
    controls.enableDamping = true

    const resize = () => {
      const w = el.clientWidth || 640
      renderer.setPixelRatio(devicePixelRatio)
      renderer.setSize(w, w / ASPECT)
      camera.aspect = ASPECT
      camera.updateProjectionMatrix()
    }
    resize()
    addEventListener('resize', resize)

    let frame = 0
    const tick = (now: number) => {
      pose(model, live.current.input, live.current.leds(now / 1000))
      controls.update()
      renderer.render(scene, camera)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [failed])

  return (
    <div className="pad3d" ref={host} role="img" aria-label={t('Controle em 3D: arraste pra girar')} translate="no">
      {failed && <p className="hint">{t('Este navegador não conseguiu abrir o 3D (WebGL desligado ou sem suporte).')}</p>}
    </div>
  )
}
