/**
 * Tipos de domínio do Meu Consumo.
 *
 * Valores monetários são SEMPRE inteiros em centavos (`Cents`) no frontend,
 * para evitar erros de ponto flutuante. No banco serão `numeric(12,2)`.
 * Quantidades usam `number` com até 3 casas (ex.: 0,452 kg), `numeric(12,3)` no banco.
 */
export type Cents = number

/** Unidade-base usada para comparar preços normalizados. */
export type BaseUnit = 'kg' | 'l' | 'un'

/** Unidades aceitas em embalagens e itens de nota. */
export type MeasureUnit = 'g' | 'kg' | 'ml' | 'l' | 'un'

/** Origem do dado: `demo` nunca deve ser tratado como compra real. */
export type DataSource = 'demo' | 'real'

export interface Category {
  id: string
  name: string
  color: string
}

export interface Store {
  id: string
  name: string
  cnpj?: string
  city?: string
}

export interface Product {
  id: string
  /** Nome padronizado, ex.: "Arroz branco tipo 1". */
  canonicalName: string
  brand?: string
  /** Tamanho da embalagem, ex.: 5 (kg). */
  packageSize?: number
  packageUnit?: MeasureUnit
  categoryId: string
}

export interface ReceiptItem {
  id: string
  productId?: string
  /** Texto exatamente como aparece na nota. */
  rawName: string
  quantity: number
  unit: MeasureUnit
  unitPrice: Cents
  discount: Cents
  total: Cents
  categoryId: string
}

export type ReceiptStatus = 'confirmed' | 'pending_review'
export type SyncStatus = 'synced' | 'pending' | 'error'

export interface Receipt {
  id: string
  storeId: string
  /** Data da compra no formato ISO `YYYY-MM-DD`. */
  purchasedAt: string
  total: Cents
  /** Desconto aplicado no total da nota (além dos descontos por item). */
  discount: Cents
  items: ReceiptItem[]
  /** Chave de acesso da NFC-e (44 dígitos) — identificador oficial da nota. */
  accessKey?: string
  status: ReceiptStatus
  syncStatus: SyncStatus
  source: DataSource
}

export interface PricePoint {
  /** Item da nota que originou o preço (garante um registro por item, sem duplicar). */
  itemId: string
  productId: string
  storeId: string
  date: string
  unitPrice: Cents
  /** Preço por kg, litro ou unidade, em centavos. */
  normalizedPrice: Cents
  baseUnit: BaseUnit
}
