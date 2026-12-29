// Real-photograph 8BitDo Ultimate 2 visualizer across static flat Front, Top, and Back views.
// Moving triggers (LT/RT) and thumbsticks (L3/R3 + Top chrome shafts) are sliced from the real photos over clean recessed wells (zero ghosting),
// RGB Fire Rings blend dynamically over the front diffuser rings, and buttons/bumpers/back paddles highlight directly on the photos.
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { msg, t } from './i18n'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LED_COUNT, mix } from '../../domain/led-frame'
import type { InputDrain } from '../../application/ports'
import { BACK_PHOTO, FRONT_PHOTO, TOP_PHOTO } from './pad-geometry'
import type { PadPart, Part } from './pad-geometry'

import frontBodyImg from './assets/front-body.png'
import frontLtImg from './assets/front-lt.png'
import frontRtImg from './assets/front-rt.png'
import frontStickLImg from './assets/front-stick-l.png'
import frontStickRImg from './assets/front-stick-r.png'
import topBodyImg from './assets/top-body.png'
import topLtImg from './assets/top-lt.png'
import topRtImg from './assets/top-rt.png'
import topStickLImg from './assets/top-stick-l.png'
import topStickRImg from './assets/top-stick-r.png'
import backBodyImg from './assets/back-body.png'
import backLtImg from './assets/back-lt.png'
import backRtImg from './assets/back-rt.png'

// Real-photo pixel travel distances
const FRONT_STICK_THROW = 22
const TOP_STICK_THROW_X = 20
const TOP_STICK_THROW_Y = 5
const FRONT_TRIGGER_TRAVEL = 14
const TOP_TRIGGER_TRAVEL = 24
const BACK_TRIGGER_TRAVEL = 13

// Unlit diffuser ring base tone
export const LED_OFF = '#161616'
// ~30fps is plenty for smooth hardware LED effects
export const LED_FRAME_MS = 33

export type LedSource = (t: number) => readonly (string | null)[]
export type PadView = 'all' | 'front' | 'top' | 'back'

export const IDLE_LEDS: LedSource = (time) =>
  Array.from({ length: LED_COUNT }, (_, i) => mix('#00acac', '#06302f', (Math.sin(time * 1.6 + (i % 12) * 0.52) + 1) / 2))

const VIEWS: readonly [PadView, string][] = [
  ['all', msg('Todos')],
  ['front', msg('Frente')],
  ['top', msg('Topo')],
  ['back', msg('Trás')],
]

const FRONT_TRIGGER_IMGS = { LT: frontLtImg, RT: frontRtImg } as const
const FRONT_STICK_IMGS = { L3: frontStickLImg, R3: frontStickRImg } as const
const TOP_TRIGGER_IMGS = { LT: topLtImg, RT: topRtImg } as const
const TOP_STICK_IMGS = { L3: topStickLImg, R3: topStickRImg } as const
const BACK_TRIGGER_IMGS = { LT: backLtImg, RT: backRtImg } as const

interface ViewProps {
  input: LiveInput
  held: PadPart | null
  selected: Part | null
  onPress?: (part: PadPart | null) => void
  onPick?: (part: Part) => void
}

// Conic gradient smoothly blending the 12 LEDs around a thumbstick diffuser ring
export function ringGradient(colors: readonly (string | null)[], first: number): string {
  const at = (n: number) => colors[first + (n % 12)] ?? LED_OFF
  const stops = Array.from({ length: 13 }, (_, n) => `${at(n)} ${n * 30}deg`)
  return `conic-gradient(${stops.join(', ')})`
}

function isPressed(part: PadPart, input: LiveInput, held: PadPart | null): boolean {
  return part === held || (input.pressed as readonly PadPart[]).includes(part)
}

function triggerValue(part: 'LT' | 'RT', input: LiveInput, held: PadPart | null): number {
  return held === part ? 1 : part === 'RT' ? input.rt : input.lt
}

function bindKey(part: PadPart, lit: boolean, sel: boolean, cls: string, onPress?: (p: PadPart | null) => void, onPick?: (p: Part) => void) {
  return {
    'data-part': part,
    className: `${cls} key${lit ? ' lit' : ''}${sel ? ' selected' : ''}`.trim(),
    ...(onPress && {
      onPointerDown: () => onPress(part),
      onPointerUp: () => onPress(null),
      onPointerLeave: () => onPress(null),
    }),
    ...(onPick && { onClick: () => onPick(part) }),
  }
}

