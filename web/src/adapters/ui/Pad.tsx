// Real-photograph 8BitDo Ultimate 2 visualizer across Front, Top, and Back views with 2.5D/3D sculpted edge extrusion.
// Moving triggers (LT/RT) and thumbsticks (L3/R3 + Top chrome shafts) are sliced from the real photos over clean recessed wells (zero ghosting),
// RGB Fire Rings blend dynamically over the front diffuser rings, and tilting reveals real molded rim depth, raised 3D thumbsticks, and specular glare.
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { msg, t } from './i18n'
import { IDLE } from '../../domain/live-input'
import type { LiveInput } from '../../domain/live-input'
import { LED_COUNT, mix } from '../../domain/led-frame'
import type { InputDrain } from '../../application/ports'
import { BACK_PHOTO, FRONT_PHOTO, TOP_PHOTO } from './pad-geometry'
import type { PadPart, Part } from './pad-geometry'

import frontBodyImg from './assets/front-body.png'
import frontRimImg from './assets/front-rim.png'
import frontLtImg from './assets/front-lt.png'
import frontRtImg from './assets/front-rt.png'
import frontStickLImg from './assets/front-stick-l.png'
import frontStickRImg from './assets/front-stick-r.png'
import topBodyImg from './assets/top-body.png'
import topRimImg from './assets/top-rim.png'
import topLtImg from './assets/top-lt.png'
import topRtImg from './assets/top-rt.png'
import topStickLImg from './assets/top-stick-l.png'
import topStickRImg from './assets/top-stick-r.png'
import backBodyImg from './assets/back-body.png'
import backRimImg from './assets/back-rim.png'
import backLtImg from './assets/back-lt.png'
import backRtImg from './assets/back-rt.png'

// Real-photo pixel travel distances
const FRONT_STICK_THROW = 22
const TOP_STICK_THROW_X = 20
const TOP_STICK_THROW_Y = 5
const FRONT_TRIGGER_TRAVEL = 14
const TOP_TRIGGER_TRAVEL = 24
const BACK_TRIGGER_TRAVEL = 13

// Progressive 3D bevel extrusion slices stepping backward behind the real photo plane (smooth molded chamfer curve)
const DEPTH_SLICES: readonly { z: number; scale: number; brightness: number }[] = [
  { z: -2, scale: 0.999, brightness: 0.94 },
  { z: -4, scale: 0.997, brightness: 0.86 },
  { z: -6, scale: 0.995, brightness: 0.78 },
  { z: -8, scale: 0.993, brightness: 0.7 },
  { z: -10, scale: 0.99, brightness: 0.62 },
  { z: -12, scale: 0.987, brightness: 0.54 },
  { z: -14, scale: 0.984, brightness: 0.46 },
  { z: -16, scale: 0.98, brightness: 0.38 },
]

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

