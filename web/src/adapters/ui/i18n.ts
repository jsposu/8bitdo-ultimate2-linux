// Idiomas da tela. O texto em português é a chave (igual o app desktop); TEXTS traz inglês e espanhol.
// Domain e application continuam em português: as mensagens deles passam por tr() só na hora de mostrar.
import { TEXTS } from './i18n-texts'

export type Lang = 'en' | 'es' | 'pt'
export const LANGS: readonly [Lang, string][] = [['en', 'English'], ['es', 'Español'], ['pt', 'Português']]
export const HTML_LANG: Readonly<Record<Lang, string>> = { en: 'en', es: 'es', pt: 'pt-BR' }
export const LANG_KEY = 'lang'

const COLUMN = { en: 0, es: 1 } as const
let current: Lang = 'pt'

export const getLang = () => current
export function setLang(lang: Lang) {
  current = lang
}

const isLang = (v: string | null): v is Lang => LANGS.some(([l]) => l === v)

// escolha salva primeiro, depois o idioma do navegador; o resto do mundo cai no inglês
export function pickLang(saved: string | null, prefs: readonly string[]): Lang {
  if (isLang(saved)) return saved
  const match = prefs.map((p) => p.slice(0, 2).toLowerCase()).find(isLang)
  return match ?? 'en'
}

// marca um texto pra tradução sem traduzir agora (listas montadas fora do render, status guardado no estado)
export const msg = (pt: string) => pt

const fill = (text: string, vars?: Readonly<Record<string, string | number>>) =>
  vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k])) : text

const lookup = (pt: string): string | undefined => (current === 'pt' ? pt : TEXTS[pt]?.[COLUMN[current]])

export function t(pt: string, vars?: Readonly<Record<string, string | number>>): string {
  return fill(lookup(pt) ?? pt, vars)
}

