// Painel de macros: os passos moram na flash do controle, fora do registro, então este painel lê ao abrir e grava
// por conta própria (com confirmação), em vez de entrar na lista de mudanças do resto da tela.
import { useEffect, useState } from 'react'
import { APP_MAX_STEPS, STEP_BUTTONS, TRIGGERS, planMacros } from '../../domain/macros'
import type { Macro, Step } from '../../domain/macros'
import type { ConfigDoc } from '../../domain/types'
import { t, tr } from './i18n'

export interface MacroIo {
  read(): Promise<Macro[]>
  write(entries: Macro[]): Promise<void>
  // outras mudanças na tela: gravar macro regrava o registro, então elas precisam ir antes (ou ser descartadas)
  blocked: boolean
  busy: boolean
  // muda quando o registro muda (depois de gravar ou reler): lê de novo
  version: unknown
}

// na ordem do controle, não na dos bits
const ORDER = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Up', 'Down', 'Left', 'Right', 'L3', 'R3', 'Select', 'Start']
const NAMES = STEP_BUTTONS.map(([, n]) => n).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
const blankStep = (): Step => ({ ms: 100, buttons: [], ls: [127, 127], rs: [127, 127] })
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function Macros({ doc, profile, io }: { doc: ConfigDoc; profile: number; io: MacroIo }) {
  // o q foi lido vale só pro registro e perfil de quando leu; trocou, mostra "lendo" até a leitura nova chegar
  const [loaded, setLoaded] = useState<{ version: unknown; profile: number; saved: Macro[] | null; error: string | null } | null>(null)
  const [draft, setDraft] = useState<(Macro | null)[]>([])
  const [confirming, setConfirming] = useState(false)
  const xinput = doc.gamepad_mode === 3

  useEffect(() => {
    if (!xinput) return
    let live = true
    const version = io.version
    io.read().then((all) => {
      if (!live) return
      const mine = all.filter((m) => m.slot === profile)
      setLoaded({ version, profile, saved: mine, error: null })
      setDraft([0, 1, 2, 3].map((i) => mine.find((m) => m.macro === i) ?? null))
    }, (e: unknown) => live && setLoaded({ version, profile, saved: null, error: (e as Error).message }))
    return () => {
      live = false
    }
    // io.read muda a cada render; o q importa é o registro e o perfil
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, io.version, xinput])

  if (!xinput) return <p className="hint">{t('As macros por enquanto só funcionam no modo XInput: troque o controle pro XInput.')}</p>
  const current = loaded && loaded.version === io.version && loaded.profile === profile ? loaded : null
  if (current?.error) return <p role="alert" className="warn"><span>{tr(current.error)}</span></p>
  const saved = current?.saved
  if (!saved) return <p className="hint">{t('Lendo as macros do controle…')}</p>

  // macro apagada vira entrada sem passos; nova ou mudada entra como está
  const changed = draft.flatMap((m, i): Macro[] => {
    const before = saved.find((x) => x.macro === i) ?? null
    if (same(m, before)) return []
    return [m ?? { ...(before as Macro), steps: [] }]
  })
  let problem: string | null = null
  try {
    planMacros(doc, changed)
  } catch (e) {
    problem = (e as Error).message
  }
  const set = (i: number, fn: (m: Macro) => void) => setDraft((d) => d.map((m, j) => {
    if (j !== i || !m) return m
    const copy = structuredClone(m)
    fn(copy)
    return copy
  }))
  const used = new Set(draft.flatMap((m) => (m ? [m.trigger] : [])))
  const create = (i: number) => setDraft((d) => d.map((m, j) => (j === i
    ? { slot: profile, macro: i, name: '', // P1-P5 são cinco e as macros quatro: sempre sobra um traseiro livre
      trigger: TRIGGERS.find((k) => !used.has(k) && k.startsWith('P')) as string, cycles: 1, interval_ms: 0, steps: [{ ...blankStep(), buttons: ['A'] }] }
    : m)))

  return (
    <div className="macros">
      <p className="hint">{t('Cada perfil tem até 4 macros. Apertar o botão de disparo toca os passos em ordem; cada passo segura os botões marcados pelo tempo dele.')}</p>
      <div className="cards">
        {draft.map((m, i) => (
          <fieldset key={i} className="card macro" {...(same(m, saved.find((x) => x.macro === i) ?? null) ? {} : { 'data-changed': '' })}>
            <legend>{t('Macro {n}', { n: i + 1 })}</legend>
            {!m ? (
              <button type="button" onClick={() => create(i)}>{t('Criar macro')}</button>
            ) : (
              <MacroCard m={m} i={i} set={(fn) => set(i, fn)} onDelete={() => setDraft((d) => d.map((x, j) => (j === i ? null : x)))} />
            )}
          </fieldset>
        ))}
      </div>
      {changed.length > 0 && (
        <div className="macro-actions" data-problem={problem ? '' : undefined}>
          <p aria-live="polite">
            {problem ? tr(problem) : changed.length === 1 ? t('{n} macro mudada', { n: 1 }) : t('{n} macros mudadas', { n: changed.length })}
            {io.blocked && <small>{t('Grave ou descarte as outras mudanças antes: gravar macros regrava a configuração.')}</small>}
          </p>
          {confirming ? (
            <>
              <span>{t('Gravar direto no controle?')}</span>
              <button type="button" onClick={() => setConfirming(false)}>{t('Cancelar')}</button>
              <button type="button" className="primary" disabled={io.busy} onClick={() => {
                setConfirming(false)
                void io.write(changed)
              }}>{t('Gravar macros')}</button>
            </>
          ) : (
            <>
              <button type="button" disabled={io.busy} onClick={() => setDraft([0, 1, 2, 3].map((j) => saved.find((x) => x.macro === j) ?? null))}>{t('Descartar')}</button>
              <button type="button" className="primary" disabled={io.busy || io.blocked || !!problem} onClick={() => setConfirming(true)}>{t('Revisar e gravar')}</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function MacroCard({ m, i, set, onDelete }: { m: Macro; i: number; set: (fn: (m: Macro) => void) => void; onDelete: () => void }) {
  const id = (k: string) => `macro-${i}-${k}`
  const loop = m.cycles === 'loop'
  return (
    <>
      <div className="field">
        <label htmlFor={id('name')}>{t('Nome')}</label>
        <input id={id('name')} className="text" maxLength={16} value={m.name} onChange={(e) => set((x) => void (x.name = e.target.value))} />
      </div>
      <div className="field">
        <label htmlFor={id('trigger')}>{t('Botão de disparo')}</label>
        <select id={id('trigger')} value={m.trigger} translate="no" onChange={(e) => set((x) => void (x.trigger = e.target.value))}>
          {TRIGGERS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>
      <label className="switch">
        <input type="checkbox" role="switch" checked={loop} onChange={(e) => set((x) => void (x.cycles = e.target.checked ? 'loop' : 1))} />
        <span>{t('Repetir até apertar de novo')}</span>
      </label>
      {!loop && (
        <div className="field">
          <label htmlFor={id('cycles')}>{t('Repetições')}</label>
          <input id={id('cycles')} type="number" min={1} value={m.cycles} onChange={(e) => set((x) => void (x.cycles = Number(e.target.value)))} />
        </div>
      )}
      <div className="field">
        <label htmlFor={id('interval')}>{t('Pausa entre repetições (ms)')}</label>
        <input id={id('interval')} type="number" min={0} max={65535} value={m.interval_ms} onChange={(e) => set((x) => void (x.interval_ms = Number(e.target.value)))} />
      </div>
      <ol className="steps">
        {m.steps.map((s, n) => (
          <li key={n}>
            <div className="step-head">
              <span>{t('Passo {n}', { n: n + 1 })}</span>
              <label>
                <input type="number" min={0} max={65535} aria-label={t('Passo {n}: duração (ms)', { n: n + 1 })} value={s.ms}
                  onChange={(e) => set((x) => void ((x.steps[n] as Step).ms = Number(e.target.value)))} /> ms
              </label>
              <button type="button" className="icon-btn" aria-label={t('Tirar o passo {n}', { n: n + 1 })}
                onClick={() => set((x) => void x.steps.splice(n, 1))}>×</button>
            </div>
            <div className="chips" role="group" aria-label={t('Passo {n}: botões', { n: n + 1 })} translate="no">
              {NAMES.map((b) => (
                <label key={b}>
                  <input type="checkbox" checked={s.buttons.includes(b)}
                    onChange={(e) => set((x) => {
                      const st = x.steps[n] as Step
                      st.buttons = e.target.checked ? [...st.buttons, b] : st.buttons.filter((y) => y !== b)
                    })} />
                  <span>{b}</span>
                </label>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="macro-buttons">
        <button type="button" disabled={m.steps.length >= APP_MAX_STEPS} onClick={() => set((x) => void x.steps.push(blankStep()))}>{t('Adicionar passo')}</button>
        <button type="button" onClick={onDelete}>{t('Apagar macro')}</button>
      </div>
    </>
  )
}

