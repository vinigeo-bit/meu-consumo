import type { BaseUnit, Cents, MeasureUnit } from '../types/domain'

const TO_BASE: Record<MeasureUnit, { base: BaseUnit; factor: number }> = {
  g: { base: 'kg', factor: 0.001 },
  kg: { base: 'kg', factor: 1 },
  ml: { base: 'l', factor: 0.001 },
  l: { base: 'l', factor: 1 },
  un: { base: 'un', factor: 1 },
}

/** Converte uma medida para a unidade-base (g→kg, ml→l). */
export function toBaseUnit(size: number, unit: MeasureUnit): { amount: number; base: BaseUnit } {
  const { base, factor } = TO_BASE[unit]
  return { amount: size * factor, base }
}

/**
 * Preço por kg, litro ou unidade, em centavos.
 * Ex.: R$ 25,90 por pacote de 5 kg → R$ 5,18/kg.
 */
export function pricePerBaseUnit(price: Cents, size: number, unit: MeasureUnit): { price: Cents; base: BaseUnit } {
  const { amount, base } = toBaseUnit(size, unit)
  if (amount <= 0) throw new Error('Tamanho de embalagem deve ser positivo')
  return { price: Math.round(price / amount), base }
}

/** Duas medidas só são comparáveis se tiverem a mesma unidade-base. */
export function areComparable(a: MeasureUnit, b: MeasureUnit): boolean {
  return TO_BASE[a].base === TO_BASE[b].base
}

const PACKAGE_RE = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|lt|litros?|un|und|unid)\b/i

/**
 * Tenta identificar a embalagem no nome do produto, ex.: "ARROZ TIO J 5KG".
 * Retorna `null` quando não há informação explícita — nunca adivinha.
 */
export function parsePackageFromName(name: string): { size: number; unit: MeasureUnit } | null {
  const match = PACKAGE_RE.exec(name)
  if (!match || !match[1] || !match[2]) return null
  const size = Number(match[1].replace(',', '.'))
  const raw = match[2].toLowerCase()
  const unit: MeasureUnit =
    raw === 'kg' ? 'kg' : raw === 'g' ? 'g' : raw === 'ml' ? 'ml' : raw.startsWith('l') ? 'l' : 'un'
  return { size, unit }
}

export const BASE_UNIT_LABEL: Record<BaseUnit, string> = { kg: '/kg', l: '/L', un: '/un' }
