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
import { Macros } from './Macros'
import { CX, DOT, DPAD, DPAD_ARM, DPAD_HALF, DPAD_WELL, FACE, HOME, HOME_RING, OUTLINE, PILL, PLAYER_LEDS, RING, SMALL, SMALL_R, STICKS } from './pad3d/shape'
import type { Pt } from './pad3d/shape'
import type { MacroIo } from './Macros'
import type { PanelKey } from './pad-geometry'
import type { Action, State } from './state'

// nomes marcados com msg() ficam em português aqui e passam por t() na hora de mostrar
export const PANELS: [PanelKey, string][] = [
  ['buttons', msg('Botões')], ['sticks', msg('Analógicos')], ['triggers', msg('Gatilhos')], ['rumble', msg('Vibração')], ['gyro', msg('Giroscópio')],
  ['leds', msg('LEDs')], ['macros', msg('Macros')], ['profile', msg('Perfil')],
]
export const THEME_LABEL: Readonly<Record<number, string>> = { 2: msg('Dinâmico'), 3: msg('Roda'), 4: msg('Personalizado'), 5: msg('Desligado') }
export const themeLabel = (theme: number | null) => t(THEME_LABEL[theme ?? -1] ?? msg('desconhecido'))
export const profileName = (i: ProfileIndex) => t('Perfil {n}', { n: i + 1 })
export const firmware = ({ info }: Snapshot) => `${(info.firmware / 100).toFixed(2)}${info.beta ? ` beta ${info.beta}` : ''}`

