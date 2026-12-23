// Edição staged do perfil escolhido, um painel por categoria: nada aqui fala com o controle, só despacha pro reducer.
import type { CSSProperties, Dispatch, ReactNode } from 'react'
import type { Snapshot } from '../../application/config-session'
import { PIDS, THEMES } from '../../domain/packet'
import { KEYCODES, defaultSlot } from '../../domain/record'
import type { BUTTONS } from '../../domain/record'
import type { ConfigDoc, Slot } from '../../domain/types'
import { gamepadModeName, profileIndex } from '../../domain/values'
import type { ProfileIndex } from '../../domain/values'
import { msg, t, tr } from './i18n'
import { ICONS } from './icons'
import type { PanelKey } from './pad-geometry'
import type { Action, State } from './state'

// nomes marcados com msg() ficam em português aqui e passam por t() na hora de mostrar
export const PANELS: [PanelKey, string][] = [
  ['buttons', msg('Botões')], ['sticks', msg('Analógicos')], ['triggers', msg('Gatilhos')], ['leds', msg('LEDs')], ['profile', msg('Perfil')],
]
export const THEME_LABEL: Readonly<Record<number, string>> = { 2: msg('Dinâmico'), 3: msg('Roda'), 4: msg('Personalizado'), 5: msg('Desligado') }
export const themeLabel = (theme: number | null) => t(THEME_LABEL[theme ?? -1] ?? msg('desconhecido'))
export const profileName = (i: ProfileIndex) => t('Perfil {n}', { n: i + 1 })
export const firmware = ({ info }: Snapshot) => `${(info.firmware / 100).toFixed(2)}${info.beta ? ` beta ${info.beta}` : ''}`

const KEY_NAMES = [...new Set(Object.values(KEYCODES))]
type Button = (typeof BUTTONS)[number]
// P1/P2 são as borboletas de trás, P3/P4 os botões pequenos do lado do LB/RB (docs/PROTOCOL.md)
const GROUPS: [string, Button[]][] = [
  [msg('Frente'), ['A', 'B', 'X', 'Y']], [msg('Ombros e gatilhos'), ['LB', 'RB', 'LT', 'RT', 'P3', 'P4']], [msg('D-pad'), ['Up', 'Down', 'Left', 'Right']],
  [msg('Centro'), ['Select', 'Start', 'Star', 'Home']], [msg('Clique dos analógicos'), ['L3', 'R3']], [msg('Traseiros'), ['P1', 'P2']],
]
const ALIAS: Partial<Record<Button, [string, string]>> = { P1: ['PR', 'P1'], P2: ['PL', 'P2'], P3: ['L4', 'P3'], P4: ['R4', 'P4'] }
const PRESETS = ['#7c3aed', '#ff2d75', '#ff8a00', '#ffd60a', '#30d158', '#00c7be', '#0a84ff', '#ffffff']

interface Props {
  state: State
  dispatch: Dispatch<Action>
  panel: PanelKey
  onPanel: (p: PanelKey) => void
  changed: ReadonlySet<string>
}

export function Editor({ state, dispatch, panel, onPanel, changed }: Props) {
  const doc = state.doc as ConfigDoc
  const n = state.profile
  const slot = doc.slots[n]
  const edit = (fn: (s: Slot) => void) => dispatch({ type: 'edit', fn: (d) => fn(d.slots[n]) })
  const ctx: Ctx = { slot, edit, dirty: (path) => changed.has(`slots/${n}/${path}`) }
  const title = t((PANELS.find(([k]) => k === panel) as [PanelKey, string])[1])
  const empty = (
    <div className="empty">
      <p>{t('Esse perfil tá vazio no controle.')}</p>
      <button type="button" className="primary" onClick={() => dispatch({ type: 'edit', fn: (d) => void (d.slots[n] = defaultSlot(d, n, profileName(n)).slots[n]) })}>
        {t('Criar com os padrões do app')}
      </button>
    </div>
  )
  const body: Record<PanelKey, () => ReactNode> = {
    buttons: () => <Buttons {...ctx} />,
    sticks: () => <Ranges {...ctx} sec="sticks" />,
    triggers: () => <Ranges {...ctx} sec="triggers" />,
    leds: () => <Leds {...ctx} theme={state.theme} onTheme={(t) => dispatch({ type: 'theme', theme: t })} />,
    profile: () => <Profile {...ctx} state={state} />,
  }

  return (
    <>
      <div className="tiles" role="group" aria-label={t('Categorias')}>
        {PANELS.map(([key, name]) => (
          <button key={key} type="button" className="tile" aria-pressed={key === panel} onClick={() => onPanel(key)}>
            {ICONS[key]}<span>{t(name)}</span>
          </button>
        ))}
      </div>
      <section className="panel" aria-labelledby="panel-title">
        <h2 id="panel-title">{title}</h2>
        {slot.flag !== 'enabled' && empty}
        {(slot.flag === 'enabled' || panel === 'profile') && body[panel]()}
      </section>
    </>
  )
}

