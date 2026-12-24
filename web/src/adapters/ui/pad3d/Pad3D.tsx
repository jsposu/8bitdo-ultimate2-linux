// O controle em 3D na página: acende o q tá apertado, mexe analógicos e gatilhos, pinta os anéis com o tema de LED,
// mostra o nome da peça embaixo do ponteiro e, com onPick, um clique leva pro ajuste dela. Arrastar gira o controle.
// Carregado sob demanda (o three.js é pesado); sem WebGL fica o desenho em SVG.
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as Pointer, ReactNode } from 'react'
import { DirectionalLight, PerspectiveCamera, Scene } from 'three'
import type { LiveInput } from '../../../domain/live-input'
import { msg, t } from '../i18n'
import { LED_FRAME_MS } from '../Pad'
import type { LedSource } from '../Pad'
import { buildModel, dispose, paint, pick, pose } from './model'
import type { Model } from './model'
import type { Part } from './shape'
import type { Shell } from './support'
import { createStage } from './webgl'

// inclinação de repouso (mostra um pouco da borda de cima) e até onde o arrasto gira
const REST_PITCH = -0.1
const MAX_YAW = 0.8
const MAX_PITCH = 0.55
// depois de soltar, o controle volta sozinho pra frente
const SETTLE_MS = 2500
// caixa q a câmera enquadra, em unidades de cena (largura do controle com folga, altura com os gatilhos)
const FRAME_W = 11.9
const FRAME_H = 8.7
const FOV = 20

const NAMES: Partial<Record<Part, string>> = {
  L3: msg('Analógico esquerdo'), R3: msg('Analógico direito'), Profile: msg('Botão de perfil'),
  LedL: msg('Anel de LED'), LedR: msg('Anel de LED'),
}
const RAW: Partial<Record<Part, string>> = { Up: 'D-pad ↑', Down: 'D-pad ↓', Left: 'D-pad ←', Right: 'D-pad →', Select: '− Select', Start: '+ Start', Star: '★ Star' }
export function partName(p: Part): string {
  const name = NAMES[p]
  return name ? t(name) : (RAW[p] ?? p)
}

interface Props {
  input: LiveInput
  // modo demo: apertar com o ponteiro acende a peça
  demo: boolean
  leds: LedSource
  shell: Shell
  onPick?: (part: Part) => void
  // tela inicial: balança de leve pra mostrar q é 3D
  sway?: boolean
  // sem WebGL de verdade (a placa recusou o contexto)
  fallback: ReactNode
}

interface Drag { x: number; y: number; yaw: number; pitch: number; moved: boolean; part: Part | null }

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v))

