/** Utilitários de data. Datas de compra são strings ISO `YYYY-MM-DD` (sem fuso). */

export function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7)
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addMonths(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number) as [number, number]
  const d = new Date(y, m - 1 + delta, 1)
  return toIsoDate(d).slice(0, 7)
}

const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' })
const longMonthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

function keyToDate(key: string): Date {
  const [y, m] = key.split('-').map(Number) as [number, number]
  return new Date(y, m - 1, 1)
}

export const formatMonthShort = (key: string) => monthFmt.format(keyToDate(key)).replace('.', '')
/** "novembro de 2026" → "Novembro de 2026" (só a primeira letra maiúscula). */
export const formatMonthLong = (key: string) => {
  const s = longMonthFmt.format(keyToDate(key))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return dayFmt.format(new Date(y, m - 1, d))
}