interface Ctx {
  slot: Slot
  edit: (fn: (s: Slot) => void) => void
  dirty: (path: string) => boolean
}

const mark = (on: boolean) => (on ? { 'data-changed': '' } : {})

function Buttons({ slot, edit, dirty }: Ctx) {
  return (
    <div className="groups">
      {GROUPS.map(([group, buttons]) => (
        <fieldset key={group} className="card">
          <legend>{t(group)}</legend>
          {buttons.map((b) => {
            const value = slot.mapping[b] as string
            const alias = ALIAS[b]
            return (
              <div key={b} className="remap" translate="no" {...mark(dirty(`mapping/${b}`))}>
                <label htmlFor={`map-${b}`} className="key">{alias ? <>{alias[0]} <small>({alias[1]})</small></> : b}</label>
                <span className="to" aria-hidden="true">{ICONS.arrow}</span>
                <select id={`map-${b}`} value={value} onChange={(e) => edit((s) => void (s.mapping[b] = e.target.value))}>
                  {(KEY_NAMES.includes(value) ? KEY_NAMES : [value, ...KEY_NAMES]).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
            )
          })}
        </fieldset>
      ))}
    </div>
  )
}

interface SliderProps {
  id: string
  label: string
  min?: number
  max: number
  value: number
  changed: boolean
  onChange: (v: number) => void
}

function Slider({ id, label, min = 0, max, value, changed, onChange }: SliderProps) {
  const set = (e: { target: { value: string } }) => onChange(Number(e.target.value))
  return (
    <div className="slider" {...mark(changed)}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} value={value} onChange={set} style={{ '--p': `${((Math.min(value, max) - min) / (max - min)) * 100}%` } as CSSProperties} />
      <input type="number" aria-label={t('{label} (valor)', { label })} min={min} max={max} value={value} onChange={set} />
    </div>
  )
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

// features fica num campo só (máscara); formato desconhecido não vira toggle pra não estragar o q tá lá
function Features({ slot, edit, list }: Ctx & { list: [string, string][] }) {
  const features = slot.special.features
  if (!Array.isArray(features)) return null
  return (
    <div className="switches">
      {list.map(([f, label]) => (
        <Switch key={f} label={t(label)} checked={features.includes(f)}
          onChange={(on) => edit((s) => void (s.special.features = on ? [...features, f] : features.filter((x) => x !== f)))} />
      ))}
    </div>
  )
}

function UnknownFeatures({ slot }: Ctx) {
  const features = slot.special.features
  return Array.isArray(features) ? null : <p className="hint">{t('Opções extras em formato desconhecido ({features}), ficam como estão.', { features: String(features) })}</p>
}

type Side = 'left' | 'right'
type Sec = 'sticks' | 'triggers'
const SIDES: [Side, string, string][] = [['left', 'L', msg('Analógico esquerdo')], ['right', 'R', msg('Analógico direito')]]
const RANGES: Record<Sec, { max: number; unit: string; start: string; end: string; both: [string, string][] }> = {
  sticks: { max: 128, unit: 'S', start: msg('zona morta'), end: msg('alcance'), both: [['swap_sticks', msg('Trocar analógicos')], ['swap_LS_dpad', msg('Trocar LS com d-pad')]] },
  triggers: { max: 255, unit: 'T', start: msg('início'), end: msg('fim'), both: [['swap_triggers', msg('Trocar gatilhos')], ['trigger_rumble', msg('Vibração nos gatilhos')]] },
}

// analógicos e gatilhos têm a mesma forma: início/fim por lado, mais as features dos dois
function Ranges({ sec, ...ctx }: Ctx & { sec: Sec }) {
  const { slot, edit, dirty } = ctx
  const { max, unit, both } = RANGES[sec]
  const pct = (v: number) => (Math.min(v, max) / max) * 100
  return (
    <div className="cards">
      {SIDES.map(([side, k, name]) => {
        const short = `${k}${unit}`
        const value = (end: 'start' | 'end') => slot[sec][`${side}_${end}`]
        return (
          <div key={side} className="card">
            <h3>{sec === 'sticks' ? t(name) : short}</h3>
            {sec === 'sticks' ? (
              <svg className="preview-stick" viewBox="-50 -50 100 100" aria-hidden="true">
                <circle className="outer" r={46} />
                <circle className="reach" r={(pct(value('end')) * 46) / 100} />
                <circle className="dead" r={(pct(value('start')) * 46) / 100} />
              </svg>
            ) : (
              <div className="preview-trigger" aria-hidden="true">
                <span style={{ left: `${pct(value('start'))}%`, right: `${100 - pct(value('end'))}%` }} />
              </div>
            )}
            {(['start', 'end'] as const).map((end) => (
              <Slider key={end} id={`${sec}-${side}_${end}`} label={`${short} ${t(RANGES[sec][end])}`} max={max} value={value(end)}
                changed={dirty(`${sec}/${side}_${end}`)} onChange={(v) => edit((s) => void (s[sec][`${side}_${end}`] = v))} />
            ))}
            {sec === 'sticks' && <Features {...ctx} list={(['X', 'Y'] as const).map((axis) => [`invert_${short}_${axis}`, t('Inverter {axis}', { axis: `${short} ${axis}` })])} />}
          </div>
        )
      })}
      <div className="card wide">
        <h3>{t('Os dois')}</h3>
        <Features {...ctx} list={both} />
        <UnknownFeatures {...ctx} />
      </div>
    </div>
  )
}

// cor do registro pode vir com mais de 6 dígitos (flash apagada = #ffffffff); o seletor só aceita #rrggbb
const rgb = (c: string) => c.slice(0, 7)
const RING_SIDES = [msg('Analógico esquerdo'), msg('Analógico direito')]

function ColorField({ id, label, value, changed, onChange }: { id: string; label: string; value: string; changed: boolean; onChange: (c: string) => void }) {
  return (
    <div className="color" {...mark(changed)}>
      <label htmlFor={id}>{label}</label>
      <div className="color-row">
        <input id={id} type="color" value={rgb(value)} onChange={(e) => onChange(e.target.value)} />
        <code translate="no">{rgb(value)}</code>
      </div>
      <div className="presets">
        {PRESETS.map((c) => <button key={c} type="button" aria-label={`${label}: ${c}`} style={{ background: c }} onClick={() => onChange(c)} />)}
      </div>
    </div>
  )
}

// os três temas têm cores próprias guardadas no perfil; o tema ativo é global e decide qual delas o controle mostra
function Leds({ slot, edit, dirty, theme, onTheme }: Ctx & { theme: number | null; onTheme: (t: number) => void }) {
  const card = (n: number) => `card${theme === n ? ' active' : ''}`
  const title = (n: number) => <h3>{themeLabel(n)}{theme === n && <small>{` · ${t('em uso')}`}</small>}</h3>
  const single = slot.led_single.colors
  return (
    <div className="cards">
      <fieldset className="card wide">
        <legend>{t('Tema de LED (global)')}</legend>
        <div className="segmented">
          {Object.keys(THEMES).map(Number).map((n) => (
            <label key={n}>
              <input type="radio" name="led-theme" checked={theme === n} onChange={() => onTheme(n)} />
              <span>{themeLabel(n)}</span>
            </label>
          ))}
        </div>
        <p className="hint">{t('O tema vale pros três perfis; as cores de cada tema abaixo são deste perfil. Os anéis do desenho mostram o resultado.')}</p>
      </fieldset>
      <div className={card(2)}>
        {title(2)}
        <ColorField id="led-color" label={t('Cor do efeito')} value={slot.led_dynamic.color} changed={dirty('led_dynamic/color')}
          onChange={(c) => edit((s) => void (s.led_dynamic.color = c))} />
        <ColorField id="led-bg_color" label={t('Fundo do efeito')} value={slot.led_dynamic.bg_color} changed={dirty('led_dynamic/bg_color')}
          onChange={(c) => edit((s) => void (s.led_dynamic.bg_color = c))} />
      </div>
      <div className={card(3)}>
        {title(3)}
        <ColorField id="hot-color" label={t('Cor da roda')} value={slot.led_hotwheel.color} changed={dirty('led_hotwheel/color')}
          onChange={(c) => edit((s) => void (s.led_hotwheel.color = c))} />
        <ColorField id="hot-bg_color" label={t('Fundo da roda')} value={slot.led_hotwheel.bg_color} changed={dirty('led_hotwheel/bg_color')}
          onChange={(c) => edit((s) => void (s.led_hotwheel.bg_color = c))} />
        <Slider id="hot-speed" label={t('Velocidade da roda')} min={1} max={15} value={slot.led_hotwheel.speed} changed={dirty('led_hotwheel/speed')}
          onChange={(v) => edit((s) => void (s.led_hotwheel.speed = v))} />
      </div>
      <div className={`${card(4)} wide`}>
        {title(4)}
        <ColorField id="single-all" label={t('Todos os LEDs')} value={single[0] as string} changed={false}
          onChange={(c) => edit((s) => void (s.led_single.colors = s.led_single.colors.map(() => c)))} />
        <p className="hint">{t('Ou um por um, na posição de cada LED em volta do analógico:')}</p>
        <div className="led-rings">
          {RING_SIDES.map((side, r) => (
            <fieldset key={side} className="led-ring">
              <legend>{t(side)}</legend>
              {Array.from({ length: 12 }, (_, n) => {
                const i = r * 12 + n
                const a = (n * 30 * Math.PI) / 180
                return (
                  <input key={i} type="color" className="led-dot" value={rgb(single[i] as string)} {...mark(dirty(`led_single/colors/${i}`))}
                    aria-label={t('{side} · LED {n}', { side: t(side), n: n + 1 })}
                    style={{ left: `${50 + 40 * Math.sin(a)}%`, top: `${50 - 40 * Math.cos(a)}%` }}
                    onChange={(e) => edit((s) => void (s.led_single.colors[i] = e.target.value))} />
                )
              })}
            </fieldset>
          ))}
        </div>
      </div>
    </div>
  )
}

function Profile({ slot, edit, state }: Ctx & { state: State }) {
  const snap = state.snap as Snapshot
  const read = snap.record.toDoc()
  const pid = snap.info.devicePid
  return (
    <div className="cards">
      {slot.flag === 'enabled' && (
        <div className="card">
          <label htmlFor="profile-name">{t('Nome do perfil')}</label>
          <input id="profile-name" name="profile-name" className="text" autoComplete="off" spellCheck={false} value={slot.name} maxLength={16} onChange={(e) => edit((s) => void (s.name = e.target.value))} />
          <p className="hint">{t('Até 16 caracteres, aparece no app oficial.')}</p>
        </div>
      )}
      <section className="card" aria-labelledby="info-title">
        <h3 id="info-title">{t('Controle')}</h3>
        <dl className="info">
          <dt>Firmware</dt>
          <dd>{firmware(snap)}</dd>
          <dt>{t('PID reportado')}</dt>
          <dd translate="no">{`0x${pid.toString(16).padStart(4, '0')} (${PIDS[pid] ?? '?'})`}</dd>
          <dt>{t('Modo')}</dt>
          <dd>{tr(gamepadModeName(read.gamepad_mode))}</dd>
          <dt>{t('Perfil ativo')}</dt>
          <dd>{activeProfile(read)}</dd>
          <dt>{t('Tema de LED')}</dt>
          <dd>{themeLabel(snap.theme)}</dd>
        </dl>
        {!state.demo && <p className="hint">{t('Enquanto a sessão tá aberta a página fica lendo o joystick (getGamepads) pro firmware atender o canal de config.')}</p>}
      </section>
    </div>
  )
}

export const activeProfile = (doc: ConfigDoc) => (doc.cur_slot < 3 ? profileName(profileIndex(doc.cur_slot)) : t('padrão (sem perfil custom)'))
