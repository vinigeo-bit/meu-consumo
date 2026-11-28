/**
 * Rascunho de nota em conferência: nasce da NFC-e, é editado pelo usuário
 * e só vira registro (SavePayload) quando ele confirma.
 */
import type { Cents, Category, MeasureUnit, PricePoint, Product, Receipt, Store } from '../types/domain'
import type { NfceData } from './nfce/parseSvrs'
import { normalizeText, onlyDigits, sentenceCase } from './text'
import { parsePackageFromName } from './units'
import { guessCategory } from './categorize'
import { buildPriceHistory } from './prices'
import { checkReceiptTotals, type TotalsCheck } from './receiptValidation'
import { findPossibleDuplicates } from './duplicates'
import { FALLBACK_CATEGORY_ID } from '../data/categories'

export interface DraftItem {
  key: string
  rawName: string
  code?: string
  /** Produto já cadastrado reconhecido pelo nome impresso em compras anteriores. */
  productId?: string
  name: string
  brand: string
  packageSize: number | null
  packageUnit: MeasureUnit | null
  quantity: number
  unit: MeasureUnit
  unitPrice: Cents
  total: Cents
  categoryId: string
}

export interface ReceiptDraft {
  storeId?: string
  storeName: string
  cnpj: string
  address: string
  /** ISO `YYYY-MM-DD`, ou '' quando a nota não informa. */
  purchasedAt: string
  total: Cents
  discount: Cents
  accessKey: string
  items: DraftItem[]
  warnings: string[]
}

export interface Catalog {
  receipts: Receipt[]
  stores: Store[]
  products: Product[]
  categories: Category[]
}

export interface SavePayload {
  receipt: Receipt
  store: Store
  products: (Product & { key: string })[]
  priceHistory: PricePoint[]
  force?: boolean
}

const uid = () => crypto.randomUUID()

/** Remove do nome o tamanho da embalagem ("ARROZ T1 5KG" → "Arroz t1"). */
function nameWithoutPackage(raw: string): string {
  return sentenceCase(raw.replace(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|lt|litros?)\b/gi, ' '))
}

export function productKey(p: { name: string; brand?: string; packageSize?: number | null; packageUnit?: string | null }): string {
  return [normalizeText(p.name), normalizeText(p.brand), p.packageSize ?? '', p.packageUnit ?? ''].join('|')
}

/** Último produto e categoria usados para um nome impresso igual. */
function learnedFromHistory(receipts: Receipt[]) {
  const map = new Map<string, { productId?: string; categoryId: string; date: string }>()
  for (const r of receipts) {
    for (const i of r.items) {
      const k = normalizeText(i.rawName)
      const cur = map.get(k)
      if (!cur || r.purchasedAt >= cur.date) map.set(k, { productId: i.productId, categoryId: i.categoryId, date: r.purchasedAt })
    }
  }
  return map
}

export function nfceToDraft(nfce: NfceData, catalog: Catalog): ReceiptDraft {
  const categoryIds = new Set(catalog.categories.map((c) => c.id))
  const validCategory = (id: string | null | undefined) =>
    id && categoryIds.has(id) ? id : categoryIds.has(FALLBACK_CATEGORY_ID) ? FALLBACK_CATEGORY_ID : (catalog.categories[0]?.id ?? FALLBACK_CATEGORY_ID)
  const learned = learnedFromHistory(catalog.receipts)
  const store = nfce.cnpj ? catalog.stores.find((s) => s.cnpj && onlyDigits(s.cnpj) === onlyDigits(nfce.cnpj)) : undefined

  const items: DraftItem[] = nfce.items.map((i) => {
    const prev = learned.get(normalizeText(i.name))
    const product = prev?.productId ? catalog.products.find((p) => p.id === prev.productId) : undefined
    if (product) {
      return {
        key: uid(), rawName: i.name, code: i.code, productId: product.id, name: product.canonicalName, brand: product.brand ?? '',
        packageSize: product.packageSize ?? null, packageUnit: product.packageUnit ?? null, quantity: i.quantity, unit: i.unit,
        unitPrice: i.unitPrice, total: i.total, categoryId: validCategory(prev?.categoryId ?? product.categoryId),
      }
    }
    const pkg = i.unit === 'un' ? parsePackageFromName(i.name) : null
    return {
      key: uid(), rawName: i.name, code: i.code, name: nameWithoutPackage(i.name), brand: '',
      packageSize: pkg?.size ?? null, packageUnit: pkg?.unit ?? null, quantity: i.quantity, unit: i.unit,
      unitPrice: i.unitPrice, total: i.total, categoryId: validCategory(prev?.categoryId ?? guessCategory(i.name)),
    }
  })

  return {
    storeId: store?.id,
    storeName: store?.name ?? (nfce.storeName ? sentenceCase(nfce.storeName) : ''),
    cnpj: nfce.cnpj ?? '',
    address: nfce.address ?? '',
    purchasedAt: nfce.issuedAt ?? '',
    total: nfce.amountToPay ?? 0,
    discount: nfce.discount,
    accessKey: nfce.accessKey ?? '',
    items,
    warnings: nfce.warnings,
  }
}