const KEY_NAMES = [...new Set(Object.values(KEYCODES))]
type Button = (typeof BUTTONS)[number]
// o mapa usa as mesmas medidas do controle de verdade q o modelo 3D (px da foto de frente). Em cima do contorno ficam
// os de ombro como se vê o controle de frente: LB/RB na borda, LT/RT e L4/R4 (P3/P4) atrás deles. PL/PR (P2/P1) são
// as borboletas de trás: aparecem tracejadas nas pegadas, onde o dedo alcança (docs/PROTOCOL.md)
const VIEW = { x: 90, y: 262, w: 1116, h: 878 } as const
const flip = ([x, y]: Pt): Pt => [2 * CX - x, y]
// forma de cada tecla: redonda com diâmetro d, ombro com largura w, ou do tamanho do texto
type Shape = { round: number } | { wide: number } | null
const MAP: [Button, Pt, Shape][] = [
  ['LT', [292, 306], { wide: 136 }], ['P3', [414, 308], { wide: 78 }], ['LB', [334, 366], { wide: 196 }],
  ['RT', flip([292, 306]), { wide: 136 }], ['P4', flip([414, 308]), { wide: 78 }], ['RB', flip([334, 366]), { wide: 196 }],
  ['L3', STICKS.L3, { round: 104 }], ['R3', STICKS.R3, { round: 104 }],
  ['Up', [DPAD[0], DPAD[1] - 62], null], ['Down', [DPAD[0], DPAD[1] + 62], null],
  ['Left', [DPAD[0] - 64, DPAD[1]], null], ['Right', [DPAD[0] + 64, DPAD[1]], null],
  ['Select', SMALL.Select, null], ['Home', HOME, null], ['Start', SMALL.Start, null], ['Star', SMALL.Star, null],
  ['Y', FACE.Y, { round: 76 }], ['X', FACE.X, { round: 76 }], ['B', FACE.B, { round: 76 }], ['A', FACE.A, { round: 76 }],
  ['P2', [230, 992], null], ['P1', flip([230, 992]), null],
]
// a cruceta é a única q mostra seta no lugar do nome (o nome fica pro leitor de tela)
const ARROW: Partial<Record<Button, string>> = { Up: '↑', Down: '↓', Left: '←', Right: '→' }
const pct = (v: number, from: number, size: number) => `${(((v - from) / size) * 100).toFixed(2)}%`
const BODY = `M${OUTLINE.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
const CROSS = (() => {
  const [x, y] = DPAD
  const [a, h] = [DPAD_ARM, DPAD_HALF]
  const pts: Pt[] = [[-h, -a], [h, -a], [h, -h], [a, -h], [a, h], [h, h], [h, a], [-h, a], [-h, h], [-a, h], [-a, -h], [-h, -h]]
  return `M${pts.map(([dx, dy]) => `${x + dx} ${y + dy}`).join('L')}Z`
})()

// o controle desenhado atrás das teclas: contorno, anéis dos analógicos, cruceta, Home e os enfeites do meio
function MapBody() {
  return (
    <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      <path className="body" d={BODY} />
      {Object.values(STICKS).map(([x, y]) => <circle key={x} className="ring" cx={x} cy={y} r={(RING.inner + RING.outer) / 2} />)}
      <circle className="well" cx={DPAD[0]} cy={DPAD[1]} r={DPAD_WELL} />
      <path className="detail" d={CROSS} />
      <circle className="ring" cx={HOME[0]} cy={HOME[1]} r={(HOME_RING.inner + HOME_RING.outer) / 2} />
      <circle className="detail" cx={SMALL.Shot[0]} cy={SMALL.Shot[1]} r={SMALL_R} />
      <circle className="dot" cx={DOT[0]} cy={DOT[1]} r={5} />
      <rect className="detail" x={PILL[0] - 26} y={PILL[1] - 11} width={52} height={22} rx={11} />
      {PLAYER_LEDS.map(([x, y]) => <circle key={y} className="dot" cx={x} cy={y} r={4} />)}
    </svg>
  )
}

// atalhos em volta do desenho: abrem o painel e levam o foco pro campo (raw: nome de botão, não traduz)
export interface Part { label: string; raw?: boolean; panel: PanelKey; field: string }
export const PARTS: Record<'left' | 'right', Part[]> = {
  left: [
    { label: 'LT · LB', raw: true, panel: 'triggers', field: 'triggers-left_start' },
    { label: msg('Analógico esquerdo'), panel: 'sticks', field: 'sticks-left_start' },
    { label: msg('D-pad'), panel: 'buttons', field: 'map-Up' },
    { label: 'L4 · PL', raw: true, panel: 'buttons', field: 'map-P3' },
  ],
  right: [
    { label: 'RT · RB', raw: true, panel: 'triggers', field: 'triggers-right_start' },
    { label: 'A B X Y', raw: true, panel: 'buttons', field: 'map-A' },
    { label: msg('Analógico direito'), panel: 'sticks', field: 'sticks-right_start' },
    { label: 'R4 · PR', raw: true, panel: 'buttons', field: 'map-P4' },
  ],
}
const ALIAS: Partial<Record<Button, [string, string]>> = { P1: ['PR', 'P1'], P2: ['PL', 'P2'], P3: ['L4', 'P3'], P4: ['R4', 'P4'] }
const PRESETS = ['#7c3aed', '#ff2d75', '#ff8a00', '#ffd60a', '#30d158', '#00c7be', '#0a84ff', '#ffffff']

interface Props {
  state: State
  dispatch: Dispatch<Action>
  panel: PanelKey
  onPanel: (p: PanelKey) => void
  changed: ReadonlySet<string>
  macroIo: MacroIo
}

// as categorias numa fileira de chips logo embaixo do desenho
export function Categories({ panel, onPanel }: Pick<Props, 'panel' | 'onPanel'>) {
  return (
    <nav className="tiles" aria-label={t('Categorias')}>
      {PANELS.map(([key, name]) => (
        <button key={key} type="button" className="tile" aria-pressed={key === panel} onClick={() => onPanel(key)}>
          {ICONS[key]}<span>{t(name)}</span>
        </button>
      ))}
    </nav>
  )
}

export function Editor({ state, dispatch, panel, changed, macroIo }: Omit<Props, 'onPanel'>) {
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
    rumble: () => <Rumble {...ctx} />,
    gyro: () => <Gyro {...ctx} />,
    leds: () => <Leds {...ctx} theme={state.theme} onTheme={(t) => dispatch({ type: 'theme', theme: t })} />,
    macros: () => <Macros doc={doc} profile={n} io={macroIo} />,
    profile: () => <Profile {...ctx} state={state} />,
  }

  return (
    <section className="panel" aria-labelledby="panel-title">
      <h2 id="panel-title">{title}</h2>
      {slot.flag !== 'enabled' && empty}
      {(slot.flag === 'enabled' || panel === 'profile') && body[panel]()}
    </section>
  )
}

interface Ctx {
  slot: Slot
  edit: (fn: (s: Slot) => void) => void
  dirty: (path: string) => boolean
}

const mark = (on: boolean) => (on ? { 'data-changed': '' } : {})

// o mapa: cada botão no lugar dele; clicar nele abre direto a lista do q ele envia (o select fica por cima, invisível)
function Buttons({ slot, edit, dirty }: Ctx) {
  return (
    <>
      <p className="hint">{t('Clique num botão do mapa e escolha o q ele envia.')}</p>
      <div className="button-map" translate="no">
        <MapBody />
        {MAP.map(([b, [x, y], shape]) => {
          const value = slot.mapping[b] as string
          const alias = ALIAS[b]
          const arrow = ARROW[b]
          const size = shape && ('round' in shape ? shape.round : shape.wide)
          const style = { left: pct(x, VIEW.x, VIEW.w), top: pct(y, VIEW.y, VIEW.h), ...(size && { width: pct(VIEW.x + size, VIEW.x, VIEW.w) }) }
          const kind = shape ? ('round' in shape ? ' round' : ' wide') : ''
          return (
            <div key={b} className={`bkey face-${b}${kind}${b === 'P1' || b === 'P2' ? ' back' : ''}`} style={style} {...mark(dirty(`mapping/${b}`))}>
              <label htmlFor={`map-${b}`}>{alias ? <>{alias[0]} <small>({alias[1]})</small></> : (arrow ?? b)}</label>
              {value !== b && <span className="sends" aria-hidden="true">→ {value}</span>}
              <select id={`map-${b}`} aria-label={arrow && b} value={value} onChange={(e) => edit((s) => void (s.mapping[b] = e.target.value))}>
                {(KEY_NAMES.includes(value) ? KEY_NAMES : [value, ...KEY_NAMES]).map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          )
        })}
      </div>
      <p className="hint">{t('PL e PR ficam atrás, nas pegadas; L4 e R4 do lado do LB e do RB.')}</p>
    </>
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
  triggers: { max: 255, unit: 'T', start: msg('início'), end: msg('fim'), both: [['swap_triggers', msg('Trocar gatilhos')]] },
}

// analógicos e gatilhos têm a mesma forma: início/fim por lado, mais as features dos dois
function Ranges({ sec, ...ctx }: Ctx & { sec: Sec }) {
  const { slot, edit, dirty } = ctx
  const { max, unit, both } = RANGES[sec]
  const pct = (v: number) => (Math.min(v, max) / max) * 100
  return (
    <div className={sec === 'sticks' ? 'cards pair' : 'cards'}>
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

// motores em passos de 20% (o float do registro, 0 a 1), igual o app; flash apagada vale 100%
const MOTORS: [Side, string][] = [['left', msg('Motor esquerdo')], ['right', msg('Motor direito')]]
// vibração nos gatilhos (XInput): mesmas faixas do app, início 1-91% e fim 9-100%
const TRIGGER_RUMBLE: [string, string, number, number][] = [
  ['left_start', msg('LT início'), 1, 91], ['left_end', msg('LT fim'), 9, 100], ['right_start', msg('RT início'), 1, 91], ['right_end', msg('RT fim'), 9, 100],
]

function Rumble(ctx: Ctx) {
  const { slot, edit, dirty } = ctx
  return (
    <div className="cards">
      <div className="card">
        <h3>{t('Motores')}</h3>
        {MOTORS.map(([side, label]) => (
          <Slider key={side} id={`rumble-${side}`} label={`${t(label)} (×20%)`} max={5} value={Math.round((slot.rumble[side] ?? 1) * 5)}
            changed={dirty(`rumble/${side}`)} onChange={(v) => edit((s) => void (s.rumble[side] = v / 5))} />
        ))}
        <p className="hint">{t('0 desliga o motor; 5 é a força toda.')}</p>
      </div>
      <div className="card">
        <h3>{t('Vibração nos gatilhos')}</h3>
        <Features {...ctx} list={[['trigger_rumble', msg('Ativar')]]} />
        {TRIGGER_RUMBLE.map(([k, label, min, max]) => {
          const key = k as 'left_start'
          return (
            <Slider key={k} id={`xr-${k}`} label={`${t(label)} (%)`} min={min} max={max} value={slot.xinput_rumble[key]}
              changed={dirty(`xinput_rumble/${k}`)} onChange={(v) => edit((s) => void (s.xinput_rumble[key] = v))} />
          )
        })}
        <UnknownFeatures {...ctx} />
      </div>
    </div>
  )
}

// botões q ligam o giroscópio: mesmos códigos da tabela de funções
export const GYRO_KEYS: Readonly<Record<string, number>> = { LT: 0x4000, RT: 0x8000, LB: 0x400, RB: 0x800, L3: 0x2, R3: 0x4 }
const GYRO_TYPES: [number, string][] = [[0, msg('Desligado')], [1, msg('→ Analógico direito')], [2, msg('→ Analógico esquerdo')]]
const GYRO_MODES: [number, string][] = [[1, msg('Segurar o botão')], [2, msg('Apertar liga/desliga')]]
const hex8 = (n: number) => `0x${n.toString(16).padStart(8, '0')}`

function Radios({ name, options, value, onChange }: { name: string; options: [string | number, string][]; value: string | number; onChange: (v: string | number) => void }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />
          <span translate={typeof v === 'string' ? 'no' : undefined}>{label}</span>
        </label>
      ))}
    </div>
  )
}

function Gyro({ slot, edit, dirty }: Ctx) {
  const g = slot.sixaxis
  const type = g.flag === 'enabled' && (g.mapping_type === 1 || g.mapping_type === 2) ? g.mapping_type : 0
  const key = Object.entries(GYRO_KEYS).find(([, c]) => hex8(c) === g.keys_map)?.[0] ?? 'RT'
  return (
    <div className="cards">
      <p className="note wide">
        {ICONS.alert}
        <span>{t('O giroscópio só age no modo XInput e só enquanto o botão de ativação tá apertado (ou depois de apertar, no modo liga/desliga). Aí mexer o controle move o analógico escolhido.')}</span>
      </p>
      <fieldset className="card" {...mark(dirty('sixaxis/mapping_type') || dirty('sixaxis/flag'))}>
        <legend>{t('Giroscópio (6 eixos)')}</legend>
        <Radios name="gyro-type" options={GYRO_TYPES.map(([v, l]) => [v, t(l)])} value={type}
          // ligar grava também o botão e o modo q a tela mostra (flash apagada tem 0xff ali), igual o app
          onChange={(v) => edit((s) => void Object.assign(s.sixaxis, {
            flag: v ? 'enabled' : 'disabled', mapping_type: v, keys_map: hex8(GYRO_KEYS[key] as number), trigger_mode: g.trigger_mode === 2 ? 2 : 1,
          }))} />
        <p className="hint">{t('Mexer o controle move o analógico escolhido, como mira por movimento.')}</p>
      </fieldset>
      <fieldset className="card" disabled={!type} {...mark(dirty('sixaxis/trigger_mode') || dirty('sixaxis/keys_map'))}>
        <legend>{t('Ativação')}</legend>
        <Radios name="gyro-mode" options={GYRO_MODES.map(([v, l]) => [v, t(l)])} value={g.trigger_mode === 2 ? 2 : 1}
          onChange={(v) => edit((s) => void (s.sixaxis.trigger_mode = v as number))} />
        <p className="hint">{t('Botão de ativação')}</p>
        <Radios name="gyro-key" options={Object.keys(GYRO_KEYS).map((k) => [k, k])} value={key}
          onChange={(v) => edit((s) => void (s.sixaxis.keys_map = hex8(GYRO_KEYS[v as string] as number)))} />
      </fieldset>
      <fieldset className="card wide" disabled={!type}>
        <legend>{t('Ajustes')}</legend>
        <Slider id="gyro-sensitivity" label={t('Sensibilidade')} min={1} max={10} value={Math.min(Math.max(g.sensitivity, 1), 10)}
          changed={dirty('sixaxis/sensitivity')} onChange={(v) => edit((s) => void (s.sixaxis.sensitivity = v))} />
        <Slider id="gyro-dead" label={`${t('Compensação de zona morta')} (%)`} max={100} value={Math.min(g.dead_compensate, 100)}
          changed={dirty('sixaxis/dead_compensate')} onChange={(v) => edit((s) => void (s.sixaxis.dead_compensate = v))} />
      </fieldset>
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

// os três temas têm cores próprias guardadas no perfil; o tema ativo é global e decide qual delas o controle mostra,
// então a tela só mostra os ajustes do tema escolhido
function Leds({ slot, edit, dirty, theme, onTheme }: Ctx & { theme: number | null; onTheme: (t: number) => void }) {
  const title = (n: number) => <h3>{t('Ajustes: {theme}', { theme: themeLabel(n) })}</h3>
  const single = slot.led_single.colors
  return (
    <div className="cards">
      <fieldset className="card wide">
        <legend>{t('Tema de LED (global)')}</legend>
        <div className="segmented">
          {Object.keys(THEMES).map(Number).map((n, i) => (
            <label key={n}>
              {/* o anel de LED do modelo 3D leva o foco pra cá */}
              <input type="radio" name="led-theme" id={i ? undefined : 'led-theme'} checked={theme === n} onChange={() => onTheme(n)} />
              <span>{themeLabel(n)}</span>
            </label>
          ))}
        </div>
        <p className="hint">{t('O tema vale pros três perfis; as cores são deste perfil. Os anéis do desenho mostram o resultado.')}</p>
      </fieldset>
      {(theme === null || theme === 5) && <p className="hint wide">{t('Com os LEDs desligados não tem cor pra escolher.')}</p>}
      {theme === 2 && <div className="card wide">
        {title(2)}
        <ColorField id="led-color" label={t('Cor do efeito')} value={slot.led_dynamic.color} changed={dirty('led_dynamic/color')}
          onChange={(c) => edit((s) => void (s.led_dynamic.color = c))} />
        <ColorField id="led-bg_color" label={t('Fundo do efeito')} value={slot.led_dynamic.bg_color} changed={dirty('led_dynamic/bg_color')}
          onChange={(c) => edit((s) => void (s.led_dynamic.bg_color = c))} />
      </div>}
      {theme === 3 && <div className="card wide">
        {title(3)}
        <ColorField id="hot-color" label={t('Cor da roda')} value={slot.led_hotwheel.color} changed={dirty('led_hotwheel/color')}
          onChange={(c) => edit((s) => void (s.led_hotwheel.color = c))} />
        <ColorField id="hot-bg_color" label={t('Fundo da roda')} value={slot.led_hotwheel.bg_color} changed={dirty('led_hotwheel/bg_color')}
          onChange={(c) => edit((s) => void (s.led_hotwheel.bg_color = c))} />
        <Slider id="hot-speed" label={t('Velocidade da roda')} min={1} max={15} value={slot.led_hotwheel.speed} changed={dirty('led_hotwheel/speed')}
          onChange={(v) => edit((s) => void (s.led_hotwheel.speed = v))} />
      </div>}
      {theme === 4 && <div className="card wide">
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
      </div>}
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
