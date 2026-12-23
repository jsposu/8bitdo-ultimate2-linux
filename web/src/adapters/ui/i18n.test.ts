// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { LANGS, getLang, msg, pickLang, setLang, t, tr } from './i18n'
import type { Lang } from './i18n'
import { DOMAIN, TEXTS, UI } from './i18n-texts'

const SRC = fileURLToPath(new URL('../..', import.meta.url))
const files = (dir: string): string[] =>
  readdirSync(join(SRC, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(SRC, dir, e.name)] : [])
const source = (dir: string) => files(dir).map((f) => readFileSync(f, 'utf-8')).join('\n')

afterEach(() => setLang('pt'))

describe('escolha do idioma', () => {
  it.each<[string | null, string[], Lang]>([
    ['es', ['pt-BR'], 'es'],
    ['en', [], 'en'],
    ['xx', ['es-MX', 'en'], 'es'],
    [null, ['fr-FR', 'PT-br'], 'pt'],
    [null, ['de'], 'en'],
    [null, [], 'en'],
  ])('salvo %s, navegador %j -> %s', (saved, prefs, lang) => {
    expect(pickLang(saved, prefs)).toBe(lang)
  })

  it('setLang troca o idioma do módulo; os três têm nome no próprio idioma', () => {
    setLang('es')
    expect(getLang()).toBe('es')
    expect(LANGS.map(([, name]) => name)).toEqual(['English', 'Español', 'Português'])
  })
})

describe('t / msg', () => {
  it('português devolve a chave, com as variáveis preenchidas', () => {
    expect(t('Perfil {n}', { n: 2 })).toBe('Perfil 2')
    expect(t('Botões')).toBe('Botões')
    expect(msg('Botões')).toBe('Botões')
  })

  it('inglês e espanhol traduzem; chave sem tradução volta como está', () => {
    setLang('en')
    expect(t('Perfil {n}', { n: 2 })).toBe('Profile 2')
    expect(t('LT')).toBe('LT')
    setLang('es')
    expect(t('{n} alterações', { n: 3 })).toBe('3 cambios')
    expect(msg('Botões')).toBe('Botões')
  })
})

