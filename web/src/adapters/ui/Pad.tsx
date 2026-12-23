// O controle de frente, com a forma do de verdade (as coordenadas do gui/geometry.py) em preto fosco com luz e sombra.
// Com onJump ganha as legendas, cada uma leva pro campo dela. Com input acende o q tá apertado; com onPress (demo)
// o ponteiro aperta. Os anéis de LED em volta dos analógicos animam sozinhos com as cores de `leds`.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LED_COUNT, mix } from '../../domain/led-frame'
import type { InputDrain } from '../../application/ports'
import {
  CALLOUTS, DECOR, DECOR_SQUARE, DETAILS, DPAD, DPAD_ARMS, DPAD_CROSS, DPAD_X, H, OX, PADDLES, ROUND, SHOULDERS, SHOULDER_PARTS,
  SHOULDER_TEXT, STICKS, TRIGGERS, TRIGGER_BOTTOM, TRIGGER_SPAN, W, arc, closedPath, openPath, BODY,
} from './pad-geometry'
import type { Callout, PadPart } from './pad-geometry'
import { t } from './i18n'

const FULL = W + 2 * OX
const TOP = -4
const TALL = H + 8
// a ponta da legenda fica 14 unidades antes do desenho, igual o app
const EDGE = OX - 14
// quanto o miolo do analógico anda com o eixo no fim, em unidades do desenho
const THROW = 8
// anel de LED: raio no meio da faixa e meia abertura de cada um dos 12 segmentos, em graus
const RING_R = 42
const SEG_HALF = 12
// ~30 quadros por segundo bastam pros efeitos do firmware
export const LED_FRAME_MS = 33

const TRIGGER_PARTS = ['LT', 'RT'] as const
const STICK_PARTS = ['L3', 'R3'] as const

// cores dos 24 LEDs num instante t (s); null = apagado
export type LedSource = (t: number) => readonly (string | null)[]

// tela inicial e sessão sem cor: respira no verde-água do tema
export const IDLE_LEDS: LedSource = (time) =>
  Array.from({ length: LED_COUNT }, (_, i) => mix('#00acac', '#06302f', (Math.sin(time * 1.6 + (i % 12) * 0.52) + 1) / 2))

interface Live {
  input: LiveInput
  held: PadPart | null
  onPress?: (part: PadPart | null) => void
}

// segmento i do anel (0 em cima, sentido horário)
function segment(cx: number, cy: number, i: number): string {
  const p = (deg: number) => {
    const a = (deg * Math.PI) / 180
    return `${(cx + RING_R * Math.sin(a)).toFixed(2)} ${(cy - RING_R * Math.cos(a)).toFixed(2)}`
  }
  return `M${p(i * 30 - SEG_HALF)}A${RING_R} ${RING_R} 0 0 1 ${p(i * 30 + SEG_HALF)}`
}

const RING = Array.from({ length: 12 }, (_, i) => i)

function Defs() {
  return (
    <defs>
      <linearGradient id="pad-shell" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2c2c2c" />
        <stop offset="0.45" stopColor="#181818" />
        <stop offset="1" stopColor="#0b0b0b" />
      </linearGradient>
      <radialGradient id="pad-sheen" cx="0.5" cy="0.08" r="0.7">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.13" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pad-rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5a5a5a" />
        <stop offset="0.5" stopColor="#2a2a2a" />
        <stop offset="1" stopColor="#111111" />
      </linearGradient>
      <linearGradient id="pad-top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a3a3a" />
        <stop offset="1" stopColor="#121212" />
      </linearGradient>
      <radialGradient id="pad-cap" cx="0.38" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#3b3b3b" />
        <stop offset="0.55" stopColor="#1a1a1a" />
        <stop offset="1" stopColor="#080808" />
      </radialGradient>
      <radialGradient id="pad-well" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0.7" stopColor="#030303" />
        <stop offset="1" stopColor="#1e1e1e" />
      </radialGradient>
      <radialGradient id="pad-dish" cx="0.55" cy="0.62" r="0.6">
        <stop offset="0" stopColor="#262626" />
        <stop offset="1" stopColor="#0c0c0c" />
      </radialGradient>
      <filter id="pad-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.6" />
      </filter>
    </defs>
  )
}