export function draftTotalsCheck(draft: ReceiptDraft): TotalsCheck {
  return checkReceiptTotals(
    draft.items.map((i) => ({ id: i.key, quantity: i.quantity, unitPrice: i.unitPrice, discount: 0, total: i.total })),
    draft.total,
    draft.discount,
    2, // preço unitário da NFC-e pode ter mais casas decimais que o centavo
  )
}

export function draftDuplicates(draft: ReceiptDraft, catalog: Catalog): Receipt[] {
  if (draft.accessKey) {
    const byKey = catalog.receipts.filter((r) => r.accessKey === draft.accessKey)
    if (byKey.length) return byKey
  }
  if (!draft.storeId || !draft.purchasedAt) return []
  return findPossibleDuplicates({ storeId: draft.storeId, purchasedAt: draft.purchasedAt, total: draft.total }, catalog.receipts)
}

export function draftErrors(draft: ReceiptDraft): string[] {
  const errors: string[] = []
  if (!draft.storeName.trim()) errors.push('Informe o estabelecimento.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.purchasedAt)) errors.push('Informe a data da compra.')
  if (draft.items.length === 0) errors.push('A nota precisa ter ao menos um item.')
  draft.items.forEach((i, n) => {
    if (!i.name.trim()) errors.push(`Item ${n + 1}: informe o nome do produto.`)
    if (!(i.quantity > 0)) errors.push(`Item ${n + 1}: quantidade inválida.`)
  })
  return errors
}

/** Converte o rascunho confirmado nos registros a gravar. */
export function draftToSavePayload(draft: ReceiptDraft, catalog: Catalog): SavePayload {
  const errors = draftErrors(draft)
  if (errors.length) throw new Error(errors.join(' '))

  const cnpjDigits = onlyDigits(draft.cnpj)
  const existingStore =
    catalog.stores.find((s) => s.id === draft.storeId) ??
    (cnpjDigits ? catalog.stores.find((s) => onlyDigits(s.cnpj) === cnpjDigits) : undefined) ??
    catalog.stores.find((s) => normalizeText(s.name) === normalizeText(draft.storeName))
  const store: Store = {
    id: existingStore?.id ?? uid(),
    name: draft.storeName.trim(),
    cnpj: draft.cnpj || existingStore?.cnpj,
    city: existingStore?.city,
  }

  const productsById = new Map<string, Product & { key: string }>()
  const receiptId = uid()
  const items = draft.items.map((i) => {
    const fields = {
      canonicalName: i.name.trim(),
      brand: i.brand.trim() || undefined,
      packageSize: i.packageSize ?? undefined,
      packageUnit: i.packageUnit ?? undefined,
      categoryId: i.categoryId,
    }
    const key = productKey({ name: fields.canonicalName, brand: fields.brand, packageSize: i.packageSize, packageUnit: i.packageUnit })
    const already = [...productsById.values()].find((p) => p.key === key)
    const byKey = catalog.products.find(
      (p) => productKey({ name: p.canonicalName, brand: p.brand, packageSize: p.packageSize, packageUnit: p.packageUnit }) === key,
    )
    const id = already?.id ?? (i.productId && catalog.products.some((p) => p.id === i.productId) ? i.productId : (byKey?.id ?? uid()))
    productsById.set(id, { id, key, ...fields })
    return {
      id: uid(), productId: id, rawName: i.rawName, quantity: i.quantity, unit: i.unit,
      unitPrice: i.unitPrice, discount: 0, total: i.total, categoryId: i.categoryId,
    }
  })

  const receipt: Receipt = {
    id: receiptId,
    storeId: store.id,
    purchasedAt: draft.purchasedAt,
    total: draft.total,
    discount: draft.discount,
    accessKey: draft.accessKey || undefined,
    items,
    status: 'confirmed',
    syncStatus: 'pending',
    source: 'real',
  }
  const products = [...productsById.values()]
  return { receipt, store, products, priceHistory: buildPriceHistory([receipt], products) }
}
