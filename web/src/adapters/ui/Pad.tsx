// O controle de frente, com a forma do de verdade (as coordenadas do gui/geometry.py) em preto fosco com luz e sombra.
// Com input acende o q tá apertado; com onPress (demo)
// o ponteiro aperta. Os anéis de LED em volta dos analógicos animam sozinhos com as cores de `leds`.
import { Suspense, lazy, memo, useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { msg, t } from './i18n'
import type { Part } from './pad3d/shape'
import { SHELL_KEY, savedShell, webglSupported } from './pad3d/support'
import type { Shell } from './pad3d/support'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LED_COUNT, mix } from '../../domain/led-frame'
import type { InputDrain } from '../../application/ports'
import {
  DECOR, DECOR_SQUARE, DETAILS, DPAD, DPAD_ARMS, DPAD_CROSS, DPAD_X, H, OX, PADDLES, ROUND, SHOULDERS, SHOULDER_PARTS,
  SHOULDER_TEXT, STICKS, TRIGGERS, TRIGGER_BOTTOM, TRIGGER_SPAN, W, arc, closedPath, openPath, BODY,
} from './pad-geometry'
import type { PadPart } from './pad-geometry'

const TOP = -4
const TALL = H + 8
// quanto o miolo do analógico anda com o eixo no fim, em unidades do desenho
const THROW = 8
// anel de luz: lado da caixa (unidades do desenho) com o anel inteiro e o brilho dele; a faixa em si fica no raio ~42
const RING_BOX = 116
// sulco do difusor, por baixo da luz: aparece quando o LED tá apagado
const PIPE_R = 42.5
// LED apagado: o difusor fosco, quase o preto do corpo
export const LED_OFF = '#161616'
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
  // clique numa peça: abre o ajuste dela
  onPick?: (part: Part) => void
}

// os 12 LEDs de um anel (a partir de `first`) num degradê cônico: 0 em cima, sentido horário, e a luz de um LED
// se mistura com a do vizinho como no difusor de verdade, sem buraco entre eles
export function ringGradient(colors: readonly (string | null)[], first: number): string {
  const at = (n: number) => colors[first + (n % 12)] ?? LED_OFF
  const stops = Array.from({ length: 13 }, (_, n) => `${at(n)} ${n * 30}deg`)
  return `conic-gradient(${stops.join(', ')})`
}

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
    </defs>
  )
}

// memo: editar um campo re-renderiza a página, mas o desenho só muda com o q tá apertado
const Drawing = memo(function Drawing({ input, held, onPress, onPick }: Live) {
  const on = (p: PadPart) => p === held || (input.pressed as readonly PadPart[]).includes(p)
  const key = (p: PadPart, lit: boolean, cls = '') => ({
    'data-part': p,
    className: `${cls} key${lit ? ' lit' : ''}`.trim(),
    ...(onPress && { onPointerDown: () => onPress(p), onPointerUp: () => onPress(null), onPointerLeave: () => onPress(null) }),
    ...(onPick && { onClick: () => onPick(p) }),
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
            <circle className="pipe" cx={x} cy={y} r={PIPE_R} />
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
})

const pct = (v: number, of: number) => `${(v / of) * 100}%`

// a luz dos anéis fica fora do SVG, numa camada só dela: trocar a cor repinta só o anel, não o controle inteiro
// (com os filtros de sombra do corpo isso pesava a cada quadro). x0/width: a parte do desenho q o SVG mostra
function Rings({ x0, width }: { x0: number; width: number }) {
  return STICKS.map(([x, y], i) => (
    <div key={x} className="ring-light" data-ring={i} aria-hidden="true"
      style={{ left: pct(x + OX - x0 - RING_BOX / 2, width), top: pct(y - TOP - RING_BOX / 2, TALL), width: pct(RING_BOX, width) }}>
      <span className="ring-glow" />
      <span className="ring-band" />
    </div>
  ))
}

// anima os dois anéis direto no DOM, sem render do React por quadro. Só escreve quando a cor muda (tema fixo ou
// personalizado não custa nada depois do 1º quadro) e para enquanto o controle tá fora da tela
function useLeds(box: RefObject<HTMLDivElement | null>, leds: LedSource) {
  const latest = useRef(leds)
  useEffect(() => {
    latest.current = leds
  })
  useEffect(() => {
    const root = box.current as HTMLDivElement
    const rings = [...root.querySelectorAll<HTMLElement>('.ring-light')]
    const drawn = rings.map(() => '')
    let visible = true
    const seen = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => entries.forEach((e) => (visible = e.isIntersecting)))
      : null
    seen?.observe(root)
    let frame = 0
    let last = -Infinity
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!visible || now - last < LED_FRAME_MS) return
      last = now
      const colors = latest.current(now / 1000)
      rings.forEach((ring, i) => {
        const g = ringGradient(colors, i * 12)
        if (g === drawn[i]) return
        drawn[i] = g
        ring.style.setProperty('--ring', g)
      })
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      seen?.disconnect()
    }
  }, [box])
}

