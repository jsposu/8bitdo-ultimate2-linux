// Porta do ultimate2/macros.py: os passos das macros do Ultimate 2 ficam na flash do controle, fora do registro
// (4 KB por macro). O registro só guarda de cada macro o nome, o botão q dispara, as repetições e quantos passos.
import { KEYCODES } from './record'
import type { ConfigDoc, MacroRecord } from './types'
import { InvariantError } from './values'

export const MACRO_AREA = 4096
export const STEP_SIZE = 10
// o q cabe na flash de uma macro (lendo o q outro app tenha gravado) e o máximo q o app grava
export const MAX_STEPS = Math.floor(MACRO_AREA / STEP_SIZE)
export const APP_MAX_STEPS = 200
// repete até apertar o botão de novo
export const LOOP = 0xffffffff
// um bit por botão no u16 do passo (LT/RT entram apertados até o fim, como o app grava)
export const STEP_BUTTONS: readonly [number, string][] = Object.entries(KEYCODES).map(([k, v]) => [Number(k), v] as [number, string])
  .filter(([bit]) => bit > 0 && bit <= 0x8000)
// botões q podem disparar macro (o MacroStep.hasTypeKeys do app); o app nem lê macro em outro botão
export const TRIGGERS = ['A', 'B', 'X', 'Y', 'Up', 'Down', 'Left', 'Right', 'LB', 'RB', 'LT', 'RT', 'L3', 'R3', 'Select', 'Start',
  'Menu', 'P1', 'P2', 'P3', 'P4', 'P5'] as const
const CODES: Readonly<Record<string, number>> = Object.fromEntries(Object.entries(KEYCODES).map(([k, v]) => [v, Number(k)]))

export type Stick = [x: number, y: number]
export interface Step {
  ms: number
  buttons: string[]
  // 0 a 255, 127 é o centro
  ls: Stick
  rs: Stick
  trigger_value?: number
}

export interface Macro {
  slot: number
  macro: number
  name: string
  trigger: string
  cycles: number | 'loop'
  interval_ms: number
  steps: Step[]
}

export function decodeSteps(data: Uint8Array): Step[] {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const steps: Step[] = []
  for (let o = 0; o + STEP_SIZE <= data.length; o += STEP_SIZE) {
    const keys = v.getUint16(o + 2, true)
    const trig = v.getUint16(o + 4, true)
    const ls = v.getUint16(o + 6, true)
    const rs = v.getUint16(o + 8, true)
    const s: Step = { ms: v.getUint16(o, true), buttons: STEP_BUTTONS.filter(([bit]) => keys & bit).map(([, n]) => n), ls: [ls & 0xff, ls >> 8], rs: [rs & 0xff, rs >> 8] }
    if (trig) s.trigger_value = trig
    steps.push(s)
  }
  return steps
}

const isInt = (x: unknown, max: number): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max
const BUTTON_CODES = new Set(STEP_BUTTONS.map(([bit]) => bit))

export function encodeSteps(steps: readonly Step[]): Uint8Array {
  const out = new Uint8Array(steps.length * STEP_SIZE)
  const v = new DataView(out.buffer)
  steps.forEach((s, n) => {
    if (!isInt(s.ms, 0xffff)) throw new InvariantError(`passo ${n + 1}: duração vai de 0 a 65535 ms`)
    if (!s.buttons.every((b) => BUTTON_CODES.has(CODES[b] as number))) throw new InvariantError(`passo ${n + 1}: botão desconhecido`)
    const trig = s.trigger_value ?? 0
    if (!isInt(trig, 0xffff)) throw new InvariantError(`passo ${n + 1}: trigger_value vai de 0 a 65535`)
    for (const st of [s.ls, s.rs]) if (!st.every((x) => isInt(x, 255))) throw new InvariantError(`passo ${n + 1}: analógico vai de 0 a 255`)
    const o = n * STEP_SIZE
    v.setUint16(o, s.ms, true)
    v.setUint16(o + 2, [...new Set(s.buttons)].reduce((a, b) => a | (CODES[b] as number), 0), true)
    v.setUint16(o + 4, trig, true)
    v.setUint16(o + 6, (s.ls[1] << 8) | s.ls[0], true)
    v.setUint16(o + 8, (s.rs[1] << 8) | s.rs[0], true)
  })
  return out
}

const keyName = (keyMap: string) => KEYCODES[parseInt(keyMap, 16)]
const isTrigger = (name: string | undefined) => (TRIGGERS as readonly string[]).includes(name as string)