function bindClick(part: 'Profile' | 'LedL' | 'LedR', cls: string, onPick?: (p: Part) => void) {
  return {
    'data-part': part,
    className: `${cls}${onPick ? ' pickable' : ''}`,
    ...(onPick && { onClick: () => onPick(part) }),
  }
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

// Dynamic RGB Fire Ring glow overlays positioned precisely on the front photo's neutral frosted rings
function Rings() {
  return FRONT_PHOTO.sticks.map((s, i) => (
    <div
      key={s.part}
      className="ring-light"
      data-ring={i}
      aria-hidden="true"
      style={{
        left: pct(s.cx - s.ringBox / 2, FRONT_PHOTO.w),
        top: pct(s.cy - s.ringBox / 2, FRONT_PHOTO.h),
        width: pct(s.ringBox, FRONT_PHOTO.w),
      }}
    >
      <span className="ring-glow" />
      <span className="ring-band" />
    </div>
  ))
}

// Updates LED rings directly on the DOM at ~30fps without React re-renders; pauses when offscreen
function useLeds(box: RefObject<HTMLDivElement | null>, leds: LedSource, active: boolean) {
  const latest = useRef(leds)
  useEffect(() => {
    latest.current = leds
  })
  useEffect(() => {
    if (!active) return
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
  }, [box, active])
}

const FrontDrawing = memo(function FrontDrawing({ input, held, selected, onPress, onPick }: ViewProps) {
  return (
    <>
      {/* Moving real-photo upper trigger crowns tucked behind the body shell */}
      {FRONT_PHOTO.triggers.map((tr) => {
        const v = triggerValue(tr.part, input, held)
        const ty = +(v * FRONT_TRIGGER_TRAVEL).toFixed(2)
        const [x, y, w, h] = tr.box
        return (
          <g
            key={tr.part}
            {...bindKey(tr.part, v > 0, selected === tr.part, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px)` }}
          >
            <image href={FRONT_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape" d={tr.d} />
            {v > 0 && <path className="trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />}
          </g>
        )
      })}

      {/* Main real dock-free matte-black controller photo with clean recessed stick wells */}
      <image className="photo-base" href={frontBodyImg} x={0} y={0} width={FRONT_PHOTO.w} height={FRONT_PHOTO.h} />

      {/* Shoulder bumper & L4/R4 highlight overlays */}
      {FRONT_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), selected === b.part, 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {FRONT_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), selected === e.part, 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}

      {/* Clickable LED rings + flat 2D moving real-photo thumbsticks over clean recessed wells */}
      {FRONT_PHOTO.sticks.map((s, i) => {
        const [dx, dy] = i ? input.right : input.left
        const [bx, by, bw, bh] = s.box
        const lit = isPressed(s.part, input, held) || dx !== 0 || dy !== 0
        const tx = +(dx * FRONT_STICK_THROW).toFixed(2)
        const ty = +(dy * FRONT_STICK_THROW).toFixed(2)
        return (
          <g key={s.part}>
            <circle {...bindClick(s.ledPart, 'ring-hit', onPick)} cx={s.cx} cy={s.cy} r={s.r + 22} />
            <g {...bindKey(s.part, lit, selected === s.part, 'stick photo-stick', onPress, onPick)}>
              <ellipse
                className="stick-shadow"
                cx={s.cx + dx * FRONT_STICK_THROW * 0.48}
                cy={s.cy + dy * FRONT_STICK_THROW * 0.48 + 5}
                rx={s.r - 1}
                ry={s.r - 2}
              />
              <g className="thumb" style={{ transform: `translate(${tx}px, ${ty}px)` }}>
                <image href={FRONT_STICK_IMGS[s.part]} x={bx} y={by} width={bw} height={bh} />
                <circle className="stick-hit-fill" cx={s.cx} cy={s.cy} r={s.r} />
                <circle className="stick-ring-glow" cx={s.cx} cy={s.cy} r={s.r - 1} />
              </g>
            </g>
          </g>
        )
      })}

      {/* D-pad directional arm highlights right on the real cross */}
      {FRONT_PHOTO.dpadArms.map((a) => (
        <rect
          key={a.part}
          {...bindKey(a.part, isPressed(a.part, input, held), selected === a.part, 'arm hit-shape', onPress, onPick)}
          x={a.x}
          y={a.y}
          width={a.w}
          height={a.h}
          rx={a.rx}
        />
      ))}

      {/* ABXY face button highlights right on the real glossy buttons */}
      {FRONT_PHOTO.face.map((b) => (
        <circle
          key={b.part}
          {...bindKey(b.part, isPressed(b.part, input, held), selected === b.part, 'button hit-shape', onPress, onPick)}
          cx={b.cx}
          cy={b.cy}
          r={b.r}
        />
      ))}

      {/* Center utility cluster: Select, Home, Start, Star */}
      {FRONT_PHOTO.small.map((b) => (
        <circle
          key={b.part}
          {...bindKey(b.part, isPressed(b.part, input, held), selected === b.part, 'button hit-shape', onPress, onPick)}
          cx={b.cx}
          cy={b.cy}
          r={b.r}
        />
      ))}

      {/* Clickable Profile pill */}
      <rect
        {...bindClick('Profile', 'profile-hit', onPick)}
        x={FRONT_PHOTO.profile.x}
        y={FRONT_PHOTO.profile.y}
        width={FRONT_PHOTO.profile.w}
        height={FRONT_PHOTO.profile.h}
        rx={FRONT_PHOTO.profile.rx}
      />
    </>
  )
})

const TopDrawing = memo(function TopDrawing({ input, held, selected, onPress, onPick }: ViewProps) {
  return (
    <>
      {/* Moving real-photo chrome-shaft thumbsticks tucked cleanly behind the top ridge */}
      {TOP_PHOTO.sticks.map((s) => {
        const [dx, dy] = s.axis === 'right' ? input.right : input.left
        const lit = isPressed(s.part, input, held) || dx !== 0 || dy !== 0
        const [x, y, w, h] = s.box
        const tx = +(dx * TOP_STICK_THROW_X).toFixed(2)
        const ty = +(dy * TOP_STICK_THROW_Y).toFixed(2)
        return (
          <g key={s.part} {...bindKey(s.part, lit, selected === s.part, 'top-stick photo-stick', onPress, onPick)}>
            <g className="thumb-top" style={{ transform: `translate(${tx}px, ${ty}px)` }}>
              <image href={TOP_STICK_IMGS[s.part]} x={x} y={y} width={w} height={h} />
            </g>
          </g>
        )
      })}

      {/* Real user Top photo with recessed trigger cavities & clean trimmed top ridge */}
      <image className="photo-base" href={topBodyImg} x={0} y={0} width={TOP_PHOTO.w} height={TOP_PHOTO.h} />

      {/* Moving real-photo R2 (left RT) & L2 (right LT) analog trigger paddles */}
      {TOP_PHOTO.triggers.map((tr) => {
        const v = triggerValue(tr.part, input, held)
        const ty = +(-v * TOP_TRIGGER_TRAVEL).toFixed(2)
        const sy = +(1 - v * 0.14).toFixed(3)
        const [x, y, w, h] = tr.box
        return (
          <g
            key={tr.part}
            {...bindKey(tr.part, v > 0, selected === tr.part, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px) scaleY(${sy})` }}
          >
            <image href={TOP_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape" d={tr.d} />
            {v > 0 && <path className="trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />}
          </g>
        )
      })}

      {/* Exact L-notched R1/L1 bumpers and nested R4/L4 highlights */}
      {TOP_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), selected === b.part, 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {TOP_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), selected === e.part, 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}
    </>
  )
})

const BackDrawing = memo(function BackDrawing({ input, held, selected, onPress, onPick }: ViewProps) {
  return (
    <>
      {/* Real user Back photo with dark recessed upper trigger sockets */}
      <image className="photo-base" href={backBodyImg} x={0} y={0} width={BACK_PHOTO.w} height={BACK_PHOTO.h} />

      {/* Moving real-photo curved rear RT (left) & LT (right) triggers inside their sockets */}
      {BACK_PHOTO.triggers.map((tr) => {
        const v = triggerValue(tr.part, input, held)
        const ty = +(v * BACK_TRIGGER_TRAVEL).toFixed(2)
        const sy = +(1 - v * 0.12).toFixed(3)
        const [x, y, w, h] = tr.box
        return (
          <g
            key={tr.part}
            {...bindKey(tr.part, v > 0, selected === tr.part, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px) scaleY(${sy})` }}
          >
            <image href={BACK_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape" d={tr.d} />
            {v > 0 && <path className="trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />}
          </g>
        )
      })}

      {/* Rear bumper & extra shoulder (R4/L4) highlight overlays */}
      {BACK_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), selected === b.part, 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {BACK_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), selected === e.part, 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}

      {/* Sculpted real-photo PR (left) & PL (right) back paddle highlight overlays */}
      {BACK_PHOTO.paddles.map((pd) => (
        <g key={pd.part} {...bindKey(pd.part, isPressed(pd.part, input, held), selected === pd.part, 'paddle photo-paddle', onPress, onPick)}>
          <path className="paddle-aura" d={pd.d} />
          <path className="hit-shape paddle-hit" d={pd.d} />
        </g>
      ))}
    </>
  )
})

function Telemetry({ input, held }: { input: LiveInput; held: PadPart | null }) {
  const lt = triggerValue('LT', input, held)
  const rt = triggerValue('RT', input, held)
  const active = held && !(input.pressed as readonly PadPart[]).includes(held)
    ? [...input.pressed, held]
    : input.pressed
  return (
    <div className="telemetry" aria-label={t('Entrada ao vivo')}>
      <div className="trig-meter" data-active={lt > 0 || undefined}>
        <span className="meter-key">LT</span>
        <span className="meter-track"><span className="meter-fill" style={{ transform: `scaleX(${lt})` }} /></span>
        <span className="meter-val">{`${Math.round(lt * 100)}%`}</span>
      </div>
      <div className="active-chips" aria-hidden="true">
        {active.map((k) => <span key={k} className="chip-lit">{k}</span>)}
      </div>
      <div className="trig-meter" data-active={rt > 0 || undefined}>
        <span className="meter-key">RT</span>
        <span className="meter-track"><span className="meter-fill" style={{ transform: `scaleX(${rt})` }} /></span>
        <span className="meter-val">{`${Math.round(rt * 100)}%`}</span>
      </div>
    </div>
  )
}

export function Pad({ input = IDLE, held = null, selected = null, onPress, onPick, leds = IDLE_LEDS, view = 'front' }: Partial<ViewProps> & {
  leds?: LedSource
  view?: PadView
}) {
  const box = useRef<HTMLDivElement>(null)
  const showFront = view === 'all' || view === 'front'
  const showTop = view === 'all' || view === 'top'
  const showBack = view === 'all' || view === 'back'
  useLeds(box, leds, showFront)
  const cls = onPress || onPick ? 'pad press' : 'pad'

  return (
    <div ref={box} className={`pad-views view-${view}`} translate="no">
      {showTop && (
        <div className="pad-box pad-top-box">
          <svg className={cls} data-side="top" viewBox={`0 0 ${TOP_PHOTO.w} ${TOP_PHOTO.h}`} aria-hidden="true">
            <TopDrawing input={input} held={held} selected={selected} onPress={onPress} onPick={onPick} />
          </svg>
        </div>
      )}
      {showFront && (
        <div className="pad-box pad-front-box">
          <svg className={cls} data-side="front" viewBox={`0 0 ${FRONT_PHOTO.w} ${FRONT_PHOTO.h}`} aria-hidden="true">
            <FrontDrawing input={input} held={held} selected={selected} onPress={onPress} onPick={onPick} />
          </svg>
          <Rings />
        </div>
      )}
      {showBack && (
        <div className="pad-box pad-back-box">
          <svg className={cls} data-side="back" viewBox={`0 0 ${BACK_PHOTO.w} ${BACK_PHOTO.h}`} aria-hidden="true">
            <BackDrawing input={input} held={held} selected={selected} onPress={onPress} onPick={onPick} />
          </svg>
        </div>
      )}
    </div>
  )
}

// Live controller stage: subscribes to InputDrain (max 1 render/frame) with static flat 2D real photos
export function LivePad({ source, demo = false, leds = IDLE_LEDS, selected = null, onPick, sway }: {
  source: Pick<InputDrain, 'onInput'>
  demo?: boolean
  leds?: LedSource
  selected?: Part | null
  onPick?: (part: Part) => void
  sway?: boolean
}) {
  const [input, setInput] = useState(IDLE)
  const [held, setHeld] = useState<PadPart | null>(null)
  const [view, setView] = useState<PadView>(sway ? 'front' : 'all')
  const latestPick = useRef(onPick)
  useEffect(() => {
    latestPick.current = onPick
  })
  const pick = useCallback((p: Part) => latestPick.current?.(p), [])
  const picker = onPick ? pick : undefined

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

  return (
    <div className={sway ? 'pad-stage is-hero' : 'pad-stage'}>
      <div className="stage-controls">
        <div className="view-switch" role="radiogroup" aria-label={t('Vista do controle')}>
          {VIEWS.map(([key, label]) => (
            <label key={key}>
              <input type="radio" name={sway ? 'hero-view' : 'pad-view'} checked={view === key} onChange={() => setView(key)} />
              <span>{t(label)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="pad-viewport">
        <Pad
          input={input}
          held={held}
          selected={selected}
          onPress={demo ? setHeld : undefined}
          onPick={picker}
          leds={leds}
          view={view}
        />
      </div>

      <Telemetry input={input} held={held} />
    </div>
  )
}