export default function Pad3D({ input, demo, leds, shell, onPick, sway = false, fallback }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const [tip, setTip] = useState<{ part: Part; x: number; y: number } | null>(null)
  // o laço de desenho lê sempre a versão mais nova das props sem reiniciar
  const live = useRef({ input, leds, demo, onPick, sway, shell })
  const dirty = useRef(true)
  const camera = useRef<PerspectiveCamera | null>(null)
  const model = useRef<Model | null>(null)
  const view = useRef({ yaw: 0, pitch: 0, released: -Infinity })
  const drag = useRef<Drag | null>(null)
  const held = useRef<Part | null>(null)
  const hover = useRef<Part | null>(null)

  useEffect(() => {
    live.current = { input, leds, demo, onPick, sway, shell }
    dirty.current = true
  })

  useEffect(() => {
    const el = canvas.current as HTMLCanvasElement
    const root = box.current as HTMLDivElement
    const stage = createStage(el)
    if (!stage) {
      setFailed(true)
      return
    }
    const s = new Scene()
    stage.light(s)
    const key = new DirectionalLight('#ffffff', 1.15)
    key.position.set(-3, 5, 10)
    const fill = new DirectionalLight('#dfe7ff', 0.35)
    fill.position.set(6, -3, 6)
    const rim = new DirectionalLight('#ffffff', 0.25)
    rim.position.set(0, 6, -8)
    s.add(key, fill, rim)
    const cam = new PerspectiveCamera(FOV, 4 / 3, 1, 200)
    camera.current = cam
    let built = live.current.shell
    let m = buildModel(built)
    s.add(m.root)
    model.current = m

    const fit = () => {
      const w = Math.max(1, root.clientWidth)
      const h = Math.max(1, root.clientHeight)
      stage.setSize(w, h)
      cam.aspect = w / h
      const half = Math.tan(((FOV / 2) * Math.PI) / 180)
      cam.position.set(0, 0, Math.max(FRAME_H / 2 / half, FRAME_W / 2 / (half * cam.aspect)))
      cam.updateProjectionMatrix()
      dirty.current = true
    }
    fit()
    const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    resized?.observe(root)
    let visible = true
    const seen = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => entries.forEach((e) => (visible = e.isIntersecting)))
      : null
    seen?.observe(root)

    let frame = 0
    let lastLed = -Infinity
    let drawn = ''
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!visible) return
      let changed = dirty.current
      dirty.current = false
      // trocar a cor do controle monta o modelo de novo
      if (live.current.shell !== built) {
        built = live.current.shell
        s.remove(m.root)
        dispose(m)
        m = buildModel(built)
        s.add(m.root)
        model.current = m
        drawn = ''
      }
      if (now - lastLed >= LED_FRAME_MS) {
        lastLed = now
        const colors = live.current.leds(now / 1000)
        const key = colors.join()
        if (key !== drawn) {
          drawn = key
          paint(m, colors)
          changed = true
        }
      }
      // solto há um tempo: volta devagar pra frente (ou balança, na tela inicial)
      const v = view.current
      if (!drag.current && now - v.released > SETTLE_MS) {
        const yaw = live.current.sway ? Math.sin(now / 2400) * 0.22 : 0
        const pitch = live.current.sway ? Math.sin(now / 3100) * 0.05 : 0
        if (Math.hypot(v.yaw - yaw, v.pitch - pitch) > 1e-4) {
          v.yaw += (yaw - v.yaw) * 0.08
          v.pitch += (pitch - v.pitch) * 0.08
          changed = true
        }
      }
      if (!changed) return
      // primeiro gira em volta do eixo vertical, como numa base giratória
      m.root.rotation.set(REST_PITCH + v.pitch, v.yaw, 0, 'YXZ')
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00acac'
      pose(m, live.current.input, held.current, hover.current, accent)
      stage.render(s, cam)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      resized?.disconnect()
      seen?.disconnect()
      dispose(m)
      stage.dispose()
    }
  }, [])

  // só roda com o canvas na tela, e aí o modelo e a câmera já existem
  const partAt = (e: Pointer): Part | null => {
    const r = (canvas.current as HTMLCanvasElement).getBoundingClientRect()
    return pick(model.current as Model, camera.current as PerspectiveCamera, [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1])
  }
  const setHover = (part: Part | null, e: Pointer) => {
    hover.current = part
    dirty.current = true
    const r = (box.current as HTMLDivElement).getBoundingClientRect()
    setTip(part ? { part, x: e.clientX - r.left, y: e.clientY - r.top } : null)
    ;(canvas.current as HTMLCanvasElement).style.cursor = part && live.current.onPick ? 'pointer' : 'grab'
  }

  if (failed) return <>{fallback}</>
  return (
    <div ref={box} className="pad-box pad-3d" translate="no">
      <canvas ref={canvas} aria-hidden="true"
        onPointerDown={(e) => {
          const part = partAt(e)
          drag.current = { x: e.clientX, y: e.clientY, yaw: view.current.yaw, pitch: view.current.pitch, moved: false, part }
          e.currentTarget.setPointerCapture?.(e.pointerId)
          if (live.current.demo && part) {
            held.current = part
            dirty.current = true
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return setHover(partAt(e), e)
          const dx = e.clientX - d.x
          const dy = e.clientY - d.y
          if (!d.moved && Math.hypot(dx, dy) < 5) return
          d.moved = true
          held.current = null
          view.current.yaw = clamp(d.yaw + dx * 0.009, MAX_YAW)
          view.current.pitch = clamp(d.pitch + dy * 0.007, MAX_PITCH)
          e.currentTarget.style.cursor = 'grabbing'
          setTip(null)
          dirty.current = true
        }}
        onPointerUp={(e) => {
          const d = drag.current
          drag.current = null
          held.current = null
          view.current.released = performance.now()
          dirty.current = true
          if (d && !d.moved && d.part && d.part === partAt(e)) live.current.onPick?.(d.part)
          setHover(partAt(e), e)
        }}
        onPointerLeave={(e) => {
          if (!drag.current) setHover(null, e)
        }} />
      {tip && (
        <div className="pad-tip" style={{ left: tip.x, top: tip.y }} role="status">
          <b>{partName(tip.part)}</b>
          {onPick && <small>{t('Clique pra ajustar')}</small>}
        </div>
      )}
      <p className="pad-hint">{t('Arraste pra girar')}</p>
    </div>
  )
}
