import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import type { Wiring } from './wiring'
import { ConfigSession } from '../../application/config-session'
import type { InputDrain } from '../../application/ports'
import { DemoTransport, demoRecord } from '../demo'
import { decode, encode } from '../../domain/record'
import { CMD_GET_THEME, CMD_MACRO_READ, CMD_WRITE } from '../../domain/packet'
import { IDLE } from '../../domain/live-input'
import { LED_OFF } from './Pad'
import type { LiveInput } from '../../domain/live-input'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

function setup(over: Partial<Wiring> = {}, t = new DemoTransport()) {
  const wiring: Wiring = {
    supported: true,
    openDemo: () => ({ session: new ConfigSession(t, t, FAST), demo: true }),
    openReal: async () => null,
    onInput: () => () => {},
    ...over,
  }
  const user = userEvent.setup()
  const { unmount } = render(<App wiring={wiring} />)
  return { t, user, unmount }
}

async function demo(t = new DemoTransport()) {
  const ctx = setup({}, t)
  await ctx.user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
  await screen.findByText('Configuração lida do controle.')
  return ctx
}

const status = () => screen.getByRole('status')
const wrote = (t: DemoTransport) => t.log.some(([c]) => c === CMD_WRITE)
const tile = (name: string) => screen.getByRole('button', { name })
const profileMenu = () => screen.getByRole('combobox', { name: 'Perfil editado' })
const bar = () => screen.queryByRole('region', { name: 'Alterações pendentes' })
const changes = () => within(screen.getByRole('dialog')).getAllByRole('listitem').map((li) => (li.textContent as string).replace(/\s+/g, ' ').trim())

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.theme
  localStorage.removeItem('accent')
})

