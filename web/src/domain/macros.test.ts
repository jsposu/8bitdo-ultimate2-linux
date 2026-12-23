import { describe, expect, it } from 'vitest'
import { APP_MAX_STEPS, LOOP, MAX_STEPS, STEP_SIZE, decodeSteps, encodeSteps, macroHeaders, planMacros, presentMacros } from './macros'
import type { Macro, Step } from './macros'
import { decode, defaultSlot } from './record'
import { CFG_SIZE } from './packet'
import type { ConfigDoc } from './types'

const step = (over: Partial<Step> = {}): Step => ({ ms: 100, buttons: ['A'], ls: [127, 127], rs: [127, 127], ...over })
const macro = (over: Partial<Macro> = {}): Macro => ({ slot: 0, macro: 1, name: 'Combo', trigger: 'P1', cycles: 3, interval_ms: 40, steps: [step(), step({ buttons: ['B', 'LT'] })], ...over })

// registro em XInput com os perfis 1 e 2 criados (macros ligadas, nenhuma usada)
function doc(): ConfigDoc {
  const blank = new Uint8Array(CFG_SIZE).fill(0xff)
  blank.set([3, 0], 16)
  return defaultSlot(defaultSlot(decode(blank), 0, 'P0'), 1, 'P1')
}

describe('passos', () => {
  it('ida e volta, com o trigger_value só quando não é zero', () => {
    const steps = [step({ buttons: ['A', 'RT'], ls: [0, 255], rs: [10, 20] }), step({ ms: 65535, buttons: [], trigger_value: 9 })]
    const data = encodeSteps(steps)
    expect(data.length).toBe(2 * STEP_SIZE)
    expect(decodeSteps(data)).toEqual(steps)
    expect(decodeSteps(data.subarray(0, 15))).toHaveLength(1)
    expect(encodeSteps([step({ buttons: ['A', 'A'] })])).toEqual(encodeSteps([step()]))
  })

  it.each([
    [step({ ms: 70000 }), 'passo 1: duração vai de 0 a 65535 ms'],
    [step({ ms: 1.5 }), 'passo 1: duração vai de 0 a 65535 ms'],
    [step({ buttons: ['Home'] }), 'passo 1: botão desconhecido'],
    [step({ buttons: ['Nada'] }), 'passo 1: botão desconhecido'],
    [step({ trigger_value: -1 }), 'passo 1: trigger_value vai de 0 a 65535'],
    [step({ ls: [0, 256] }), 'passo 1: analógico vai de 0 a 255'],
    [step({ rs: [-1, 0] }), 'passo 1: analógico vai de 0 a 255'],
  ])('recusa passo q o controle não toca (%#)', (s, error) => {
    expect(() => encodeSteps([s])).toThrow(error)
  })
})

describe('macros do registro', () => {
  it('só lê macro ligada, num botão de disparo e com passos', () => {
    const d = doc()
    expect(presentMacros(d)).toEqual([])
    const { doc: next } = planMacros(d, [macro(), macro({ slot: 1, macro: 3, trigger: 'A', cycles: 'loop', steps: [step()] })])
    expect(macroHeaders(next)).toEqual([
      { slot: 0, macro: 1, name: 'Combo', trigger: 'P1', cycles: 3, interval_ms: 40, size: 2 * STEP_SIZE },
      { slot: 1, macro: 3, name: 'Combo', trigger: 'A', cycles: 'loop', interval_ms: 40, size: STEP_SIZE },
    ])
    Object.assign(next.slots[0].macros.records[1] as object, { max_steps: 9999 })
    expect(macroHeaders(next)[0]?.size).toBe(MAX_STEPS * STEP_SIZE)
    Object.assign(next.slots[0].macros.records[1] as object, { key_map: '0x00020000' })
    next.slots[1].macros.flag = 'disabled'
    expect(presentMacros(next)).toEqual([])
  })

  it('o plano põe os registros, conta as macros e apaga com passos vazios', () => {
    const d = doc()
    const { doc: next, jobs } = planMacros(d, [macro({ macro: 2 })])
    expect(jobs).toEqual([{ slot: 0, macro: 2, steps: encodeSteps(macro().steps) }])
    expect(next.slots[0].macros.records[2]).toEqual({ name: 'Combo', gamepad_mode: 3, special_flag: 0, key_map: '0x02000000', max_steps: 2, offset: 8192, cycles_num: 3, interval_ms: 40 })
    expect(next.slots[0].macros.total_cnt).toBe(3)
    expect(d.slots[0].macros.total_cnt).toBe(0)
    const loop = planMacros(d, [macro({ cycles: 'loop' })]).doc
    expect(loop.slots[0].macros.records[1]?.cycles_num).toBe(LOOP)
    const gone = planMacros(next, [macro({ macro: 2, steps: [] })]).doc
    expect(gone.slots[0].macros.records[2]).toMatchObject({ max_steps: 0, key_map: '0x00000000', gamepad_mode: 3 })
    expect(gone.slots[0].macros.total_cnt).toBe(0)
  })

  it.each([
    [[macro({ slot: 3 })], 'Macro 2: perfis vão de 1 a 3 e macros de 1 a 4'],
    [[macro({ macro: 4 })], 'Macro 5: perfis vão de 1 a 3 e macros de 1 a 4'],
    [[macro(), macro()], 'Macro 2: aparece duas vezes'],
    [[macro({ slot: 2 })], 'Macro 2: o perfil 3 tá vazio'],
    [[macro({ steps: Array.from({ length: APP_MAX_STEPS + 1 }, () => step()) })], 'Macro 2: no máximo 200 passos'],
    [[macro({ steps: [step({ ms: -1 })] })], 'Macro 2, passo 1: duração vai de 0 a 65535 ms'],
    [[macro({ trigger: 'Home' })], 'Macro 2: botão de disparo inválido'],
    [[macro({ cycles: 0 })], 'Macro 2: repetições a partir de 1'],
    [[macro({ interval_ms: 70000 })], 'Macro 2: intervalo vai de 0 a 65535 ms'],
    [[macro({ name: 'x'.repeat(17) })], 'Macro 2: nome com até 16 caracteres'],
    [[macro(), macro({ macro: 0 })], 'Perfil 1: duas macros no mesmo botão'],
  ])('recusa o q o controle não tocaria (%#)', (entries, error) => {
    expect(() => planMacros(doc(), entries)).toThrow(error)
  })
})
