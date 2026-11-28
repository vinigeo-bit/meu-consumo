import type { PricePoint, Product, Receipt, Store } from '../types/domain'
import { pricePerBaseUnit } from './units'

/**
 * Gera o histórico de preços normalizados a partir das notas.
 * Itens sem produto vinculado ficam de fora. Produto vendido por unidade sem
 * embalagem conhecida é comparado por unidade (só com ele mesmo, pois a
 * comparação é sempre do mesmo produto).
 */
export function buildPriceHistory(receipts: Receipt[], products: Product[]): PricePoint[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  const points: PricePoint[] = []
  for (const r of receipts) {
    if (r.status !== 'confirmed') continue
    for (const item of r.items) {
      const product = item.productId ? byId.get(item.productId) : undefined
      if (!product) continue
      // Produto vendido a granel (kg/l): o preço unitário já é por unidade de medida.
      const isBulk = item.unit !== 'un'
      const hasPackage = !!product.packageSize && !!product.packageUnit
      const size = isBulk ? 1 : hasPackage ? product.packageSize! : 1
      const unit = isBulk ? item.unit : hasPackage ? product.packageUnit! : 'un'
      const net = item.quantity > 0 ? Math.round(item.total / item.quantity) : item.unitPrice
      const { price, base } = pricePerBaseUnit(net, size, unit)
      points.push({
        itemId: item.id,
        productId: product.id,
        storeId: r.storeId,
        date: r.purchasedAt,
        unitPrice: net,
        normalizedPrice: price,
        baseUnit: base,
      })
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date))
}

export interface StoreComparison {
  storeId: string
  latest: PricePoint
  min: PricePoint
}

/** Último e menor preço normalizado de um produto em cada estabelecimento. */
export function compareStores(history: PricePoint[], productId: string): StoreComparison[] {
  const map = new Map<string, StoreComparison>()
  for (const p of history) {
    if (p.productId !== productId) continue
    const cur = map.get(p.storeId)
    if (!cur) map.set(p.storeId, { storeId: p.storeId, latest: p, min: p })
    else {
      if (p.date >= cur.latest.date) cur.latest = p
      if (p.normalizedPrice < cur.min.normalizedPrice) cur.min = p
    }
  }
  return [...map.values()].sort((a, b) => a.latest.normalizedPrice - b.latest.normalizedPrice)
}

export function lowestPrice(history: PricePoint[], productId: string): PricePoint | undefined {
  return history
    .filter((p) => p.productId === productId)
    .reduce<PricePoint | undefined>((min, p) => (!min || p.normalizedPrice < min.normalizedPrice ? p : min), undefined)
}

/** Variação entre o primeiro e o último preço registrado (em %). */
export function priceTrend(history: PricePoint[], productId: string): number | null {
  const pts = history.filter((p) => p.productId === productId)
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (!first || !last || first === last) return null
  return ((last.normalizedPrice - first.normalizedPrice) / first.normalizedPrice) * 100
}

export const storeName = (stores: Store[], id: string) => stores.find((s) => s.id === id)?.name ?? '—'