function Drawing({ input, held, onPress }: Live) {
  const on = (p: PadPart) => p === held || (input.pressed as readonly PadPart[]).includes(p)
  const key = (p: PadPart, lit: boolean, cls = '') => ({
    'data-part': p,
    className: `${cls} key${lit ? ' lit' : ''}`.trim(),
    ...(onPress && { onPointerDown: () => onPress(p), onPointerUp: () => onPress(null), onPointerLeave: () => onPress(null) }),
  })
  return (
    <g transform={`translate(${OX} 0)`}>
      {TRIGGERS.map((p, i) => {
        const part = TRIGGER_PARTS[i] as PadPart
        const v = held === part ? 1 : i ? input.rt : input.lt
        // id fixo: só tem um desenho na tela por vez
        const clip = `pad-fill-${part}`
        return (
          <g key={part} {...key(part, v > 0, 'trigger')}>
            <path className="top" d={closedPath(p)} />
            <clipPath id={clip}><rect x={0} y={TRIGGER_BOTTOM - TRIGGER_SPAN * v} width={W} height={TRIGGER_SPAN * v} /></clipPath>
            <path className="fill" d={closedPath(p)} clipPath={`url(#${clip})`} />
          </g>
        )
      })}
      <g className="shell">
        <path className="body" d={closedPath(BODY)} />
        <path className="sheen" d={closedPath(BODY)} />
      </g>
      {DETAILS.map((p, i) => <path key={i} className="seam" d={openPath(p)} />)}
      {SHOULDERS.map((p, i) => {
        const part = SHOULDER_PARTS[i] as PadPart
        return <path key={part} {...key(part, on(part), 'top shoulder')} d={closedPath(p)} />
      })}
      {STICKS.map(([x, y], i) => {
        const part = STICK_PARTS[i] as PadPart
        const [dx, dy] = i ? input.right : input.left
        return (
          <g key={x} {...key(part, on(part) || dx !== 0 || dy !== 0, 'stick')}>
            <g className="ring" aria-hidden="true">
              {RING.map((n) => <path key={`g${n}`} className="led-glow" data-led={i * 12 + n} d={segment(x, y, n)} />)}
              {RING.map((n) => <path key={n} className="led" data-led={i * 12 + n} d={segment(x, y, n)} />)}
            </g>
            <circle className="well" cx={x} cy={y} r={36} />
            <g className="thumb" style={{ transform: `translate(${dx * THROW}px, ${dy * THROW}px)` }}>
              <circle className="cap" cx={x} cy={y} r={30} />
              <circle className="grip" cx={x} cy={y} r={26} />
              <circle className="dish" cx={x} cy={y} r={21} />
              <path className="shine" d={arc(x, y, 27, 105, 70)} />
            </g>
          </g>
        )
      })}
      {ROUND.map(([x, y, r, label, part]) => (
        <g key={part} {...key(part, on(part), 'button')}>
          <circle className="cap" cx={x} cy={y} r={r} />
          <path className="shine" d={arc(x, y, r - 2.5, 110, 70)} />
          {label && <text x={x} y={y} className={r > 12 ? 'face' : 'mini'}>{label}</text>}
          {part === 'Home' && <circle className="halo" cx={x} cy={y} r={8} />}
        </g>
      ))}
      {DECOR.map(([x1, y1, x2, y2]) => (
        <rect key={`${x1},${y1}`} className="decor" x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={Math.min(x2 - x1, y2 - y1) / 2} />
      ))}
      <rect className="decor-mark" x={DECOR_SQUARE[0]} y={DECOR_SQUARE[1]} width={8} height={8} rx={1.5} />
      <path className="cap dpad" d={closedPath(DPAD_CROSS)} />
      <path className="groove" d={`M${DPAD[0] - DPAD_X} ${DPAD[1] - DPAD_X}l${2 * DPAD_X} ${2 * DPAD_X}M${DPAD[0] - DPAD_X} ${DPAD[1] + DPAD_X}l${2 * DPAD_X} ${-2 * DPAD_X}`} />
      <circle className="dimple" cx={DPAD[0]} cy={DPAD[1]} r={6} />
      {DPAD_ARMS.map(([part, x, y, w, h]) => <rect key={part} {...key(part, on(part), 'arm')} x={x} y={y} width={w} height={h} rx={4} />)}
      {PADDLES.map(([x1, y1, x2, y2, part]) => (
        <g key={part} {...key(part, on(part), 'paddle')}>
          <rect className="top" x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={7} />
          <text x={(x1 + x2) / 2} y={(y1 + y2) / 2} className="mini">{part}</text>
        </g>
      ))}
      {SHOULDER_TEXT.map(([x, y, label]) => <text key={label} x={x} y={y} className="mini label">{label}</text>)}
    </g>
  )
}

