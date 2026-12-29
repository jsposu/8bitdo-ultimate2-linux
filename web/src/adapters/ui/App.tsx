// Driving adapter: a tela só chama os casos de uso da ConfigSession e guarda edição no reducer.
import { useEffect, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { NoAnswerError } from '../../application/link'
import type { ConfigSession, Plan, Snapshot } from '../../application/config-session'
import { ledFrame } from '../../domain/led-frame'
import type { ConfigDoc } from '../../domain/types'
import type { ProfileIndex } from '../../domain/values'
import { Categories, Editor, PARTS, activeProfile, firmware, profileName } from './Editor'
import type { Part } from './Editor'
import { LivePad } from './Pad'
import { TARGET } from './pad-geometry'
import type { PanelKey, Part as PadPickPart } from './pad-geometry'
import { HTML_LANG, LANGS, LANG_KEY, msg, pickLang, setLang, t, tr } from './i18n'
import type { Lang } from './i18n'
import { ICONS } from './icons'
import type { MacroIo } from './Macros'
import { Review } from './Review'
import { initial, reducer } from './state'
import type { Wiring } from './wiring'
import './styles.css'

// ferramenta oficial da 8BitDo no navegador, pra atualizar o firmware (este site não mexe nisso)
const FIRMWARE_URL = 'https://web.8bitdo.com/'
const UDEV = 'KERNEL=="hidraw*", ATTRS{idVendor}=="2dc8", TAG+="uaccess"'
const PROFILES: ProfileIndex[] = [0, 1, 2]

// guarda em português; tr() traduz na hora de mostrar, então trocar de idioma traduz o status também
function message(e: unknown): string {
  if (e instanceof NoAnswerError) {
    return msg('O controle não respondeu. Mexa um analógico ou aperte um botão e tente de novo; se continuar, desconecte e reconecte o controle.')
  }
  return (e as Error).message
}

// idioma salvo, senão o do navegador; aplica no módulo e no <html> antes do primeiro render
function startLang(): Lang {
  const lang = pickLang(localStorage.getItem(LANG_KEY), navigator.languages)
  applyLang(lang)
  return lang
}

function applyLang(lang: Lang) {
  setLang(lang)
  document.documentElement.lang = HTML_LANG[lang]
}

// cor de destaque da página (os botões, as abas, os realces): verde-água é o padrão; a escolha fica salva no navegador
export const ACCENTS: [string, string, string][] = [
  ['teal', msg('Verde-água'), '#00acac'], ['amber', msg('Âmbar'), '#f5a524'], ['violet', msg('Violeta'), '#a78bfa'],
  ['coral', msg('Coral'), '#ff7a6e'], ['lime', msg('Lima'), '#a3e635'],
]
export const ACCENT_KEY = 'accent'

function startAccent(): string {
  const saved = localStorage.getItem(ACCENT_KEY)
  const accent = ACCENTS.some(([k]) => k === saved) ? (saved as string) : 'teal'
  document.documentElement.dataset.accent = accent
  return accent
}

function Accents({ value, onPick }: { value: string; onPick: (a: string) => void }) {
  return (
    <div className="accents" role="radiogroup" aria-label={t('Cor da página')}>
      {ACCENTS.map(([k, name, color]) => (
        <label key={k} title={t(name)} style={{ background: color }}>
          <input type="radio" name="accent" aria-label={t(name)} checked={value === k} onChange={() => onPick(k)} />
        </label>
      ))}
    </div>
  )
}

const UDEV_FILE = '/etc/udev/rules.d/70-8bitdo-u2.rules'

// mesmo --bg do styles.css, pra barra do navegador no celular acompanhar a página
const THEME_COLOR = { light: '#f5f5f7', dark: '#000000' }

// sem escolha a página segue o prefers-color-scheme; o botão fixa o oposto do q tá na tela
function flipTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  const next = dark ? 'light' : 'dark'
  root.dataset.theme = next
  // tema fixo: as duas metas (uma por media) passam a ter a mesma cor
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_COLOR[next]))
}