describe('tr: mensagens do domain/application', () => {
  it('português passa direto', () => {
    expect(tr('slots/0/x: função desconhecida')).toBe('slots/0/x: função desconhecida')
  })

  it.each<[string, string, string]>([
    ['CRC do registro não confere', 'the record CRC does not match', 'el CRC del registro no coincide'],
    ['registro tem q ter 1592 bytes, veio 3', 'the record must be 1592 bytes, got 3', 'el registro tiene que tener 1592 bytes, llegaron 3'],
    ['registro com 3 bytes, esperado 1592', 'record with 3 bytes, expected 1592', 'registro con 3 bytes, se esperaban 1592'],
    ['valor não é hex: zz', 'value is not hex: zz', 'el valor no es hex: zz'],
    ['fora da faixa 0..255: 300', 'out of range 0..255: 300', 'fuera del rango 0..255: 300'],
    ['float inválido: x', 'invalid float: x', 'float inválido: x'],
    ['perfil 5 não existe, só 1 a 3', 'profile 5 does not exist, only 1 to 3', 'el perfil 5 no existe, solo del 1 al 3'],
    ['tema de LED 9 não existe', 'LED theme 9 does not exist', 'el tema de LED 9 no existe'],
    ['slots/0/sticks/left_start: analógico vai de 0 a 128', 'slots/0/sticks/left_start: sticks go from 0 to 128', 'slots/0/sticks/left_start: el stick va de 0 a 128'],
    ['slots/1/triggers/right_end: gatilho vai de 0 a 255', 'slots/1/triggers/right_end: triggers go from 0 to 255', 'slots/1/triggers/right_end: el gatillo va de 0 a 255'],
    ['slots/0/mapping/A: função desconhecida', 'slots/0/mapping/A: unknown function', 'slots/0/mapping/A: función desconocida'],
    ['slots/2/led_dynamic/color: cor tem q ser #rrggbb', 'slots/2/led_dynamic/color: the color must be #rrggbb', 'slots/2/led_dynamic/color: el color tiene que ser #rrggbb'],
    ['desconhecido (7)', 'unknown (7)', 'desconocido (7)'],
    ['slots/0/led_hotwheel/speed: velocidade vai de 1 a 15', 'slots/0/led_hotwheel/speed: speed goes from 1 to 15', 'slots/0/led_hotwheel/speed: la velocidad va de 1 a 15'],
    ['slots/0/rumble/left: motor vai de 0 a 100%', 'slots/0/rumble/left: motors go from 0 to 100%', 'slots/0/rumble/left: el motor va de 0 a 100%'],
    ['slots/0/xinput_rumble/left_start: vai de 1 a 91%', 'slots/0/xinput_rumble/left_start: goes from 1 to 91%', 'slots/0/xinput_rumble/left_start: va de 1 a 91%'],
    ['slots/0/gyro/sensitivity: sensibilidade vai de 1 a 10', 'slots/0/gyro/sensitivity: sensitivity goes from 1 to 10', 'slots/0/gyro/sensitivity: la sensibilidad va de 1 a 10'],
    ['passo 2: duração vai de 0 a 65535 ms', 'step 2: duration goes from 0 to 65535 ms', 'paso 2: la duración va de 0 a 65535 ms'],
    ['passo 2: botão desconhecido', 'step 2: unknown button', 'paso 2: botón desconocido'],
    ['passo 2: trigger_value vai de 0 a 65535', 'step 2: trigger_value goes from 0 to 65535', 'paso 2: trigger_value va de 0 a 65535'],
    ['passo 2: analógico vai de 0 a 255', 'step 2: sticks go from 0 to 255', 'paso 2: el stick va de 0 a 255'],
    ['Macro 1, passo 2: botão desconhecido', 'Macro 1, step 2: unknown button', 'Macro 1, paso 2: botón desconocido'],
    ['Macro 1: perfis vão de 1 a 3 e macros de 1 a 4', 'Macro 1: profiles go from 1 to 3 and macros from 1 to 4', 'Macro 1: los perfiles van del 1 al 3 y las macros del 1 al 4'],
    ['Macro 1: aparece duas vezes', 'Macro 1: listed twice', 'Macro 1: aparece dos veces'],
    ['Macro 1: o perfil 2 tá vazio', 'Macro 1: profile 2 is empty', 'Macro 1: el perfil 2 está vacío'],
    ['Macro 1: no máximo 200 passos', 'Macro 1: at most 200 steps', 'Macro 1: como máximo 200 pasos'],
    ['Macro 1: botão de disparo inválido', 'Macro 1: invalid trigger button', 'Macro 1: botón que la dispara no válido'],
    ['Macro 1: repetições a partir de 1', 'Macro 1: repeats start at 1', 'Macro 1: las repeticiones empiezan en 1'],
    ['Macro 1: intervalo vai de 0 a 65535 ms', 'Macro 1: the pause goes from 0 to 65535 ms', 'Macro 1: la pausa va de 0 a 65535 ms'],
    ['Macro 1: nome com até 16 caracteres', 'Macro 1: name of at most 16 characters', 'Macro 1: nombre de hasta 16 caracteres'],
    ['Perfil 2: duas macros no mesmo botão', 'Profile 2: two macros on the same button', 'Perfil 2: dos macros en el mismo botón'],
    ['Conferência falhou: os passos da macro 1 do perfil 2 voltaram diferentes.', 'Check failed: the steps of macro 1 of profile 2 came back different.', 'La verificación falló: los pasos de la macro 1 del perfil 2 volvieron distintos.'],
    ['Gravação barrada: CRC do registro não confere', 'Write blocked: the record CRC does not match', 'Guardado bloqueado: el CRC del registro no coincide'],
    ['algo q ninguém traduziu', 'algo q ninguém traduziu', 'algo q ninguém traduziu'],
  ])('%s', (pt, en, es) => {
    setLang('en')
    expect(tr(pt)).toBe(en)
    setLang('es')
    expect(tr(pt)).toBe(es)
  })

  it('várias linhas: cada uma traduzida', () => {
    setLang('en')
    expect(tr('a: função desconhecida\nb: cor tem q ser #rrggbb')).toBe('a: unknown function\nb: the color must be #rrggbb')
  })
})

describe('tabela de traduções', () => {
  const used = [...source('adapters/ui').matchAll(/\b(?:t|msg)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1] as string)

  it('todo texto da tela tem tradução e toda tradução é usada', () => {
    expect([...new Set(used)].sort()).toEqual(Object.keys(UI).sort())
  })

  it('cada mensagem fixa do domain/application/adapters ainda existe no código', () => {
    const core = source('domain') + source('application') + source('adapters')
    for (const pt of Object.keys(DOMAIN)) expect(core).toContain(`'${pt}'`)
  })

  it('tradução não fica vazia e mantém as mesmas variáveis', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const [pt, row] of Object.entries(TEXTS)) {
      for (const text of row) {
        expect(text.trim()).not.toBe('')
        expect(vars(text)).toEqual(vars(pt))
      }
    }
  })
})