export function Pad({ input = IDLE, held = null, onPress, onPick, leds = IDLE_LEDS }: Partial<Live> & { leds?: LedSource }) {
  const box = useRef<HTMLDivElement>(null)
  useLeds(box, leds)
  return (
    <div ref={box} className="pad-box" translate="no">
      <svg className={onPress || onPick ? 'pad press' : 'pad'} viewBox={`${OX} ${TOP} ${W} ${TALL}`} aria-hidden="true">
        <Defs />
        <Drawing input={input} held={held} onPress={onPress} onPick={onPick} />
      </svg>
      <Rings x0={OX} width={W} />
    </div>
  )
}

// o modelo 3D (e o three.js junto) só baixa quando o navegador tem WebGL
const Pad3D = lazy(() => import('./pad3d/Pad3D'))

const SHELLS: [Shell, string, string][] = [['black', msg('Preto'), '#161618'], ['white', msg('Branco'), '#e7e6e1']]

// Só esse pedaço re-renderiza com o controle, e no máximo uma vez por quadro: o dreno lê a cada 16 ms.
export function LivePad({ source, demo = false, leds = IDLE_LEDS, onPick, sway }: {
  source: Pick<InputDrain, 'onInput'>
  demo?: boolean
  leds?: LedSource
  // clique numa peça do modelo 3D
  onPick?: (part: Part) => void
  sway?: boolean
}) {
  const [input, setInput] = useState(IDLE)
  const [held, setHeld] = useState<PadPart | null>(null)
  const [gl] = useState(webglSupported)
  const [shell, setShell] = useState(savedShell)
  // o App passa uma função nova a cada render; com a referência fixa o desenho memoizado não redesenha à toa
  const latestPick = useRef(onPick)
  useEffect(() => {
    latestPick.current = onPick
  })
  const pick = useCallback((p: Part) => latestPick.current?.(p), [])
  const picker = onPick ? pick : undefined
  const pickShell = (s: Shell) => {
    localStorage.setItem(SHELL_KEY, s)
    setShell(s)
  }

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

  const flat = <Pad input={input} held={held} onPress={demo ? setHeld : undefined} onPick={picker} leds={leds} />
  if (!gl) return flat
  return (
    <div className="pad-stage">
      <Suspense fallback={flat}>
        <Pad3D input={input} demo={demo} leds={leds} shell={shell} onPick={picker} sway={sway} fallback={flat} />
      </Suspense>
      <div className="shell-pick" role="radiogroup" aria-label={t('Cor do controle')}>
        {SHELLS.map(([key, name, color]) => (
          <label key={key} title={t(name)}>
            <input type="radio" name="shell" aria-label={t(name)} checked={shell === key} onChange={() => pickShell(key)} />
            <span style={{ background: color }} />
          </label>
        ))}
      </div>
    </div>
  )
}
