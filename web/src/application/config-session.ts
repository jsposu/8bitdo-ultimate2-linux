// Casos de uso da sessão de config, o fluxo do `u2ctl apply`: liga o dreno, lê primeiro, planeja,
// só grava plano confirmado e validado, manda commit pra flash e relê pra conferir.
import { ConfigRecord } from '../domain/config-record'
import type { ControllerInfo } from '../domain/packet'
import type { ConfigDoc } from '../domain/types'
import { InvariantError, ledTheme } from '../domain/values'
import { decodeSteps, macroHeaders, planMacros } from '../domain/macros'
import type { Macro } from '../domain/macros'
import { ControllerLink, NoAnswerError } from './link'
import type { LinkOpts } from './link'
import type { InputDrain, ReportChannel } from './ports'
import type { LiveInput } from '../domain/live-input'

export class VerifyError extends Error {
  name = 'VerifyError'
}

export interface Snapshot {
  info: ControllerInfo
  record: ConfigRecord
  theme: number | null
}

export interface Plan {
  base: ConfigRecord
  next: ConfigRecord
  changed: string[]
  // null = tema não muda
  theme: number | null
}

declare const confirmedBrand: unique symbol
export type ConfirmedPlan = Plan & { readonly [confirmedBrand]: true }

export class ConfigSession {
  private readonly link: ControllerLink
  // plano só vale uma vez e só se passou pelo confirm()
  private readonly confirmed = new WeakSet<Plan>()

  constructor(private readonly channel: ReportChannel, private readonly drain: InputDrain, opts: Partial<LinkOpts> = {}) {
    this.link = new ControllerLink(channel, opts)
  }

  async connect(): Promise<Snapshot> {
    // dreno antes do primeiro pedido: sem ele o firmware não atende o canal de config
    this.drain.start()
    try {
      await this.channel.open()
      return await this.readConfig()
    } catch (e) {
      await this.disconnect()
      throw e
    }
  }

  async disconnect(): Promise<void> {
    this.drain.stop()
    await this.channel.close()
  }

  onInput(cb: (input: LiveInput) => void): () => void {
    return this.drain.onInput(cb)
  }

  async readConfig(): Promise<Snapshot> {
    const info = await this.link.info()
    if (!info) throw new NoAnswerError('o controle não respondeu ao pedido de info')
    const record = ConfigRecord.fromBytes(await this.link.readConfig())
    return { info, record, theme: await this.link.getTheme() }
  }

  planChanges(base: ConfigRecord, doc: ConfigDoc, theme: number | null, nextTheme: number | null): Plan {
    const { next, changed } = base.withChanges(doc)
    const t = nextTheme === theme ? null : nextTheme
    return { base, next, changed, theme: t === null ? null : ledTheme(t) }
  }

  // chamado só pelo botão de confirmação da tela, depois de listar as mudanças
  confirm(plan: Plan): ConfirmedPlan {
    this.confirmed.add(plan)
    return plan as ConfirmedPlan
  }

  async applyChanges(plan: ConfirmedPlan): Promise<{ record: ConfigRecord; theme: number | null }> {
    if (!this.confirmed.delete(plan)) throw new Error('plano sem confirmação, nada foi gravado')
    let record = plan.base
    if (plan.changed.length) {
      plan.next.assertWritableOver(plan.base)
      await this.link.writeConfig(plan.next.toBytes())
      record = ConfigRecord.fromBytes(await this.link.readConfig())
      if (!record.equals(plan.next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração. O tema não foi mexido.')
    }
    const theme = plan.theme === null ? await this.link.getTheme() : await this.setTheme(plan.theme)
    return { record, theme }
  }

  // as macros q o registro declara, com os passos lidos da flash (só no XInput, igual o u2ctl)
  async readMacros(record: ConfigRecord): Promise<Macro[]> {
    const doc = xinputDoc(record)
    const out: Macro[] = []
    for (const { size, ...h } of macroHeaders(doc)) {
      out.push({ ...h, steps: decodeSteps(await this.link.readMacro(doc.gamepad_mode, h.slot, h.macro, size)) })
    }
    return out
  }

  // Grava as macros listadas como o u2ctl apply-macros: esconde as antigas no registro (flash apagada tocaria
  // todos os botões), grava e confere os passos, depois grava e confere o registro. Devolve o registro novo.
  async writeMacros(base: ConfigRecord, entries: readonly Macro[]): Promise<ConfigRecord> {
    const doc = xinputDoc(base)
    const { doc: next, jobs } = planMacros(doc, entries)
    const hide = structuredClone(doc)
    for (const j of jobs) (hide.slots[j.slot as 0].macros.records[j.macro] as { max_steps: number }).max_steps = 0
    const hidden = base.withChanges(hide)
    if (hidden.changed.length) await this.writeChecked(base, hidden.next)
    for (const j of jobs) {
      await this.link.writeMacro(doc.gamepad_mode, j.slot, j.macro, j.steps)
      const back = await this.link.readMacro(doc.gamepad_mode, j.slot, j.macro, j.steps.length)
      if (!back.every((b, i) => b === j.steps[i])) throw new VerifyError(`Conferência falhou: os passos da macro ${j.macro + 1} do perfil ${j.slot + 1} voltaram diferentes.`)
    }
    const final = base.withChanges(next)
    if (!final.changed.length && !hidden.changed.length) return base
    await this.writeChecked(base, final.next)
    return final.next
  }

  private async writeChecked(base: ConfigRecord, next: ConfigRecord): Promise<void> {
    next.assertWritableOver(base)
    await this.link.writeConfig(next.toBytes())
    if (!ConfigRecord.fromBytes(await this.link.readConfig()).equals(next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração.')
  }

  async setTheme(theme: number): Promise<number | null> {
    await this.link.setTheme(ledTheme(theme))
    return this.link.getTheme()
  }
}

// macros só no XInput: no Bluetooth (Android) a área do perfil 3 macro 1 é onde fica o pareamento (docs/PROTOCOL.md)
function xinputDoc(record: ConfigRecord) {
  const doc = record.toDoc()
  if (doc.gamepad_mode !== 3) throw new InvariantError('As macros por enquanto só funcionam no modo XInput: troque o controle pro XInput.')
  return doc
}
