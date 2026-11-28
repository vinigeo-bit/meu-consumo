import type { Cents, Receipt } from '../types/domain'
import { addMonths, monthKey } from './date'

export interface Bucket {
  key: string
  total: Cents
}

const confirmed = (receipts: Receipt[]) => receipts.filter((r) => r.status === 'confirmed')

export function totalForMonth(receipts: Receipt[], key: string): Cents {
  return confirmed(receipts)
    .filter((r) => monthKey(r.purchasedAt) === key)
    .reduce((acc, r) => acc + r.total, 0)
}

/** Totais dos últimos `count` meses terminando em `endKey`, incluindo meses vazios. */
export function monthlyTotals(receipts: Receipt[], endKey: string, count: number): Bucket[] {
  const keys = Array.from({ length: count }, (_, i) => addMonths(endKey, i - count + 1))
  return keys.map((key) => ({ key, total: totalForMonth(receipts, key) }))
}

/**
 * Gasto por categoria. O desconto do total da nota é rateado
 * proporcionalmente aos itens para que a soma bata com o total pago.
 */
export function totalsByCategory(receipts: Receipt[], monthKeys?: string[]): Bucket[] {
  const map = new Map<string, Cents>()
  for (const r of confirmed(receipts)) {
    if (monthKeys && !monthKeys.includes(monthKey(r.purchasedAt))) continue
    const itemsSum = r.items.reduce((a, i) => a + i.total, 0)
    const factor = itemsSum > 0 ? r.total / itemsSum : 0
    for (const item of r.items) {
      map.set(item.categoryId, (map.get(item.categoryId) ?? 0) + item.total * factor)
    }
  }
  return [...map.entries()]
    .map(([key, total]) => ({ key, total: Math.round(total) }))
    .sort((a, b) => b.total - a.total)
}

export function totalsByStore(receipts: Receipt[], monthKeys?: string[]): (Bucket & { count: number })[] {
  const map = new Map<string, { total: Cents; count: number }>()
  for (const r of confirmed(receipts)) {
    if (monthKeys && !monthKeys.includes(monthKey(r.purchasedAt))) continue
    const cur = map.get(r.storeId) ?? { total: 0, count: 0 }
    map.set(r.storeId, { total: cur.total + r.total, count: cur.count + 1 })
  }
  return [...map.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.total - a.total)
}

/** Produtos mais comprados, por número de compras e gasto total. */
export function topProducts(receipts: Receipt[], monthKeys?: string[], limit = 10) {
  const map = new Map<string, { purchases: number; total: Cents }>()
  for (const r of confirmed(receipts)) {
    if (monthKeys && !monthKeys.includes(monthKey(r.purchasedAt))) continue
    for (const item of r.items) {
      if (!item.productId) continue
      const cur = map.get(item.productId) ?? { purchases: 0, total: 0 }
      map.set(item.productId, { purchases: cur.purchases + 1, total: cur.total + item.total })
    }
  }
  return [...map.entries()]
    .map(([productId, v]) => ({ productId, ...v }))
    .sort((a, b) => b.purchases - a.purchases || b.total - a.total)
    .slice(0, limit)
}