describe('tela inicial', () => {
  it('navegador sem WebHID: aviso, conectar desabilitado apontando pro aviso, demo disponível', () => {
    setup({ supported: false })
    expect(screen.getByRole('alert')).toHaveTextContent(/Chrome ou Edge/)
    const connect = screen.getByRole('button', { name: 'Conectar controle' })
    expect(connect).toBeDisabled()
    expect(connect).toHaveAccessibleDescription(/Chrome ou Edge/)
    expect(screen.getByRole('button', { name: 'Abrir modo demo' })).toBeEnabled()
  })

  it('mostra o desenho do controle e explica a regra udev do Linux', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('8BitDo Ultimate 2 Linux')
    expect(document.querySelector('svg.pad')).not.toBeNull()
    expect(screen.getByText(/ATTRS\{idVendor\}=="2dc8"/)).toBeInTheDocument()
    expect(screen.queryByText('Web')).toBeNull()
  })

  it('copia a regra udev com um clique', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('negado'))
    const { user } = setup()
    // depois do setup: o user-event troca o clipboard pelo dele
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(screen.getByRole('button', { name: 'Copiar' }))
    expect(writeText).toHaveBeenCalledWith('KERNEL=="hidraw*", ATTRS{idVendor}=="2dc8", TAG+="uaccess"')
    await user.click(await screen.findByRole('button', { name: 'Copiado' }))
    expect(await screen.findByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  })

  it('cancelar o seletor do Chrome só avisa', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    expect(await screen.findByText('Nenhum controle escolhido. Clique em Conectar controle de novo e escolha o 8BitDo na lista.')).toBeInTheDocument()
  })

  it('controle mudo: pede pra mexer um analógico ou reconectar', async () => {
    const t = new DemoTransport()
    const dead: InputDrain = { start: () => {}, stop: () => {}, running: false, onInput: () => () => {} }
    const { user } = setup({ openReal: async () => ({ session: new ConfigSession(t, dead, FAST), demo: false }) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    expect(await screen.findByText(/Mexa um analógico/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Conectar controle' })).toBeEnabled()
  })

  it('erro ao abrir aparece como veio (ex. falta da regra udev)', async () => {
    const t = new DemoTransport()
    t.open = () => Promise.reject(new Error('precisa da regra udev'))
    const { user } = setup({ openReal: async () => ({ session: new ConfigSession(t, t, FAST), demo: false }) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    expect(await screen.findByText('precisa da regra udev')).toBeInTheDocument()
  })

  it('controle de verdade conectado não mostra a faixa de demo', async () => {
    const t = new DemoTransport()
    const { user } = setup({ openReal: async () => ({ session: new ConfigSession(t, t, FAST), demo: false }) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    await screen.findByText('Configuração lida do controle.')
    expect(screen.queryByText(/Modo demo/)).toBeNull()
    expect(screen.getByText('Conectado via WebHID')).toBeInTheDocument()
    await user.click(tile('Perfil'))
    expect(screen.getByText(/lendo o joystick/)).toBeInTheDocument()
  })
})

describe('tema claro e escuro', () => {
  it('a cor da barra do navegador (theme-color) acompanha o botão', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    document.head.innerHTML = '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f5f7"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000">'
    const metas = () => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute('content'))
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Mudar tema' }))
    expect(metas()).toEqual(['#000000', '#000000'])
    await user.click(screen.getByRole('button', { name: 'Mudar tema' }))
    expect(metas()).toEqual(['#f5f5f7', '#f5f5f7'])
    document.head.innerHTML = ''
  })

  it('segue o sistema até a pessoa trocar no botão', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' }))
    const { user } = setup()
    const toggle = screen.getByRole('button', { name: 'Mudar tema' })
    expect(document.documentElement.dataset.theme).toBeUndefined()
    await user.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
    await user.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})

describe('modo demo', () => {
  it('deixa claro q é simulado e mostra as infos do controle', async () => {
    const { user } = await demo()
    expect(screen.getByText(/Modo demo/)).toBeInTheDocument()
    expect(screen.getByText('Perfil ativo no controle: Perfil 1')).toBeInTheDocument()
    expect(screen.getByText('Controle simulado')).toBeInTheDocument()
    expect(screen.getByText('firmware 1.10')).toBeInTheDocument()
    await user.click(tile('Perfil'))
    const info = within(screen.getByRole('region', { name: 'Controle' }))
    expect(info.getByText('1.10')).toBeInTheDocument()
    expect(info.getByText('0x6012 (Ultimate 2)')).toBeInTheDocument()
    expect(info.getByText('Windows (XInput)')).toBeInTheDocument()
    expect(info.getByText('Perfil 1')).toBeInTheDocument()
    expect(info.getByText('Dinâmico')).toBeInTheDocument()
  })

  it('firmware beta, perfil padrão e tema desconhecido', async () => {
    const t = new DemoTransport()
    t.beta = 2
    t.theme = 9
    t.reportPid = 0x1234
    t.cfg[18] = 3
    const { user } = await demo(t)
    expect(screen.getByText('Perfil ativo no controle: padrão (sem perfil custom)')).toBeInTheDocument()
    await user.click(tile('Perfil'))
    const info = within(screen.getByRole('region', { name: 'Controle' }))
    expect(info.getByText('1.10 beta 2')).toBeInTheDocument()
    expect(info.getByText('0x1234 (?)')).toBeInTheDocument()
    expect(info.getByText('padrão (sem perfil custom)')).toBeInTheDocument()
    expect(info.getByText('desconhecido')).toBeInTheDocument()
  })

  it('tema q o controle não informa aparece como desconhecido', async () => {
    const t = new DemoTransport()
    t.silent.add(CMD_GET_THEME)
    const { user } = await demo(t)
    await user.click(tile('Perfil'))
    expect(within(screen.getByRole('region', { name: 'Controle' })).getByText('desconhecido')).toBeInTheDocument()
  })
})

describe('categorias e desenho', () => {
  it('abre em Botões e cada bloco troca o painel', async () => {
    const { user } = await demo()
    expect(tile('Botões')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('region', { name: 'Botões' })).toBeInTheDocument()
    for (const name of ['Analógicos', 'Gatilhos', 'LEDs', 'Perfil']) {
      await user.click(tile(name))
      expect(tile(name)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(tile('Botões')).toHaveAttribute('aria-pressed', 'false')
  })

  it('categorias na mesma ordem do app', async () => {
    await demo()
    const names = within(screen.getByRole('navigation', { name: 'Categorias' })).getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['Botões', 'Analógicos', 'Gatilhos', 'Vibração', 'Giroscópio', 'LEDs', 'Macros', 'Perfil'])
  })

  it.each([
    ['A B X Y', 'Botões', 'A'], ['L4 · PL', 'Botões', 'L4 (P3)'], ['R4 · PR', 'Botões', 'R4 (P4)'], ['D-pad', 'Botões', 'Up'],
    ['Analógico esquerdo', 'Analógicos', 'LS zona morta'], ['Analógico direito', 'Analógicos', 'RS zona morta'],
    ['LT · LB', 'Gatilhos', 'LT início'], ['RT · RB', 'Gatilhos', 'RT início'],
  ])('atalho %s do lado do controle leva pro campo certo', async (part, panel, field) => {
    const { user } = await demo()
    await user.click(tile('LEDs'))
    const button = screen.getByRole('button', { name: part })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await user.click(button)
    expect(tile(panel)).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText(field)).toHaveFocus()
  })

  it('atalho num perfil vazio só abre o painel', async () => {
    const { user } = await demo()
    await user.selectOptions(profileMenu(), 'Perfil 2')
    await user.click(screen.getByRole('button', { name: 'LT · LB' }))
    expect(within(screen.getByRole('region', { name: 'Gatilhos' })).getByText(/perfil tá vazio/)).toBeInTheDocument()
  })
})

describe('remapear e gravar', () => {
  it('nada sai pro controle antes da confirmação; depois grava e confere', async () => {
    const { t, user } = await demo()
    await user.selectOptions(screen.getByLabelText('A'), 'B')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    const dialog = screen.getByRole('dialog', { name: 'Confirmar gravação' })
    expect(changes()).toEqual(['Perfil 1 · mapping/A A → B'])
    expect(wrote(t)).toBe(false)
    await user.click(within(dialog).getByRole('button', { name: 'Gravar no controle' }))
    expect(await screen.findByText('Gravado na flash e conferido na releitura.')).toBeInTheDocument()
    expect(decode(t.cfg).slots[0].mapping.A).toBe('B')
    expect(screen.getByLabelText('A')).toHaveValue('B')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(bar()).toBeNull()
  })

  it('cancelar ou Esc fecha a revisão sem gravar', async () => {
    const { t, user } = await demo()
    await user.selectOptions(screen.getByLabelText('B'), 'A')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(wrote(t)).toBe(false)
  })

  it('barra de alterações conta o q tá staged e some quando volta pro lido', async () => {
    const { user } = await demo()
    expect(bar()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Revisar e gravar' })).toBeNull()
    await user.selectOptions(screen.getByLabelText('A'), 'B')
    expect(bar()).toHaveTextContent('1 alteração')
    expect(screen.getByLabelText('A').closest('.bkey')).toHaveAttribute('data-changed')
    expect(screen.getByLabelText('A').closest('.bkey')).toHaveTextContent('→ B')
    expect(screen.getByLabelText('B').closest('.bkey')).not.toHaveAttribute('data-changed')
    await user.selectOptions(screen.getByLabelText('B'), 'A')
    await user.click(tile('LEDs'))
    await user.click(screen.getByLabelText('Desligado'))
    expect(bar()).toHaveTextContent('3 alterações')
    await user.click(tile('Botões'))
    await user.selectOptions(screen.getByLabelText('A'), 'A')
    await user.selectOptions(screen.getByLabelText('B'), 'B')
    await user.click(tile('LEDs'))
    await user.click(screen.getByLabelText('Dinâmico'))
    expect(bar()).toBeNull()
  })

  it('releitura diferente vira erro na tela', async () => {
    const { t, user } = await demo()
    t.corruptCommit = true
    await user.selectOptions(screen.getByLabelText('X'), 'Y')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    await user.click(screen.getByRole('button', { name: 'Gravar no controle' }))
    expect(await screen.findByText(/Conferência falhou/)).toBeInTheDocument()
  })

  it('código desconhecido lido do controle continua como opção', async () => {
    const t = new DemoTransport()
    const doc = decode(t.cfg)
    doc.slots[0].mapping.P1 = '0x00077777'
    t.cfg = encode(doc, t.cfg).record
    await demo(t)
    expect(screen.getByLabelText('PR (P1)')).toHaveValue('0x00077777')
  })
})

describe('perfis', () => {
  it('menu no topo, à esquerda do tema e com o perfil ativo do controle marcado', async () => {
    await demo()
    expect(profileMenu()).toHaveValue('0')
    expect(within(profileMenu()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Perfil 1 (ativo)', 'Perfil 2', 'Perfil 3'])
    // ordem na barra: marca, perfil, tema, idioma (o idioma na ponta direita)
    const bar = [...(document.querySelector('.topbar') as Element).children].map((el) => el.className)
    expect(bar).toEqual(['brand', 'profile-pick', 'icon-btn theme-toggle', 'accents', 'lang-pick'])
    expect(document.querySelector('.logo')).toBeNull()
  })

  it('perfil vazio: cria com os padrões do app e renomeia', async () => {
    const { user } = await demo()
    await user.selectOptions(profileMenu(), 'Perfil 2')
    expect(profileMenu()).toHaveValue('1')
    expect(screen.queryByLabelText('A')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Criar com os padrões do app' }))
    expect(screen.getByLabelText('A')).toBeInTheDocument()
    await user.click(tile('Perfil'))
    const name = screen.getByLabelText('Nome do perfil')
    expect(name).toHaveValue('Perfil 2')
    await user.clear(name)
    await user.type(name, 'Linux')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Perfil 2 · name → Linux')
  })
})

describe('analógicos, gatilhos e LED', () => {
  it('valor fora da faixa trava a gravação e mostra o problema', async () => {
    const { t, user } = await demo()
    await user.click(tile('Analógicos'))
    const dz = screen.getByLabelText('LS zona morta (valor)')
    await user.clear(dz)
    await user.type(dz, '200')
    expect(bar()).toHaveTextContent('0 a 128')
    expect(screen.getByRole('button', { name: 'Revisar e gravar' })).toBeDisabled()
    expect(wrote(t)).toBe(false)
  })

  it('deslizante e caixa de número mexem no mesmo valor', async () => {
    const { user } = await demo()
    await user.click(tile('Analógicos'))
    fireEvent.change(screen.getByLabelText('RS alcance'), { target: { value: '100' } })
    expect(screen.getByLabelText('RS alcance (valor)')).toHaveValue(100)
  })

  it('gatilho e features entram no plano', async () => {
    const { user } = await demo()
    await user.click(tile('Gatilhos'))
    const lt = screen.getByLabelText('LT fim (valor)')
    await user.clear(lt)
    await user.type(lt, '200')
    await user.click(screen.getByRole('switch', { name: 'Trocar gatilhos' }))
    await user.click(screen.getByRole('switch', { name: 'Trocar gatilhos' }))
    await user.click(tile('Analógicos'))
    await user.click(screen.getByRole('switch', { name: 'Inverter LS Y' }))
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Perfil 1 · triggers/left_end 255 → 200')
    expect(changes()).toContain('Perfil 1 · special/features → invert_LS_Y')
  })

  it('features em formato desconhecido não ficam editáveis', async () => {
    const t = new DemoTransport()
    const doc = decode(t.cfg)
    doc.slots[0].special.features = '0xffffffff'
    t.cfg = encode(doc, t.cfg).record
    const { user } = await demo(t)
    await user.click(tile('Analógicos'))
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.getByText(/0xffffffff/)).toBeInTheDocument()
    await user.click(tile('Gatilhos'))
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('roda e personalizado: só os ajustes do tema escolhido aparecem, e tudo entra na revisão', async () => {
    const { user } = await demo()
    await user.click(tile('LEDs'))
    expect(screen.getByRole('heading', { name: 'Ajustes: Dinâmico' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Cor da roda')).toBeNull()
    await user.click(screen.getByLabelText('Roda'))
    expect(screen.getByRole('heading', { name: 'Ajustes: Roda' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Cor do efeito')).toBeNull()
    fireEvent.input(screen.getByLabelText('Cor da roda'), { target: { value: '#00acac' } })
    await user.click(screen.getByRole('button', { name: 'Fundo da roda: #ffffff' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Velocidade da roda (valor)' }), { target: { value: '12' } })
    await user.click(screen.getByLabelText('Personalizado'))
    expect(screen.queryByLabelText('Cor da roda')).toBeNull()
    fireEvent.input(screen.getByLabelText('Analógico direito · LED 3'), { target: { value: '#ff0000' } })
    expect(screen.getByLabelText('Analógico direito · LED 3')).toHaveAttribute('data-changed')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Perfil 1 · led_hotwheel/color #cc6200 → #00acac')
    expect(changes()).toContain('Perfil 1 · led_hotwheel/bg_color #cc0000 → #ffffff')
    expect(changes()).toContain('Perfil 1 · led_hotwheel/speed 7 → 12')
    expect(changes()).toContain('Perfil 1 · led_single/colors/14 #7e3200 → #ff0000')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    // todos de uma vez
    await user.click(screen.getByRole('button', { name: 'Todos os LEDs: #30d158' }))
    expect(screen.getByLabelText('Analógico esquerdo · LED 1')).toHaveValue('#30d158')
    expect(screen.getByLabelText('Analógico direito · LED 3')).toHaveValue('#30d158')
  })

  it('vibração: motores em passos de 20% e vibração nos gatilhos entram na revisão', async () => {
    const { user } = await demo()
    await user.click(tile('Vibração'))
    expect(screen.getByRole('slider', { name: 'Motor esquerdo (×20%)' })).toHaveValue('5')
    fireEvent.change(screen.getByRole('slider', { name: 'Motor esquerdo (×20%)' }), { target: { value: '2' } })
    await user.click(screen.getByRole('switch', { name: 'Ativar' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'RT fim (%) (valor)' }), { target: { value: '80' } })
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Perfil 1 · rumble/left 1 → 0.4')
    expect(changes()).toContain('Perfil 1 · xinput_rumble/right_end 100 → 80')
    expect(changes().some((c) => c.startsWith('Perfil 1 · special/features'))).toBe(true)
  })

  it('motor com a flash apagada (NaN) aparece com força toda', async () => {
    const base = demoRecord()
    const doc = decode(base)
    doc.slots[0].rumble.left = null
    const { user } = await demo(new DemoTransport(encode(doc, base).record))
    await user.click(tile('Vibração'))
    expect(screen.getByRole('slider', { name: 'Motor esquerdo (×20%)' })).toHaveValue('5')
  })

  it('vibração fora da faixa trava a gravação', async () => {
    const { user } = await demo()
    await user.click(tile('Vibração'))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'LT início (%) (valor)' }), { target: { value: '95' } })
    expect(bar()).toHaveTextContent('slots/0/xinput_rumble/left_start: vai de 1 a 91%')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'LT início (%) (valor)' }), { target: { value: '1' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Motor direito (×20%) (valor)' }), { target: { value: '7' } })
    expect(bar()).toHaveTextContent('slots/0/rumble/right: motor vai de 0 a 100%')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Motor direito (×20%) (valor)' }), { target: { value: '5' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'LT fim (%) (valor)' }), { target: { value: '3' } })
    expect(bar()).toHaveTextContent('slots/0/xinput_rumble/left_end: vai de 9 a 100%')
  })

  it('giroscópio: desligado trava os ajustes; ligar no analógico direito com LB e segurar', async () => {
    const { user } = await demo()
    await user.click(tile('Giroscópio'))
    expect(screen.getByLabelText('Desligado')).toBeChecked()
    expect(screen.getByRole('group', { name: 'Ajustes' })).toBeDisabled()
    await user.click(screen.getByLabelText('→ Analógico direito'))
    expect(screen.getByRole('group', { name: 'Ajustes' })).toBeEnabled()
    expect(screen.getByLabelText('RT')).toBeChecked()
    await user.click(screen.getByLabelText('LB'))
    await user.click(screen.getByLabelText('Apertar liga/desliga'))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Sensibilidade (valor)' }), { target: { value: '7' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Compensação de zona morta (%) (valor)' }), { target: { value: '25' } })
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Perfil 1 · sixaxis/flag disabled → enabled')
    // a flash apagada do demo tem 0xff no tipo, no botão e no modo
    expect(changes()).toContain('Perfil 1 · sixaxis/mapping_type 255 → 1')
    expect(changes()).toContain('Perfil 1 · sixaxis/keys_map 0xffffffff → 0x00000400')
    expect(changes()).toContain('Perfil 1 · sixaxis/trigger_mode 255 → 2')
    expect(changes()).toContain('Perfil 1 · sixaxis/sensitivity 10 → 7')
    expect(changes()).toContain('Perfil 1 · sixaxis/dead_compensate 40 → 25')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByLabelText('Desligado'))
    expect(screen.getByLabelText('Desligado')).toBeChecked()
  })

  it('giroscópio: sensibilidade e zona morta fora da faixa travam a gravação', async () => {
    const { user } = await demo()
    await user.click(tile('Giroscópio'))
    await user.click(screen.getByLabelText('→ Analógico esquerdo'))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Sensibilidade (valor)' }), { target: { value: '0' } })
    expect(bar()).toHaveTextContent('slots/0/sixaxis/sensitivity: sensibilidade vai de 1 a 10')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Sensibilidade (valor)' }), { target: { value: '3' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Compensação de zona morta (%) (valor)' }), { target: { value: '140' } })
    expect(bar()).toHaveTextContent('slots/0/sixaxis/dead_compensate: vai de 0 a 100%')
  })

  it('velocidade da roda fora de 1 a 15 trava a gravação', async () => {
    const { user } = await demo()
    await user.click(tile('LEDs'))
    await user.click(screen.getByLabelText('Roda'))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Velocidade da roda (valor)' }), { target: { value: '40' } })
    expect(bar()).toHaveTextContent('slots/0/led_hotwheel/speed: velocidade vai de 1 a 15')
    expect(screen.getByRole('button', { name: 'Revisar e gravar' })).toBeDisabled()
  })

  it('tema e cor dynamic entram na revisão e são aplicados', async () => {
    const { t, user } = await demo()
    await user.click(tile('LEDs'))
    expect(screen.getByLabelText('Dinâmico')).toBeChecked()
    // input type=color não aceita digitação no jsdom, vai pelo evento
    fireEvent.input(screen.getByLabelText('Cor do efeito'), { target: { value: '#00ff00' } })
    await user.click(screen.getByRole('button', { name: 'Fundo do efeito: #0a84ff' }))
    expect(screen.getByLabelText('Fundo do efeito')).toHaveValue('#0a84ff')
    await user.click(screen.getByLabelText('Desligado'))
    expect(screen.queryByLabelText('Cor do efeito')).toBeNull()
    expect(screen.getByText('Com os LEDs desligados não tem cor pra escolher.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    expect(changes()).toContain('Tema de LED Dinâmico → Desligado')
    expect(changes()).toContain('Perfil 1 · led_dynamic/color #260032 → #00ff00')
    expect(changes()).toContain('Perfil 1 · led_dynamic/bg_color #084e50 → #0a84ff')
    await user.click(screen.getByRole('button', { name: 'Gravar no controle' }))
    await screen.findByText('Gravado na flash e conferido na releitura.')
    expect(t.theme).toBe(5)
  })
})

describe('ações da sessão', () => {
  it('descartar volta pro q foi lido', async () => {
    const { user } = await demo()
    await user.selectOptions(screen.getByLabelText('A'), 'Home')
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(screen.getByLabelText('A')).toHaveValue('A')
    expect(bar()).toBeNull()
  })

  it('reler pega o q tá no controle agora', async () => {
    const { t, user } = await demo()
    const doc = decode(t.cfg)
    doc.slots[0].mapping.Y = 'LB'
    t.cfg = encode(doc, t.cfg).record
    await user.click(screen.getByRole('button', { name: 'Reler' }))
    await waitFor(() => expect(screen.getByLabelText('Y')).toHaveValue('LB'))
  })

  it('reler sem resposta mostra o erro e mantém a tela', async () => {
    const { t, user } = await demo()
    t.silent.add(0x0100)
    await user.click(screen.getByRole('button', { name: 'Reler' }))
    expect(await screen.findByText(/Mexa um analógico/)).toBeInTheDocument()
    expect(screen.getByLabelText('A')).toBeInTheDocument()
  })

  it('backup baixa os 1592 bytes lidos', async () => {
    const { t, user } = await demo()
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await user.click(screen.getByRole('button', { name: 'Backup' }))
    expect(click).toHaveBeenCalled()
    expect(new Uint8Array(await (blobs[0] as Blob).arrayBuffer())).toEqual(t.cfg)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
  })

  it('desconectar volta pra tela inicial e desliga o dreno', async () => {
    const { t, user } = await demo()
    await user.click(screen.getByRole('button', { name: 'Desconectar' }))
    expect(screen.getByRole('button', { name: 'Abrir modo demo' })).toBeInTheDocument()
    expect(status()).toHaveTextContent('Desconectado.')
    expect(t.running).toBe(false)
  })
})

describe('botões acendendo ao vivo', () => {
  const part = (name: string) => (document.querySelector(`svg.pad[data-side="front"] [data-part="${name}"]`) ?? document.querySelector(`svg.pad [data-part="${name}"]`)) as Element
  const lit = (name: string) => part(name).classList.contains('lit')
  const HINT = 'Aperte os botões do controle: eles acendem aqui. Clique numa peça pra abrir o ajuste dela.'

  // fonte de input falsa: guarda quem assinou e deixa o teste empurrar estados
  function source() {
    const src: { push: (i: LiveInput) => void; offs: number } = { push: () => {}, offs: 0 }
    const onInput = (cb: (i: LiveInput) => void) => {
      src.push = cb
      cb(IDLE)
      return () => void src.offs++
    }
    return { src, onInput }
  }

  it('tela inicial: o desenho do hero acende com o gamepad q o navegador já expõe', async () => {
    const { src, onInput } = source()
    const { user } = setup({ onInput })
    expect(lit('A')).toBe(false)
    act(() => src.push({ ...IDLE, pressed: ['A'] }))
    await waitFor(() => expect(lit('A')).toBe(true))
    // ao sair da tela inicial para de ler
    await user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
    await screen.findByText('Configuração lida do controle.')
    expect(src.offs).toBe(1)
  })

  it('controle conectado: botões, d-pad, gatilho proporcional e analógico deslocado, com a dica embaixo', async () => {
    const t = new DemoTransport()
    const { src, onInput } = source()
    const drain: InputDrain = { start: () => t.start(), stop: () => t.stop(), get running() { return t.running }, onInput }
    const { user } = setup({ openReal: async () => ({ session: new ConfigSession(t, drain, FAST), demo: false }) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    await screen.findByText('Configuração lida do controle.')
    expect(screen.getByText(HINT)).toBeInTheDocument()
    // vários estados no mesmo quadro: só o último chega na tela
    act(() => {
      src.push({ ...IDLE, pressed: ['B'] })
      src.push({ pressed: ['Up', 'R3', 'Home', 'RB'], lt: 0.5, rt: 0, left: [1, -0.5], right: [0, 0] })
    })
    await waitFor(() => expect(lit('Up')).toBe(true))
    expect(['B', 'A', 'Down', 'RB', 'Home', 'R3'].map(lit)).toEqual([false, false, false, true, true, true])
    expect(lit('LT')).toBe(true)
    expect(lit('RT')).toBe(false)
    expect(part('LT')).toHaveAttribute('data-pull', '0.5')
    expect((part('LT') as HTMLElement).style.transform).toBe('translateY(7px)')
    expect(part('RT')).toHaveAttribute('data-pull', '0')
    // analógico mexido acende e mostra pra onde o dedão foi; o outro fica no centro
    expect(lit('L3')).toBe(true)
    expect((part('L3').querySelector('.thumb') as HTMLElement).style.transform).toBe('translate(22px, -11px)')
    expect((part('R3').querySelector('.thumb') as HTMLElement).style.transform).toBe('translate(0px, 0px)')
    // fora do demo o ponteiro não finge aperto
    fireEvent.pointerDown(part('A'))
    expect(lit('A')).toBe(false)
    act(() => src.push(IDLE))
    await waitFor(() => expect(lit('Up')).toBe(false))
    expect(lit('LT')).toBe(false)
  })

  it('modo demo: apertar uma parte do desenho com o ponteiro acende até soltar', async () => {
    await demo()
    expect(screen.queryByText(HINT)).toBeNull()
    expect(screen.getByText('Clique numa peça do controle pra abrir o ajuste dela.')).toBeInTheDocument()
    fireEvent.pointerDown(part('A'))
    expect(lit('A')).toBe(true)
    fireEvent.pointerUp(part('A'))
    expect(lit('A')).toBe(false)
    fireEvent.pointerDown(part('RT'))
    expect(part('RT')).toHaveAttribute('data-pull', '1')
    fireEvent.pointerLeave(part('RT'))
    expect(lit('RT')).toBe(false)
    fireEvent.pointerDown(part('L3'))
    expect(lit('L3')).toBe(true)
  })

  it('demo: L4/R4, os traseiros e a estrela também acendem com o ponteiro', async () => {
    await demo()
    for (const name of ['PL', 'PR', 'L4', 'R4', 'Star']) {
      fireEvent.pointerDown(part(name))
      expect(lit(name)).toBe(true)
      fireEvent.pointerUp(part(name))
      expect(lit(name)).toBe(false)
    }
    expect(screen.queryByText(/não acendem com o controle de verdade/)).toBeNull()
  })

  it('a ajuda do controle fica num menu: abre no botão, fecha clicando fora ou com Esc', async () => {
    const { user } = await demo()
    const menu = document.querySelector('.help-menu') as HTMLDetailsElement
    const summary = screen.getByText('Como usar')
    expect(menu.open).toBe(false)
    await user.click(summary)
    expect(menu.open).toBe(true)
    // clicar dentro do cartão não fecha
    await user.click(screen.getByText('Alterne entre Todos, Frente, Topo e Trás pra ver os gatilhos se movendo e os botões traseiros PL e PR.'))
    expect(menu.open).toBe(true)
    await user.keyboard('{Shift}')
    expect(menu.open).toBe(true)
    await user.keyboard('{Escape}')
    expect(menu.open).toBe(false)
    await user.click(summary)
    await user.click(screen.getByRole('heading', { level: 1 }))
    expect(menu.open).toBe(false)
  })

  it('clique numa peça do desenho leva pro ajuste dela', async () => {
    const { user } = await demo()
    await user.click(tile('LEDs'))
    await user.click(part('PL'))
    expect(tile('Botões')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('PL (P2)')).toHaveFocus()
    await user.click(part('RT'))
    expect(screen.getByLabelText('RT início')).toHaveFocus()
    await user.click(part('R3'))
    expect(screen.getByLabelText('RS zona morta')).toHaveFocus()
  })

  it('controle de verdade: avisa q L4/R4, PL/PR e ★ não chegam no navegador', async () => {
    const t = new DemoTransport()
    const { user } = setup({ openReal: async () => ({ session: new ConfigSession(t, t, FAST), demo: false }) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    await screen.findByText('Configuração lida do controle.')
    expect(screen.getByText(/não acendem com o controle de verdade/)).toBeInTheDocument()
  })
})

describe('acabamento da interface', () => {
  const noTranslate = (el: Element | null) => el?.closest('[translate="no"]') ?? null

  it('enquanto conecta o status termina em reticências', async () => {
    const { user } = setup({ openReal: () => new Promise(() => {}) })
    await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
    expect(status()).toHaveTextContent(/^Conectando e lendo a configuração…$/)
  })

  it('nome do controle, WebHID e teclas não passam pelo tradutor do navegador', async () => {
    setup()
    expect(noTranslate(screen.getByText('8BitDo Ultimate 2', { selector: '.brand *' }))).not.toBeNull()
    expect(noTranslate(screen.getByText('8BitDo Ultimate 2', { selector: 'h1 *' }))).not.toBeNull()
    expect(noTranslate(screen.getByText(/ATTRS/))).not.toBeNull()
    expect(noTranslate(document.querySelector('svg.pad'))).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
    await screen.findByText('Configuração lida do controle.')
    expect(noTranslate(screen.getByRole('heading', { level: 1 }))).not.toBeNull()
    expect(noTranslate(screen.getByLabelText('A'))).not.toBeNull()
    expect(noTranslate(screen.getByText('A', { selector: 'label' }))).not.toBeNull()
  })

  it('link pra pular direto pro conteúdo', () => {
    setup()
    expect(screen.getByRole('link', { name: 'Pular pro conteúdo' })).toHaveAttribute('href', '#conteudo')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo')
  })

  it('problema de validação é anunciado sem roubar o foco', async () => {
    const { user } = await demo()
    await user.click(tile('Analógicos'))
    const dz = screen.getByLabelText('LS zona morta (valor)')
    await user.clear(dz)
    await user.type(dz, '200')
    expect(within(bar() as HTMLElement).getByText(/0 a 128/)).toHaveAttribute('aria-live', 'polite')
  })

  it('com a revisão aberta o resto da página fica inerte', async () => {
    const { user } = await demo()
    await user.selectOptions(screen.getByLabelText('A'), 'B')
    await user.click(screen.getByRole('button', { name: 'Revisar e gravar' }))
    for (const el of document.querySelectorAll('.topbar, main, .statusbar')) expect(el).toHaveAttribute('inert')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    for (const el of document.querySelectorAll('.topbar, main, .statusbar')) expect(el).not.toHaveAttribute('inert')
  })

  it('sair da página com alteração staged pede confirmação', async () => {
    const { user } = await demo()
    const leave = () => {
      const e = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(leave()).toBe(false)
    await user.selectOptions(screen.getByLabelText('A'), 'B')
    expect(leave()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(leave()).toBe(false)
  })

  it('nome do perfil não chama o gerenciador de senha nem o corretor', async () => {
    const { user } = await demo()
    await user.click(tile('Perfil'))
    const name = screen.getByLabelText('Nome do perfil')
    expect(name).toHaveAttribute('autocomplete', 'off')
    expect(name).toHaveAttribute('spellcheck', 'false')
    expect(name).toHaveAttribute('name', 'profile-name')
  })
})

describe('cor da página', () => {
  const swatch = (name: string) => screen.getByRole('radio', { name })

  it('verde-água por padrão; a escolha vale na hora e fica salva', async () => {
    localStorage.setItem('accent', 'roxo-que-não-existe')
    const { user } = setup()
    expect(document.documentElement.dataset.accent).toBe('teal')
    expect(swatch('Verde-água')).toBeChecked()
    await user.click(swatch('Lima'))
    expect(document.documentElement.dataset.accent).toBe('lime')
    expect(localStorage.getItem('accent')).toBe('lime')
    expect(swatch('Lima')).toBeChecked()
  })

  it('abre com a cor salva', () => {
    localStorage.setItem('accent', 'violet')
    setup()
    expect(document.documentElement.dataset.accent).toBe('violet')
    expect(swatch('Violeta')).toBeChecked()
  })
})

describe('idioma', () => {
  const pick = () => screen.getByRole('combobox', { name: 'Idioma' })

  it('segue o navegador (português nos testes) e troca pro inglês na hora, lembrando a escolha', async () => {
    const { user } = await demo()
    expect(pick()).toHaveValue('pt')
    expect(document.documentElement.lang).toBe('pt-BR')
    await user.selectOptions(pick(), 'en')
    expect(localStorage.getItem('lang')).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    // o status guardado em português aparece traduzido
    expect(status()).toHaveTextContent('Settings read from the controller.')
    expect(tile('Buttons')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    await user.click(tile('LEDs'))
    expect(screen.getByRole('radio', { name: 'Wheel' })).toBeInTheDocument()
  })

  it('espanhol: navegador em es-MX abre em espanhol, inclusive os erros do domain', async () => {
    Object.defineProperty(navigator, 'languages', { value: ['es-MX', 'es'], configurable: true })
    try {
      const { user } = setup()
      expect(screen.getByRole('button', { name: 'Abrir modo demo' })).toBeInTheDocument()
      expect(document.documentElement.lang).toBe('es')
      await user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
      await screen.findByText('Configuración leída del control.')
      await user.click(tile('Sticks'))
      const field = screen.getByRole('spinbutton', { name: 'LS zona muerta (valor)' })
      fireEvent.change(field, { target: { value: '200' } })
      const pending = screen.getByRole('region', { name: 'Cambios pendientes' })
      expect(pending).toHaveTextContent('slots/0/sticks/left_start: el stick va de 0 a 128')
      expect(pending).toHaveTextContent('Corrige el valor para poder guardar.')
    } finally {
      Object.defineProperty(navigator, 'languages', { value: ['pt-BR'], configurable: true })
    }
  })

  it('a escolha salva vale mais q o navegador', () => {
    localStorage.setItem('lang', 'en')
    setup()
    expect(screen.getByRole('button', { name: 'Open demo mode' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
  })
})

describe('anéis de LED e rodapé', () => {
  const frames: FrameRequestCallback[] = []
  const step = (now: number) => act(() => frames.splice(0).forEach((cb) => cb(now)))
  const rings = () => [...document.querySelectorAll<HTMLElement>('.ring-light')]
  const ring = (i: number) => (rings()[i] as HTMLElement).style.getPropertyValue('--ring')
  const colors = (i: number) => ring(i).match(/#[0-9a-f]{6}/g) ?? []

  afterEach(() => void frames.splice(0))

  it('a tela inicial respira em verde-água e a sessão mostra o tema do perfil, quadro a quadro', async () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const { user } = setup()
    expect(rings()).toHaveLength(2)
    step(1000)
    // um aro inteiro: 12 LEDs em degradê cônico, fechando no 1º de novo
    expect(ring(0)).toMatch(/^conic-gradient\(#[0-9a-f]{6} 0deg, .* 360deg\)$/)
    expect(colors(0)).toHaveLength(13)
    expect(colors(0)[12]).toBe(colors(0)[0])
    // menos de um quadro depois não repinta
    const before = ring(1)
    step(1010)
    expect(ring(1)).toBe(before)
    await user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
    await screen.findByText('Configuração lida do controle.')
    await user.click(tile('LEDs'))
    await user.click(screen.getByLabelText('Desligado'))
    step(2000)
    expect(new Set([...colors(0), ...colors(1)])).toEqual(new Set([LED_OFF]))
    await user.click(screen.getByLabelText('Personalizado'))
    step(3000)
    expect(colors(0)[0]).toBe('#7e3200')
    // cor parada: o quadro seguinte não escreve nada no DOM
    const set = vi.spyOn((rings()[0] as HTMLElement).style, 'setProperty')
    step(4000)
    expect(set).not.toHaveBeenCalled()
  })

  it('fora da tela os anéis param de repintar', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const watched: IntersectionObserverCallback[] = []
    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: IntersectionObserverCallback) { watched.push(cb) }
      observe() {}
      disconnect = disconnect
    })
    const { unmount } = setup()
    const say = (isIntersecting: boolean) =>
      act(() => watched.forEach((cb) => cb([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)))
    say(false)
    step(1000)
    expect(ring(0)).toBe('')
    say(true)
    step(1100)
    expect(ring(0)).toMatch(/^conic-gradient/)
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  it('link pra ferramenta oficial de firmware, em outra aba', async () => {
    const { user } = setup()
    const link = screen.getByRole('link', { name: 'web.8bitdo.com' })
    expect(link).toHaveAttribute('href', 'https://web.8bitdo.com/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    await user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
    await screen.findByText('Configuração lida do controle.')
    expect(screen.getByRole('link', { name: 'web.8bitdo.com' })).toBeInTheDocument()
  })
})

describe('macros', () => {
  const card = (n: number) => within(screen.getByRole('group', { name: `Macro ${n}` }))
  const actions = () => document.querySelector('.macro-actions') as HTMLElement

  // demo com uma macro já gravada no perfil 1 (macro 1, P2, dois passos)
  async function withMacro() {
    const t = new DemoTransport()
    const s = new ConfigSession(t, t, FAST)
    const snap = await s.connect()
    await s.writeMacros(snap.record, [{ slot: 0, macro: 0, name: 'Pulo', trigger: 'P2', cycles: 2, interval_ms: 0,
      steps: [{ ms: 30, buttons: ['A'], ls: [127, 127], rs: [127, 127] }, { ms: 60, buttons: ['B'], ls: [127, 127], rs: [127, 127] }] }])
    await s.disconnect()
    return t
  }

  it('cria uma macro, edita os passos e grava depois de confirmar', async () => {
    const { t, user } = await demo()
    await user.click(tile('Macros'))
    await user.click(await card(2).findByRole('button', { name: 'Criar macro' }))
    expect(card(2).getByLabelText('Botão de disparo')).toHaveValue('P1')
    await user.type(card(2).getByLabelText('Nome'), 'Combo')
    await user.selectOptions(card(2).getByLabelText('Botão de disparo'), 'Start')
    fireEvent.change(card(2).getByLabelText('Repetições'), { target: { value: '4' } })
    fireEvent.change(card(2).getByLabelText('Pausa entre repetições (ms)'), { target: { value: '25' } })
    await user.click(card(2).getByRole('button', { name: 'Adicionar passo' }))
    fireEvent.change(card(2).getByLabelText('Passo 2: duração (ms)'), { target: { value: '250' } })
    await user.click(within(card(2).getByRole('group', { name: 'Passo 2: botões' })).getByLabelText('RT'))
    await user.click(within(card(2).getByRole('group', { name: 'Passo 1: botões' })).getByLabelText('A'))
    await user.click(within(card(2).getByRole('group', { name: 'Passo 1: botões' })).getByLabelText('X'))
    expect(screen.getByRole('group', { name: 'Macro 2' })).toHaveAttribute('data-changed')
    expect(actions()).toHaveTextContent('1 macro mudada')
    await user.click(within(actions()).getByRole('button', { name: 'Revisar e gravar' }))
    await user.click(within(actions()).getByRole('button', { name: 'Cancelar' }))
    await user.click(within(actions()).getByRole('button', { name: 'Revisar e gravar' }))
    expect(actions()).toHaveTextContent('Gravar direto no controle?')
    await user.click(within(actions()).getByRole('button', { name: 'Gravar macros' }))
    expect(await screen.findByText('Gravado na flash e conferido na releitura.')).toBeInTheDocument()
    await waitFor(() => expect(card(2).getByLabelText('Nome')).toHaveValue('Combo'))
    expect(actions()).toBeNull()
    const s = new ConfigSession(t, t, FAST)
    const macros = await s.readMacros((await s.connect()).record)
    expect(macros).toEqual([{ slot: 0, macro: 1, name: 'Combo', trigger: 'Start', cycles: 4, interval_ms: 25,
      steps: [{ ms: 100, buttons: ['X'], ls: [127, 127], rs: [127, 127] }, { ms: 250, buttons: ['RT'], ls: [127, 127], rs: [127, 127] }] }])
  })

  it('lê a macro q já tá no controle; repetir até apertar, tirar passo, descartar e apagar', async () => {
    const t = await withMacro()
    const { user } = await demo(t)
    await user.click(tile('Macros'))
    expect(await card(1).findByDisplayValue('Pulo')).toBeInTheDocument()
    await user.click(card(1).getByRole('switch', { name: 'Repetir até apertar de novo' }))
    expect(card(1).queryByLabelText('Repetições')).toBeNull()
    await user.click(card(1).getByRole('button', { name: 'Tirar o passo 2' }))
    expect(card(1).queryByLabelText('Passo 2: duração (ms)')).toBeNull()
    await user.click(within(actions()).getByRole('button', { name: 'Descartar' }))
    expect(card(1).getByLabelText('Passo 2: duração (ms)')).toHaveValue(60)
    await user.click(card(1).getByRole('switch', { name: 'Repetir até apertar de novo' }))
    await user.click(card(1).getByRole('switch', { name: 'Repetir até apertar de novo' }))
    expect(card(1).getByLabelText('Repetições')).toHaveValue(1)
    await user.click(card(1).getByRole('button', { name: 'Apagar macro' }))
    expect(card(1).getByRole('button', { name: 'Criar macro' })).toBeInTheDocument()
    await user.click(within(actions()).getByRole('button', { name: 'Revisar e gravar' }))
    await user.click(within(actions()).getByRole('button', { name: 'Gravar macros' }))
    expect(await screen.findByText('Gravado na flash e conferido na releitura.')).toBeInTheDocument()
    const s = new ConfigSession(t, t, FAST)
    expect(await s.readMacros((await s.connect()).record)).toEqual([])
  })

  it('duas macros no mesmo botão e outras mudanças pendentes travam a gravação', async () => {
    const t = await withMacro()
    const { user } = await demo(t)
    await user.selectOptions(screen.getByLabelText('A'), 'B')
    await user.click(tile('Macros'))
    await user.click(await card(3).findByRole('button', { name: 'Criar macro' }))
    expect(card(3).getByLabelText('Botão de disparo')).toHaveValue('P1')
    await user.selectOptions(card(3).getByLabelText('Botão de disparo'), 'P2')
    expect(actions()).toHaveTextContent('Perfil 1: duas macros no mesmo botão')
    expect(actions()).toHaveTextContent('Grave ou descarte as outras mudanças antes')
    expect(within(actions()).getByRole('button', { name: 'Revisar e gravar' })).toBeDisabled()
    await user.click(card(4).getByRole('button', { name: 'Criar macro' }))
    expect(card(4).getByLabelText('Botão de disparo')).toHaveValue('P1')
    await user.selectOptions(card(3).getByLabelText('Botão de disparo'), 'P4')
    expect(actions()).toHaveTextContent('2 macros mudadas')
  })

  it('erro ao ler as macros aparece no painel', async () => {
    const t = await withMacro()
    t.silent.add(CMD_MACRO_READ)
    const { user } = await demo(t)
    await user.click(tile('Macros'))
    expect(screen.getByText('Lendo as macros do controle…')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('leitura falhou no offset 0')
  })

  it('trocar de perfil no meio da leitura descarta o q chegou atrasado', async () => {
    const t = await withMacro()
    const { user } = await demo(t)
    t.drop = 3                       // a leitura demora uns timeouts: dá tempo de trocar de perfil
    await user.click(tile('Macros'))
    await user.selectOptions(profileMenu(), '1')
    await new Promise((r) => setTimeout(r, 120))
    expect(await screen.findByText('Esse perfil tá vazio no controle.')).toBeInTheDocument()
    await user.selectOptions(profileMenu(), '0')
    expect(await card(1).findByDisplayValue('Pulo')).toBeInTheDocument()
  })

  it('fora do XInput só explica', async () => {
    const base = demoRecord()
    const doc = decode(base)
    doc.gamepad_mode = 0
    const { user } = await demo(new DemoTransport(encode(doc, base).record))
    await user.click(tile('Macros'))
    expect(screen.getByText('As macros por enquanto só funcionam no modo XInput: troque o controle pro XInput.')).toBeInTheDocument()
  })
})