function bindKey(part: PadPart, lit: boolean, cls: string, onPress?: (p: PadPart | null) => void, onPick?: (p: Part) => void) {
  return {
    'data-part': part,
    className: `${cls} key${lit ? ' lit' : ''}`.trim(),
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

// Extruded 3D beveled edge stack derived from the exact silhouette of each real photograph
function DepthRim({ rimSrc }: { rimSrc: string }) {
  return (
    <div className="pad-depth-stack" aria-hidden="true">
      {DEPTH_SLICES.map((s) => (
        <img
          key={s.z}
          src={rimSrc}
          alt=""
          className="pad-depth-slice"
          style={{
            transform: `translateZ(${s.z}px) scale(${s.scale})`,
            filter: `brightness(${s.brightness})`,
          }}
        />
      ))}
    </div>
  )
}

// Dynamic studio specular glare masked tightly to the real photo silhouette
function SpecularGlare({ maskSrc }: { maskSrc: string }) {
  const style: CSSProperties = {
    WebkitMaskImage: `url(${maskSrc})`,
    maskImage: `url(${maskSrc})`,
  }
  return <div className="pad-glare" style={style} aria-hidden="true" />
}

// Raised 3D thumbstick cap + molded dark shaft collar hovering cleanly above the front gimbal well
function RaisedSticks({ input, held }: { input: LiveInput; held: PadPart | null }) {
  return FRONT_PHOTO.sticks.map((s, i) => {
    const [dx, dy] = i ? input.right : input.left
    const [bx, by, bw, bh] = s.box
    const lit = isPressed(s.part, input, held) || dx !== 0 || dy !== 0
    const sx = +(((dx * FRONT_STICK_THROW) / bw) * 100).toFixed(2)
    const sy = +(((dy * FRONT_STICK_THROW) / bh) * 100).toFixed(2)
    return (
      <div
        key={s.part}
        className={lit ? 'stick-3d lit' : 'stick-3d'}
        aria-hidden="true"
        style={{
          left: pct(bx, FRONT_PHOTO.w),
          top: pct(by, FRONT_PHOTO.h),
          width: pct(bw, FRONT_PHOTO.w),
          height: pct(bh, FRONT_PHOTO.h),
        }}
      >
        <div
          className="stick-3d-stem"
          style={{ transform: `translate(${sx * 0.55}%, ${sy * 0.55}%) translateZ(5px)` }}
        />
        <img
          src={FRONT_STICK_IMGS[s.part]}
          alt=""
          className="stick-3d-cap"
          style={{ transform: `translate(${sx}%, ${sy}%) translateZ(11px)` }}
        />
      </div>
    )
  })
}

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

const FrontDrawing = memo(function FrontDrawing({ input, held, onPress, onPick }: ViewProps) {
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
            {...bindKey(tr.part, v > 0, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px)` }}
          >
            <image href={FRONT_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />
          </g>
        )
      })}

      {/* Main real dock-free matte-black controller photo with clean recessed stick wells */}
      <image className="photo-base" href={frontBodyImg} x={0} y={0} width={FRONT_PHOTO.w} height={FRONT_PHOTO.h} />

      {/* Shoulder bumper & L4/R4 highlight overlays */}
      {FRONT_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {FRONT_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}

      {/* Clickable LED rings + thumbstick hit/shadow/glow (actual photo caps float at translateZ(11px) in RaisedSticks!) */}
      {FRONT_PHOTO.sticks.map((s, i) => {
        const [dx, dy] = i ? input.right : input.left
        const lit = isPressed(s.part, input, held) || dx !== 0 || dy !== 0
        const tx = +(dx * FRONT_STICK_THROW).toFixed(2)
        const ty = +(dy * FRONT_STICK_THROW).toFixed(2)
        return (
          <g key={s.part}>
            <circle {...bindClick(s.ledPart, 'ring-hit', onPick)} cx={s.cx} cy={s.cy} r={s.r + 22} />
            <g {...bindKey(s.part, lit, 'stick photo-stick', onPress, onPick)}>
              <ellipse
                className="stick-shadow"
                cx={s.cx + dx * FRONT_STICK_THROW * 0.48}
                cy={s.cy + dy * FRONT_STICK_THROW * 0.48 + 5}
                rx={s.r - 1}
                ry={s.r - 2}
              />
              <g className="thumb" style={{ transform: `translate(${tx}px, ${ty}px)` }}>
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
          {...bindKey(a.part, isPressed(a.part, input, held), 'arm hit-shape', onPress, onPick)}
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
          {...bindKey(b.part, isPressed(b.part, input, held), 'button hit-shape', onPress, onPick)}
          cx={b.cx}
          cy={b.cy}
          r={b.r}
        />
      ))}

      {/* Center utility cluster: Select, Home, Start, Star */}
      {FRONT_PHOTO.small.map((b) => (
        <circle
          key={b.part}
          {...bindKey(b.part, isPressed(b.part, input, held), 'button hit-shape', onPress, onPick)}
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

const TopDrawing = memo(function TopDrawing({ input, held, onPress, onPick }: ViewProps) {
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
          <g key={s.part} {...bindKey(s.part, lit, 'top-stick photo-stick', onPress, onPick)}>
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
            {...bindKey(tr.part, v > 0, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px) scaleY(${sy})` }}
          >
            <image href={TOP_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />
          </g>
        )
      })}

      {/* Exact L-notched R1/L1 bumpers and nested R4/L4 highlights */}
      {TOP_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {TOP_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}
    </>
  )
})

