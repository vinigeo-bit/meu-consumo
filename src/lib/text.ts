/** Minúsculas, sem acentos e com espaços simples — para comparar nomes. */
export function normalizeText(s: string | undefined | null): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** "QUEIJO MUSSARELA DAL" → "Queijo mussarela dal". */
export function sentenceCase(s: string): string {
  const t = s.toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim()
  return t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1)
}

export const onlyDigits = (s: string | undefined | null) => (s ?? '').replace(/\D/g, '')

/** "1.234,56" → 1234.56; "0,344" → 0.344; "44.9" → 44.9. Retorna null se inválido. */
export function parseBrNumber(s: string | undefined | null): number | null {
  const t = (s ?? '').replace(/[^\d.,-]/g, '')
  if (!t) return null
  const normalized = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}
