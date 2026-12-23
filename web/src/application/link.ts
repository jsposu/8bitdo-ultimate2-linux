// Porta do ultimate2/device.py em cima de um ReportChannel: info, tema de LED, leitura e escrita do
// registro em pedaços de 45 bytes com retry e commit na flash.
import {
  CFG_SIZE, CHUNK, CMD_COMMIT, CMD_GET_THEME, CMD_INFO, CMD_MACRO_ERASE, CMD_MACRO_READ, CMD_MACRO_WRITE, CMD_READ, CMD_REPORT, CMD_SET_THEME, CMD_WRITE,
  COMMIT_KEY, MACRO_CHUNK, buildRequest, parseInfo, parseReply,
} from '../domain/packet'
import { MACRO_AREA } from '../domain/macros'
import type { ControllerInfo, Reply, RequestOpts } from '../domain/packet'
import type { ReportChannel } from './ports'

// quantas vezes o app tenta cada pedaço
export const RETRIES = 30

// controle mudo: no Linux é quase sempre o joystick sem ninguém drenando (ver drain.ts)
export class NoAnswerError extends Error {
  name = 'NoAnswerError'
}

export interface LinkOpts {
  timeoutMs: number
  commitTimeoutMs: number
  // pausa antes do commit, o time.sleep(0.1) do Python
  settleMs: number
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class ControllerLink {
  readonly opts: LinkOpts
  private readonly t: ReportChannel

  constructor(t: ReportChannel, opts: Partial<LinkOpts> = {}) {
    this.t = t
    this.opts = { timeoutMs: 500, commitTimeoutMs: 3000, settleMs: 100, ...opts }
  }

  // manda o pedido e espera o report q responde o mesmo cmd; o resto é ignorado, igual o recv()
  private exchange(cmd: number, req: RequestOpts, timeout = this.opts.timeoutMs, raw = buildRequest(cmd, req)): Promise<Uint8Array | null> {
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer)
        off()
      }
      const off = this.t.onReport((r) => {
        if (parseReply(r, cmd)) {
          finish()
          resolve(r)
        }
      })
      const timer = setTimeout(() => {
        finish()
        resolve(null)
      }, timeout)
      this.t.send(raw).catch((e: unknown) => {
        finish()
        reject(e)
      })
    })
  }

  private async call(cmd: number, req: RequestOpts = {}, timeout?: number): Promise<Reply | null> {
    const r = await this.exchange(cmd, req, timeout)
    return r && parseReply(r, cmd)
  }

  async info(): Promise<ControllerInfo | null> {
    const r = await this.exchange(CMD_INFO, { withCrc: false })
    return r && parseInfo(r)
  }

  // liga/desliga os input reports em volta da escrita, como o app
  async report(on: boolean): Promise<void> {
    await this.call(CMD_REPORT, { sub: on ? 1 : 0, withCrc: false })
  }

  async getTheme(): Promise<number | null> {
    const r = await this.call(CMD_GET_THEME)
    return r?.length ? (r.data[0] as number) : null
  }

  async setTheme(theme: number): Promise<void> {
    if (!(await this.call(CMD_SET_THEME, { sub: theme }))) throw new NoAnswerError('o controle não confirmou o tema de LED')
  }

  // `size` bytes a partir de `base`, em pedaços de até `chunk`, com retry por pedaço
  private async read(cmd: number, size: number, sub = 0, base = 0, chunk = CHUNK): Promise<Uint8Array> {
    const buf = new Uint8Array(size)
    let got = 0
    let tries = 0
    while (got < size) {
      const r = await this.call(cmd, { sub, total: size, offset: base + got, length: Math.min(chunk, size - got) })
      if (!r?.length) {
        if (++tries >= RETRIES) throw new NoAnswerError(`leitura falhou no offset ${base + got}`)
        continue
      }
      tries = 0
      buf.set(r.data.subarray(0, size - got), got)
      got += r.data.length
    }
    return buf
  }

  // grava `data` a partir de `base` e manda o commit; os input reports desligam em volta, como o app
  private async write(data: Uint8Array, total: number, cmd = CMD_WRITE, sub = 0, base = 0, chunk = CHUNK, before?: () => Promise<void>): Promise<void> {
    await this.report(false)
    try {
      await before?.()
      let off = 0
      let tries = 0
      while (off < data.length) {
        const r = await this.call(cmd, { sub, data: data.subarray(off, off + chunk), total, offset: base + off })
        if (!r?.length) {
          if (++tries >= RETRIES) throw new NoAnswerError(`escrita falhou no offset ${base + off}`)
          continue
        }
        tries = 0
        off += r.length
      }
      await sleep(this.opts.settleMs)
      const ok = await this.call(CMD_COMMIT, { sub: COMMIT_KEY, withCrc: false }, this.opts.commitTimeoutMs)
      if (!ok) throw new NoAnswerError('o controle não confirmou a gravação')
    } finally {
      // o Python só religa no caminho do commit; aqui religa sempre pra não largar o controle sem report
      await this.report(true)
    }
  }

  readConfig(): Promise<Uint8Array> {
    return this.read(CMD_READ, CFG_SIZE)
  }

  // Escreve o registro inteiro e manda o commit pra flash.
  async writeConfig(data: Uint8Array): Promise<void> {
    if (data.length !== CFG_SIZE) throw new Error(`registro tem q ter ${CFG_SIZE} bytes, veio ${data.length}`)
    await this.write(data, CFG_SIZE)
  }

  // os primeiros `size` bytes dos passos da macro `index` (0-3) do perfil, no gamepad_mode `mode`
  readMacro(mode: number, slot: number, index: number, size: number): Promise<Uint8Array> {
    return this.read(CMD_MACRO_READ, size, (mode << 8) | slot, index * MACRO_AREA, MACRO_CHUNK)
  }

  // como o writeMacro do app: apaga os 4 KB, grava em pedaços de 32 (o último completado com 0xFF, flash apagada) e salva
  async writeMacro(mode: number, slot: number, index: number, steps: Uint8Array): Promise<void> {
    if (steps.length > MACRO_AREA) throw new Error(`passos demais: ${steps.length} bytes, cabem ${MACRO_AREA}`)
    const sub = (mode << 8) | slot
    const base = index * MACRO_AREA
    const data = new Uint8Array(Math.ceil(steps.length / MACRO_CHUNK) * MACRO_CHUNK).fill(0xff)
    data.set(steps)
    // o tamanho vai onde ficam len e CRC (um u32)
    const erase = new Uint8Array(64)
    const v = new DataView(erase.buffer)
    erase.set([0x81, 0x04])
    v.setUint16(2, CMD_MACRO_ERASE, true)
    v.setUint16(4, sub, true)
    v.setUint32(6, MACRO_AREA, true)
    v.setUint32(14, base, true)
    await this.write(data, base + data.length, CMD_MACRO_WRITE, sub, base, MACRO_CHUNK, async () => {
      if (!(await this.exchange(CMD_MACRO_ERASE, {}, this.opts.commitTimeoutMs, erase))) throw new NoAnswerError('o controle não confirmou o apagamento da macro')
    })
  }
}
