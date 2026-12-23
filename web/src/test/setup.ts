import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { setLang } from '../adapters/ui/i18n'

// a página segue o idioma do navegador; os testes conferem os textos em português, a fonte das traduções
Object.defineProperty(navigator, 'languages', { value: ['pt-BR'], configurable: true })

afterEach(() => {
  setLang('pt')
  globalThis.localStorage?.removeItem('lang')  // o teste de arquitetura roda em node, sem localStorage
})