// ajuda do controle num menu: abre no botão, fecha clicando fora ou com Esc
function HelpMenu({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const outside = (e: PointerEvent) => {
      if (!(box.current as HTMLDetailsElement).contains(e.target as Node)) close()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <details ref={box} className="help-menu" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{ICONS.help}<span>{t('Como usar')}</span></summary>
      <div className="help-body">{children}</div>
    </details>
  )
}

function Landing({ wiring, busy, onConnect }: { wiring: Wiring; busy: boolean; onConnect: (demo: boolean) => void }) {
  const { supported } = wiring
  const [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard.writeText(UDEV).then(() => setCopied(true), () => setCopied(false))
  return (
    <section className="hero">
      <div className="hero-art"><LivePad source={wiring} sway /></div>
      <div className="hero-copy">
        <h1 translate="no"><span>8BitDo Ultimate 2</span> <span className="accent-word">Linux</span></h1>
        {!supported && (
          <p role="alert" id="no-webhid" className="warn">
            {ICONS.alert}
            <span>{t('Seu navegador não tem WebHID. Use Chrome ou Edge no desktop pra falar com o controle, ou abra o modo demo.')}</span>
          </p>
        )}
        <div className="cta">
          <button type="button" className="primary big" disabled={busy || !supported} aria-describedby={supported ? undefined : 'no-webhid'}
            onClick={() => onConnect(false)}>
            {ICONS.link}{t('Conectar controle')}
          </button>
          <button type="button" className="big" disabled={busy} onClick={() => onConnect(true)}>{ICONS.flask}{t('Abrir modo demo')}</button>
        </div>
        <details className="udev" open>
          <summary>{t('Linux: o Chrome precisa da regra udev')}</summary>
          <p>{t('Salve em')} <code translate="no">{UDEV_FILE}</code>{t(', rode')} <code translate="no">sudo udevadm control --reload</code> {t('e reconecte o controle.')}</p>
          <div className="copy-row">
            <pre translate="no"><code>{UDEV}</code></pre>
            <button type="button" onClick={copy}>{copied ? t('Copiado') : t('Copiar')}</button>
          </div>
        </details>
      </div>
    </section>
  )
}

export function App({ wiring }: { wiring: Wiring }) {
  const [s, dispatch] = useReducer(reducer, initial)
  const [session, setSession] = useState<ConfigSession | null>(null)
  const [panel, setPanel] = useState<PanelKey>('buttons')
  const [jump, setJump] = useState<{ field: string } | null>(null)
  const [lang, setLangState] = useState<Lang>(startLang)
  const [accent, setAccent] = useState(startAccent)
  const pickAccent = (a: string) => {
    localStorage.setItem(ACCENT_KEY, a)
    document.documentElement.dataset.accent = a
    setAccent(a)
  }
  const pickLanguage = (l: Lang) => {
    localStorage.setItem(LANG_KEY, l)
    applyLang(l)
    setLangState(l)
  }
  const busy = s.phase === 'busy'
  const snap = s.snap

  // foco depois do painel montar; perfil vazio não tem o campo
  useEffect(() => {
    if (jump) document.getElementById(jump.field)?.focus()
  }, [jump])

  async function run(text: string, job: () => Promise<void>) {
    dispatch({ type: 'busy', text })
    try {
      await job()
    } catch (e) {
      dispatch({ type: 'failed', text: message(e) })
    }
  }

  const connect = (demo: boolean) => run(msg('Conectando e lendo a configuração…'), async () => {
    const opened = demo ? wiring.openDemo() : await wiring.openReal()
    if (!opened) return dispatch({ type: 'failed', text: msg('Nenhum controle escolhido. Clique em Conectar controle de novo e escolha o 8BitDo na lista.') })
    const read = await opened.session.connect()
    setSession(opened.session)
    dispatch({ type: 'loaded', snap: read, demo: opened.demo, text: msg('Configuração lida do controle.') })
  })

  const reread = () => run(msg('Relendo do controle…'), async () => {
    const read = await (session as ConfigSession).readConfig()
    dispatch({ type: 'loaded', snap: read, demo: s.demo, text: msg('Configuração relida, edições locais descartadas.') })
  })

  // o plano é puro (só compara registro), dá pra montar a cada render e contar o q tá staged
  function draft(): { plan: Plan; count: number } | { problem: string } | null {
    if (!snap || !session) return null
    try {
      const plan = session.planChanges(snap.record, s.doc as ConfigDoc, snap.theme, s.theme)
      return { plan, count: plan.changed.length + (plan.theme === null ? 0 : 1) }
    } catch (e) {
      return { problem: message(e) }
    }
  }
  const pending = draft()
  const changed = new Set(pending && 'plan' in pending ? pending.plan.changed : [])

  const confirm = () => run(msg('Gravando, salvando na flash e relendo pra conferir…'), async () => {
    const sess = session as ConfigSession
    const out = await sess.applyChanges(sess.confirm(s.plan as Plan))
    dispatch({ type: 'written', ...out })
  })

  // macros gravam por conta própria (a flash delas fica fora do registro) e devolvem o registro novo
  const macroIo: MacroIo = {
    read: () => (session as ConfigSession).readMacros((snap as Snapshot).record),
    write: (entries) => run(msg('Gravando as macros, salvando na flash e conferindo…'), async () => {
      const record = await (session as ConfigSession).writeMacros((snap as Snapshot).record, entries)
      dispatch({ type: 'written', record, theme: (snap as Snapshot).theme })
    }),
    blocked: false,
    busy,
    version: snap?.record,
  }

  const disconnect = () => run(msg('Desconectando…'), async () => {
    await (session as ConfigSession).disconnect()
    setSession(null)
    dispatch({ type: 'disconnected' })
  })

  function backup() {
    const url = URL.createObjectURL(new Blob([(snap as Snapshot).record.toBytes().buffer as ArrayBuffer]))
    const a = document.createElement('a')
    a.href = url
    // mesmo formato do `u2ctl backup`, dá pra restaurar com `u2ctl restore`
    a.download = 'ultimate2-backup.bin'
    a.click()
    URL.revokeObjectURL(url)
  }

  function onJump(c: Pick<Part, 'panel' | 'field'>) {
    setPanel(c.panel)
    setJump({ field: c.field })
  }
  const parts = (side: 'left' | 'right') => (
    <nav className={`parts ${side}`} aria-label={side === 'left' ? t('Lado esquerdo do controle') : t('Lado direito do controle')}>
      {PARTS[side].map((c) => (
        <button key={c.field} type="button" className="part" aria-pressed={c.panel === panel} onClick={() => onJump(c)} translate={c.raw ? 'no' : undefined}>
          {c.raw ? c.label : t(c.label)}
        </button>
      ))}
    </nav>
  )

  const doc = s.doc as ConfigDoc
  const show = pending && ('problem' in pending || pending.count > 0)
  const unsaved = !!show
  // o diálogo de revisão não tem focus trap próprio: o resto da página sai do Tab e do leitor de tela
  const review = s.phase === 'review'

  // staged só existe na tela, recarregar ou fechar a aba perde tudo
  useEffect(() => {
    if (!unsaved) return
    const stop = (e: Event) => e.preventDefault()
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [unsaved])

  return (
    <div className="app">
      <a className="skip" href="#conteudo" inert={review}>{t('Pular pro conteúdo')}</a>
      <header className="topbar" inert={review}>
        <div className="brand">
          <span translate="no">8BitDo Ultimate 2</span>
        </div>
        {/* perfil editado num menu à esquerda, com o tema do lado; o idioma fica na ponta direita */}
        {snap && (
          <select className="profile-pick" aria-label={t('Perfil editado')} value={s.profile}
            onChange={(e) => dispatch({ type: 'profile', index: Number(e.target.value) as ProfileIndex })}>
            {PROFILES.map((i) => (
              <option key={i} value={i}>{i === doc.cur_slot ? `${profileName(i)} ${t('(ativo)')}` : profileName(i)}</option>
            ))}
          </select>
        )}
        <button type="button" className="icon-btn theme-toggle" aria-label={t('Mudar tema')} title={t('Mudar tema claro/escuro')} onClick={flipTheme}>
          {ICONS.theme}
        </button>
        <Accents value={accent} onPick={pickAccent} />
        <select className="lang-pick" aria-label={t('Idioma')} value={lang} onChange={(e) => pickLanguage(e.target.value as Lang)}>
          {LANGS.map(([l, name]) => <option key={l} value={l} lang={HTML_LANG[l]}>{name}</option>)}
        </select>
      </header>

      {s.demo && (
        <p className="demo" inert={review}>{ICONS.flask}<span><strong>{t('Modo demo:')}</strong> {t('controle simulado, nada vai pro hardware.')}</span></p>
      )}

      <main id="conteudo" inert={review}>
        {!snap ? (
          <Landing wiring={wiring} busy={busy} onConnect={connect} />
        ) : (
          <>
            <section className="device" aria-labelledby="device-title">
              <h1 id="device-title" translate="no">8BitDo Ultimate 2 Linux</h1>
              <p className="sub">{t('Perfil ativo no controle: {name}', { name: activeProfile(snap.record.toDoc()) })}</p>
              <div className="pad-map">
                {parts('left')}
                <div className="pad-center">
                  <HelpMenu>
                    <p>{s.demo ? t('Clique numa peça do controle pra abrir o ajuste dela.') : t('Aperte os botões do controle: eles acendem aqui. Clique numa peça pra abrir o ajuste dela.')}</p>
                    <p>{t('Alterne entre Todos, Frente, Topo e Trás pra ver os gatilhos se movendo e os botões traseiros PL e PR.')}</p>
                    <p>{t('Os anéis mostram o tema e as cores de LED deste perfil.')}</p>
                    {!s.demo && <p className="help-warn">{t('L4, R4, PL, PR e ★ não acendem com o controle de verdade: no modo XInput ele não avisa o navegador quando você aperta eles.')}</p>}
                  </HelpMenu>
                  <LivePad source={session as ConfigSession} demo={s.demo} onPick={(p: PadPickPart) => onJump(TARGET[p])}
                    leds={(time) => ledFrame(s.theme, doc.slots[s.profile], time)} />
                </div>
                {parts('right')}
              </div>
              <Categories panel={panel} onPanel={setPanel} />
              <p className="link-pill">
                {s.demo ? ICONS.flask : ICONS.link}
                <span>{s.demo ? t('Controle simulado') : t('Conectado via WebHID')}</span>
              </p>
            </section>
            <Editor state={s} dispatch={dispatch} panel={panel} changed={changed} macroIo={{ ...macroIo, blocked: unsaved }} />
          </>
        )}
        <p className="site-links">
          {t('Pra atualizar o firmware use a ferramenta oficial da 8BitDo:')}{' '}
          <a href={FIRMWARE_URL} target="_blank" rel="noreferrer" translate="no">web.8bitdo.com</a>
        </p>
      </main>

      <footer className="statusbar" inert={review}>
        {show && (
          <section className="actionbar" aria-label={t('Alterações pendentes')} data-problem={'problem' in pending || undefined}>
            <p aria-live="polite">
              {'problem' in pending ? tr(pending.problem) : pending.count === 1 ? t('{n} alteração', { n: 1 }) : t('{n} alterações', { n: pending.count })}
              <small>{'problem' in pending ? t('Corrija o valor pra poder gravar.') : t('Só na tela até você confirmar.')}</small>
            </p>
            <div className="actionbar-buttons">
              <button type="button" disabled={busy} onClick={() => dispatch({ type: 'discard' })}>{t('Descartar')}</button>
              <button type="button" className="primary" disabled={busy || 'problem' in pending}
                onClick={() => dispatch({ type: 'review', plan: (pending as { plan: Plan }).plan })}>
                {t('Revisar e gravar')}
              </button>
            </div>
          </section>
        )}
        <div className="statusrow">
          <p role="status" aria-live="polite" className={`status ${s.status?.tone ?? ''} ${busy ? 'busy' : ''}`}>{s.status && tr(s.status.text)}</p>
          {snap && (
            <div className="session">
              <button type="button" disabled={busy} onClick={backup} title={t('Baixa o registro de 1592 bytes (.bin)')}>{ICONS.download}{t('Backup')}</button>
              <button type="button" disabled={busy} onClick={reread} title={t('Relê do controle e descarta as edições')}>{ICONS.reload}{t('Reler')}</button>
              <button type="button" disabled={busy} onClick={disconnect}>{ICONS.power}{t('Desconectar')}</button>
            </div>
          )}
          {snap && <span className="fw">{`firmware ${firmware(snap)}`}</span>}
        </div>
      </footer>

      {s.phase === 'review' && (
        <Review plan={s.plan as Plan} doc={doc} theme={(snap as Snapshot).theme} onConfirm={confirm} onCancel={() => dispatch({ type: 'cancel' })} />
      )}
    </div>
  )
}
