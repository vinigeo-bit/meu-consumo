import type { Cents } from '../types/domain'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Formata centavos como "R$ 1.234,56". */
export function formatBRL(cents: Cents): string {
  return brl.format(cents / 100)
}

/**
 * Converte texto digitado ("1.234,56", "12,5", "R$ 3,99") em centavos.
 * Retorna `null` se o texto não for um valor válido.
 */
export function parseBRL(input: string): Cents | null {
  const cleaned = input.replace(/R\$\s?/i, '').replace(/\s/g, '').trim()
  if (!cleaned) return null
  if (!/^-?[\d.]*(,\d{0,2})?$/.test(cleaned)) return null
  const normalized = cleaned.replace(/\./g, '').replace(',', '.')
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return Math.round(value * 100)
}

/** Multiplica preço unitário por quantidade decimal, arredondando ao centavo. */
export function multiplyCents(unitPrice: Cents, quantity: number): Cents {
  return Math.round(unitPrice * quantity)
}

export function sumCents(values: Cents[]): Cents {
  return values.reduce((acc, v) => acc + v, 0)
}

/** Variação percentual de `current` em relação a `previous` (null se não há base). */
export function percentChange(current: Cents, previous: Cents): number | null {
  if (previous === 0) return null
  return ((current - previous) / previous) * 100
}
