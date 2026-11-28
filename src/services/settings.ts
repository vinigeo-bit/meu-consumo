/** Conexão com o Apps Script, guardada apenas neste aparelho. */
export interface ApiSettings {
  url: string
  token: string
}

const KEY = 'meu-consumo:settings'

export function loadSettings(): ApiSettings | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as ApiSettings
    return s.url && s.token ? s : null
  } catch {
    return null
  }
}

export function saveSettings(s: ApiSettings | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch {
    /* armazenamento indisponível: a conexão vale só nesta sessão */
  }
}

export function isValidScriptUrl(url: string): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url.trim())
}