const BackDrawing = memo(function BackDrawing({ input, held, onPress, onPick }: ViewProps) {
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
            {...bindKey(tr.part, v > 0, 'trigger photo-trigger', onPress, onPick)}
            data-pull={v}
            style={{ transform: `translateY(${ty}px) scaleY(${sy})` }}
          >
            <image href={BACK_TRIGGER_IMGS[tr.part]} x={x} y={y} width={w} height={h} />
            <path className="hit-shape trigger-glow" d={tr.d} style={{ opacity: v * 0.9 }} />
          </g>
        )
      })}

      {/* Rear bumper & extra shoulder (R4/L4) highlight overlays */}
      {BACK_PHOTO.bumpers.map((b) => (
        <path key={b.part} {...bindKey(b.part, isPressed(b.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={b.d} />
      ))}
      {BACK_PHOTO.extras.map((e) => (
        <path key={e.part} {...bindKey(e.part, isPressed(e.part, input, held), 'shoulder hit-shape', onPress, onPick)} d={e.d} />
      ))}

      {/* Sculpted real-photo PR (left) & PL (right) back paddle highlight overlays */}
      {BACK_PHOTO.paddles.map((pd) => (
        <g key={pd.part} {...bindKey(pd.part, isPressed(pd.part, input, held), 'paddle photo-paddle', onPress, onPick)}>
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

export function Pad({ input = IDLE, held = null, onPress, onPick, leds = IDLE_LEDS, view = 'front' }: Partial<ViewProps> & {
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
          <div className="pad-card-3d">
            <div className="pad-floor-shadow" aria-hidden="true" />
            <DepthRim rimSrc={topRimImg} />
            <svg className={cls} data-side="top" viewBox={`0 0 ${TOP_PHOTO.w} ${TOP_PHOTO.h}`} aria-hidden="true">
              <TopDrawing input={input} held={held} onPress={onPress} onPick={onPick} />
            </svg>
            <SpecularGlare maskSrc={topBodyImg} />
          </div>
        </div>
      )}
      {showFront && (
        <div className="pad-box pad-front-box">
          <div className="pad-card-3d">
            <div className="pad-floor-shadow" aria-hidden="true" />
            <DepthRim rimSrc={frontRimImg} />
            <svg className={cls} data-side="front" viewBox={`0 0 ${FRONT_PHOTO.w} ${FRONT_PHOTO.h}`} aria-hidden="true">
              <FrontDrawing input={input} held={held} onPress={onPress} onPick={onPick} />
            </svg>
            <Rings />
            <RaisedSticks input={input} held={held} />
            <SpecularGlare maskSrc={frontBodyImg} />
          </div>
        </div>
      )}
      {showBack && (
        <div className="pad-box pad-back-box">
          <div className="pad-card-3d">
            <div className="pad-floor-shadow" aria-hidden="true" />
            <DepthRim rimSrc={backRimImg} />
            <svg className={cls} data-side="back" viewBox={`0 0 ${BACK_PHOTO.w} ${BACK_PHOTO.h}`} aria-hidden="true">
              <BackDrawing input={input} held={held} onPress={onPress} onPick={onPick} />
            </svg>
            <SpecularGlare maskSrc={backBodyImg} />
          </div>
        </div>
      )}
    </div>
  )
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

function applyTilt(el: HTMLElement, rx: number, ry: number, gx: number, gy: number, sx: number, sy: number) {
  el.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
  el.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
  el.style.setProperty('--gx', `${gx.toFixed(1)}%`)
  el.style.setProperty('--gy', `${gy.toFixed(1)}%`)
  el.style.setProperty('--sx', `${sx.toFixed(1)}px`)
  el.style.setProperty('--sy', `${sy.toFixed(1)}px`)
}

// Live controller stage: subscribes to InputDrain (max 1 render/frame) with Apple-style view switcher, hover tilt & drag micro-orbit
export function LivePad({ source, demo = false, leds = IDLE_LEDS, onPick, sway }: {
  source: Pick<InputDrain, 'onInput'>
  demo?: boolean
  leds?: LedSource
  onPick?: (part: Part) => void
  sway?: boolean
}) {
  const [input, setInput] = useState(IDLE)
  const [held, setHeld] = useState<PadPart | null>(null)
  const [view, setView] = useState<PadView>(sway ? 'front' : 'all')
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 })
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

  const resetTilt = () => {
    const el = stageRef.current as HTMLDivElement
    el.classList.remove('is-tilting', 'is-dragging')
    applyTilt(el, 0, 0, 50, 28, 0, 0)
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.key, .pickable')) return
    const el = stageRef.current as HTMLDivElement
    dragRef.current = { active: true, x: e.clientX, y: e.clientY }
    el.classList.add('is-tilting', 'is-dragging')
    el.setPointerCapture?.(e.pointerId)
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = stageRef.current as HTMLDivElement
    el.classList.add('is-tilting')
    if (dragRef.current.active) {
      const dx = clamp((e.clientX - dragRef.current.x) / 140, -1, 1)
      const dy = clamp((e.clientY - dragRef.current.y) / 140, -1, 1)
      applyTilt(el, -dy * 20, dx * 20, 50 + dx * 36, 50 + dy * 36, -dx * 22, -dy * 18)
      return
    }
    const r = el.getBoundingClientRect()
    const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1)
    const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1)
    applyTilt(el, -ny * 12, nx * 12, 50 + nx * 32, 50 + ny * 32, -nx * 14, -ny * 12)
  }

  const onUp = () => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    resetTilt()
  }

  const onLeave = () => {
    if (dragRef.current.active) return
    resetTilt()
  }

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

      <div
        ref={stageRef}
        className="pad-viewport"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onLeave}
      >
        <Pad
          input={input}
          held={held}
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