type Pattern = [RegExp, (g: string[]) => string, (g: string[]) => string]
// mensagens com pedaço variável vindas do domain/application
const PATTERNS: Pattern[] = [
  [/^Gravação barrada: (.+)$/, ([p]) => `Write blocked: ${tr(p as string)}`, ([p]) => `Guardado bloqueado: ${tr(p as string)}`],
  [/^registro tem q ter (\d+) bytes, veio (\d+)$/, ([a, b]) => `the record must be ${a} bytes, got ${b}`, ([a, b]) => `el registro tiene que tener ${a} bytes, llegaron ${b}`],
  [/^registro com (\d+) bytes, esperado (\d+)$/, ([a, b]) => `record with ${a} bytes, expected ${b}`, ([a, b]) => `registro con ${a} bytes, se esperaban ${b}`],
  [/^valor não é hex: (.*)$/, ([v]) => `value is not hex: ${v}`, ([v]) => `el valor no es hex: ${v}`],
  [/^fora da faixa 0\.\.(\d+): (.*)$/, ([m, v]) => `out of range 0..${m}: ${v}`, ([m, v]) => `fuera del rango 0..${m}: ${v}`],
  [/^float inválido: (.*)$/, ([v]) => `invalid float: ${v}`, ([v]) => `float inválido: ${v}`],
  [/^perfil (\d+) não existe, só 1 a 3$/, ([n]) => `profile ${n} does not exist, only 1 to 3`, ([n]) => `el perfil ${n} no existe, solo del 1 al 3`],
  [/^tema de LED (\d+) não existe$/, ([n]) => `LED theme ${n} does not exist`, ([n]) => `el tema de LED ${n} no existe`],
  [/^(\S+): analógico vai de 0 a 128$/, ([p]) => `${p}: sticks go from 0 to 128`, ([p]) => `${p}: el stick va de 0 a 128`],
  [/^(\S+): gatilho vai de 0 a 255$/, ([p]) => `${p}: triggers go from 0 to 255`, ([p]) => `${p}: el gatillo va de 0 a 255`],
  [/^(\S+): função desconhecida$/, ([p]) => `${p}: unknown function`, ([p]) => `${p}: función desconocida`],
  [/^(\S+): motor vai de 0 a 100%$/, ([p]) => `${p}: motors go from 0 to 100%`, ([p]) => `${p}: el motor va de 0 a 100%`],
  [/^(\S+): vai de (\d+) a (\d+)%$/, ([p, a, b]) => `${p}: goes from ${a} to ${b}%`, ([p, a, b]) => `${p}: va de ${a} a ${b}%`],
  [/^(\S+): sensibilidade vai de 1 a 10$/, ([p]) => `${p}: sensitivity goes from 1 to 10`, ([p]) => `${p}: la sensibilidad va de 1 a 10`],
  [/^(\S+): velocidade vai de 1 a 15$/, ([p]) => `${p}: speed goes from 1 to 15`, ([p]) => `${p}: la velocidad va de 1 a 15`],
  [/^(\S+): cor tem q ser #rrggbb$/, ([p]) => `${p}: the color must be #rrggbb`, ([p]) => `${p}: el color tiene que ser #rrggbb`],
  [/^passo (\d+): duração vai de 0 a 65535 ms$/, ([n]) => `step ${n}: duration goes from 0 to 65535 ms`, ([n]) => `paso ${n}: la duración va de 0 a 65535 ms`],
  [/^passo (\d+): botão desconhecido$/, ([n]) => `step ${n}: unknown button`, ([n]) => `paso ${n}: botón desconocido`],
  [/^passo (\d+): trigger_value vai de 0 a 65535$/, ([n]) => `step ${n}: trigger_value goes from 0 to 65535`, ([n]) => `paso ${n}: trigger_value va de 0 a 65535`],
  [/^passo (\d+): analógico vai de 0 a 255$/, ([n]) => `step ${n}: sticks go from 0 to 255`, ([n]) => `paso ${n}: el stick va de 0 a 255`],
  [/^Macro (\d+), (.+)$/, ([n, r]) => `Macro ${n}, ${tr(r as string)}`, ([n, r]) => `Macro ${n}, ${tr(r as string)}`],
  [/^Macro (\d+): perfis vão de 1 a 3 e macros de 1 a 4$/, ([n]) => `Macro ${n}: profiles go from 1 to 3 and macros from 1 to 4`, ([n]) => `Macro ${n}: los perfiles van del 1 al 3 y las macros del 1 al 4`],
  [/^Macro (\d+): aparece duas vezes$/, ([n]) => `Macro ${n}: listed twice`, ([n]) => `Macro ${n}: aparece dos veces`],
  [/^Macro (\d+): o perfil (\d+) tá vazio$/, ([n, s]) => `Macro ${n}: profile ${s} is empty`, ([n, s]) => `Macro ${n}: el perfil ${s} está vacío`],
  [/^Macro (\d+): no máximo (\d+) passos$/, ([n, m]) => `Macro ${n}: at most ${m} steps`, ([n, m]) => `Macro ${n}: como máximo ${m} pasos`],
  [/^Macro (\d+): botão de disparo inválido$/, ([n]) => `Macro ${n}: invalid trigger button`, ([n]) => `Macro ${n}: botón que la dispara no válido`],
  [/^Macro (\d+): repetições a partir de 1$/, ([n]) => `Macro ${n}: repeats start at 1`, ([n]) => `Macro ${n}: las repeticiones empiezan en 1`],
  [/^Macro (\d+): intervalo vai de 0 a 65535 ms$/, ([n]) => `Macro ${n}: the pause goes from 0 to 65535 ms`, ([n]) => `Macro ${n}: la pausa va de 0 a 65535 ms`],
  [/^Macro (\d+): nome com até 16 caracteres$/, ([n]) => `Macro ${n}: name of at most 16 characters`, ([n]) => `Macro ${n}: nombre de hasta 16 caracteres`],
  [/^Perfil (\d+): duas macros no mesmo botão$/, ([s]) => `Profile ${s}: two macros on the same button`, ([s]) => `Perfil ${s}: dos macros en el mismo botón`],
  [/^Conferência falhou: os passos da macro (\d+) do perfil (\d+) voltaram diferentes\.$/, ([n, s]) => `Check failed: the steps of macro ${n} of profile ${s} came back different.`, ([n, s]) => `La verificación falló: los pasos de la macro ${n} del perfil ${s} volvieron distintos.`],
  [/^desconhecido \((.*)\)$/, ([v]) => `unknown (${v})`, ([v]) => `desconocido (${v})`],
]

function line(text: string): string {
  if (current === 'pt') return text
  const exact = lookup(text)
  if (exact !== undefined) return exact
  for (const [re, en, es] of PATTERNS) {
    const m = re.exec(text)
    if (m) return (current === 'en' ? en : es)(m.slice(1))
  }
  return text
}

// mensagem pronta em português (status, erro, problema de validação), uma por linha
export function tr(text: string): string {
  return text.split('\n').map(line).join('\n')
}