// [perfil, índice, registro] das macros q o registro declara: macros ligadas no perfil, num botão válido e com passos
export function presentMacros(doc: ConfigDoc): [number, number, MacroRecord][] {
  return doc.slots.flatMap((slot, s) => (slot.macros.flag !== 'enabled' ? [] :
    slot.macros.records.flatMap((r, i): [number, number, MacroRecord][] => (isTrigger(keyName(r.key_map)) && r.max_steps ? [[s, i, r]] : []))))
}

// o q dá pra ler de cada macro presente: nome, botão, repetições e quantos bytes de passo pedir
export function macroHeaders(doc: ConfigDoc) {
  return presentMacros(doc).map(([s, i, r]) => ({
    slot: s, macro: i, name: r.name, trigger: keyName(r.key_map) as string, cycles: r.cycles_num === LOOP ? 'loop' as const : r.cycles_num,
    interval_ms: r.interval_ms, size: Math.min(r.max_steps, MAX_STEPS) * STEP_SIZE,
  }))
}

export interface MacroJob {
  slot: number
  macro: number
  steps: Uint8Array
}

// Põe no doc (cópia) os registros das macros listadas (passos vazios apagam a macro) e devolve o q gravar na
// flash. Lança InvariantError com o q o controle não conseguiria tocar.
export function planMacros(doc: ConfigDoc, entries: readonly Macro[]): { doc: ConfigDoc; jobs: MacroJob[] } {
  const out = structuredClone(doc)
  const jobs: MacroJob[] = []
  for (const e of entries) {
    const where = `Macro ${e.macro + 1}`
    if (!isInt(e.slot, 2) || !isInt(e.macro, 3)) throw new InvariantError(`${where}: perfis vão de 1 a 3 e macros de 1 a 4`)
    if (jobs.some((j) => j.slot === e.slot && j.macro === e.macro)) throw new InvariantError(`${where}: aparece duas vezes`)
    const slot = out.slots[e.slot as 0]
    if (slot.flag !== 'enabled') throw new InvariantError(`${where}: o perfil ${e.slot + 1} tá vazio`)
    if (e.steps.length > APP_MAX_STEPS) throw new InvariantError(`${where}: no máximo ${APP_MAX_STEPS} passos`)
    let steps: Uint8Array
    try {
      steps = encodeSteps(e.steps)
    } catch (err) {
      throw new InvariantError(`${where}, ${(err as Error).message}`)
    }
    const rec: MacroRecord = e.steps.length ? record(e, where) : { name: '', gamepad_mode: 0, special_flag: 0, max_steps: 0, offset: 0, key_map: '0x00000000', cycles_num: 0, interval_ms: 0 }
    slot.macros.records[e.macro] = { ...rec, gamepad_mode: out.gamepad_mode, special_flag: 0 }
    slot.macros.flag = 'enabled'
    jobs.push({ slot: e.slot, macro: e.macro, steps })
  }
  for (const s of new Set(jobs.map((j) => j.slot))) {
    const used = presentMacros(out).filter(([slot]) => slot === s)
    if (new Set(used.map(([, , r]) => r.key_map)).size !== used.length) throw new InvariantError(`Perfil ${s + 1}: duas macros no mesmo botão`)
    // o firmware só toca as macros 0 até total_cnt - 1
    out.slots[s as 0].macros.total_cnt = Math.max(0, ...used.map(([, i]) => i + 1))
  }
  return { doc: out, jobs }
}

function record(e: Macro, where: string): MacroRecord {
  if (!isTrigger(e.trigger)) throw new InvariantError(`${where}: botão de disparo inválido`)
  const cycles = e.cycles === 'loop' ? LOOP : e.cycles
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > LOOP) throw new InvariantError(`${where}: repetições a partir de 1`)
  if (!isInt(e.interval_ms, 0xffff)) throw new InvariantError(`${where}: intervalo vai de 0 a 65535 ms`)
  if (e.name.length > 16) throw new InvariantError(`${where}: nome com até 16 caracteres`)
  return {
    name: e.name, gamepad_mode: 0, special_flag: 0, key_map: `0x${(CODES[e.trigger] as number).toString(16).padStart(8, '0')}`,
    max_steps: e.steps.length, offset: e.macro * MACRO_AREA, cycles_num: cycles, interval_ms: e.interval_ms,
  }
}