// anima os 48 traços do anel (24 LEDs com o brilho por baixo) direto no DOM: nada de render do React por quadro
function useLeds(svg: RefObject<SVGSVGElement | null>, leds: LedSource) {
  const latest = useRef(leds)
  useEffect(() => {
    latest.current = leds
  })
  useEffect(() => {
    const segs = [...(svg.current as SVGSVGElement).querySelectorAll<SVGPathElement>('[data-led]')]
    let frame = 0
    let last = -Infinity
    const tick = (now: number) => {
      if (now - last >= LED_FRAME_MS) {
        last = now
        const colors = latest.current(now / 1000)
        for (const s of segs) {
          const c = colors[Number(s.dataset.led)] ?? null
          s.style.stroke = c ?? ''
          s.classList.toggle('off', c === null)
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [svg])
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function Pad({ onJump, input = IDLE, held = null, onPress, leds = IDLE_LEDS }: Partial<Live> & {
  onJump?: (c: Callout) => void
  leds?: LedSource
}) {
  const svg = useRef<SVGSVGElement>(null)
  useLeds(svg, leds)
  const live = { input, held, onPress }
  const cls = onPress ? 'pad press' : 'pad'
  if (!onJump) {
    return (
      <svg ref={svg} className={cls} viewBox={`${OX} ${TOP} ${W} ${TALL}`} aria-hidden="true">
        <Defs />
        <Drawing {...live} />
      </svg>
    )
  }
  return (
    <div className="stage-clip" translate="no">
      <div className="stage">
        <svg ref={svg} className={cls} viewBox={`0 ${TOP} ${FULL} ${TALL}`} aria-hidden="true">
          <Defs />
          <Drawing {...live} />
          <g className="callout-lines">
            {CALLOUTS.map(({ label, side, y, to }) => {
              const edge = side === 'l' ? EDGE : FULL - EDGE
              const bend = side === 'l' ? OX : FULL - OX
              return (
                <g key={label}>
                  <path d={`M${edge} ${y}H${bend}L${to[0] + OX} ${to[1]}`} />
                  <circle cx={to[0] + OX} cy={to[1]} r={3} />
                </g>
              )
            })}
          </g>
        </svg>
        {CALLOUTS.map((c) => {
          const style: CSSProperties = { top: pct(c.y - TOP, TALL), [c.side === 'l' ? 'right' : 'left']: pct(FULL - EDGE, FULL) }
          return <button key={c.label} type="button" className={`callout ${c.side}`} style={style} onClick={() => onJump(c)}>{t(c.label)}</button>
        })}
      </div>
    </div>
  )
}

// Só esse pedaço re-renderiza com o controle, e no máximo uma vez por quadro: o dreno lê a cada 16 ms.
export function LivePad({ source, demo = false, onJump, leds }: {
  source: Pick<InputDrain, 'onInput'>
  demo?: boolean
  onJump?: (c: Callout) => void
  leds?: LedSource
}) {
  const [input, setInput] = useState(IDLE)
  const [held, setHeld] = useState<PadPart | null>(null)

  useEffect(() => {
    let frame = 0
    let next = IDLE
    const off = source.onInput((i) => {
      next = i
      frame ||= requestAnimationFrame(() => {
        frame = 0
        setInput(next)
      })
    })
    return () => {
      off()
      cancelAnimationFrame(frame)
    }
  }, [source])

  return <Pad onJump={onJump} input={input} held={held} onPress={demo ? setHeld : undefined} leds={leds} />
}
