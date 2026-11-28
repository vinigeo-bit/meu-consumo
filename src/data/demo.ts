/**
 * DADOS DE DEMONSTRAÇÃO — NÃO SÃO COMPRAS REAIS.
 * Servem apenas para visualizar a interface na Etapa 1.
 * Todos os registros têm `source: 'demo'` e são exibidos com aviso na tela.
 * Serão substituídos pelos dados do Supabase na Etapa 3.
 */
import type { Category, MeasureUnit, Product, Receipt, ReceiptItem, Store } from '../types/domain'
import { addMonths, toIsoDate } from '../lib/date'
import { DEFAULT_CATEGORIES } from './categories'

export const demoCategories: Category[] = DEFAULT_CATEGORIES

export const demoStores: Store[] = [
  { id: 'st-a', name: 'Supermercado Exemplo A' },
  { id: 'st-b', name: 'Atacado Exemplo B' },
  { id: 'st-c', name: 'Farmácia Exemplo C' },
]

export const demoProducts: Product[] = [
  { id: 'p-arroz', canonicalName: 'Arroz branco tipo 1', brand: 'Marca X', packageSize: 5, packageUnit: 'kg', categoryId: 'cat-mercearia' },
  { id: 'p-feijao', canonicalName: 'Feijão carioca', brand: 'Marca Y', packageSize: 1, packageUnit: 'kg', categoryId: 'cat-mercearia' },
  { id: 'p-cafe', canonicalName: 'Café torrado e moído', brand: 'Marca Z', packageSize: 500, packageUnit: 'g', categoryId: 'cat-mercearia' },
  { id: 'p-leite', canonicalName: 'Leite UHT integral', brand: 'Marca L', packageSize: 1, packageUnit: 'l', categoryId: 'cat-laticinios' },
  { id: 'p-banana', canonicalName: 'Banana prata', categoryId: 'cat-hortifruti' },
  { id: 'p-tomate', canonicalName: 'Tomate', categoryId: 'cat-hortifruti' },
  { id: 'p-frango', canonicalName: 'Peito de frango', categoryId: 'cat-carnes' },
  { id: 'p-detergente', canonicalName: 'Detergente líquido', brand: 'Marca D', packageSize: 500, packageUnit: 'ml', categoryId: 'cat-limpeza' },
  { id: 'p-sabonete', canonicalName: 'Sabonete em barra', brand: 'Marca S', packageSize: 1, packageUnit: 'un', categoryId: 'cat-higiene' },
  { id: 'p-dipirona', canonicalName: 'Dipirona 500 mg (10 comp.)', packageSize: 1, packageUnit: 'un', categoryId: 'cat-farmacia' },
  { id: 'p-refri', canonicalName: 'Refrigerante cola', brand: 'Marca R', packageSize: 2, packageUnit: 'l', categoryId: 'cat-bebidas' },
]

type Line = [productId: string, raw: string, qty: number, unit: MeasureUnit, unitPriceCents: number, discount?: number]

function makeReceipt(id: string, storeId: string, date: string, lines: Line[], receiptDiscount = 0): Receipt {
  const items: ReceiptItem[] = lines.map(([productId, rawName, quantity, unit, unitPrice, discount = 0], i) => {
    const product = demoProducts.find((p) => p.id === productId)!
    return {
      id: `${id}-i${i + 1}`,
      productId,
      rawName,
      quantity,
      unit,
      unitPrice,
      discount,
      total: Math.round(unitPrice * quantity) - discount,
      categoryId: product.categoryId,
    }
  })
  const total = items.reduce((a, i) => a + i.total, 0) - receiptDiscount
  return { id, storeId, purchasedAt: date, total, discount: receiptDiscount, items, status: 'confirmed', syncStatus: 'synced', source: 'demo' }
}

/** Datas relativas ao mês atual, para que o painel sempre tenha conteúdo de exemplo. */
function demoDate(monthOffset: number, day: number, today = new Date()): string {
  const key = addMonths(toIsoDate(today).slice(0, 7), monthOffset)
  const safeDay = monthOffset === 0 ? Math.min(day, today.getDate()) : day
  return `${key}-${String(safeDay).padStart(2, '0')}`
}

export function buildDemoReceipts(today = new Date()): Receipt[] {
  const d = (m: number, day: number) => demoDate(m, day, today)
  return [
    makeReceipt('demo-r1', 'st-a', d(-2, 5), [
      ['p-arroz', 'ARROZ BCO T1 MARCA X 5KG', 1, 'un', 2590],
      ['p-feijao', 'FEIJAO CARIOCA MARCA Y 1KG', 2, 'un', 789],
      ['p-cafe', 'CAFE MARCA Z 500G', 1, 'un', 1899],
      ['p-leite', 'LEITE UHT INT MARCA L 1L', 6, 'un', 549],
      ['p-banana', 'BANANA PRATA KG', 1.235, 'kg', 699],
      ['p-frango', 'PEITO FRANGO KG', 1.48, 'kg', 2199],
    ]),
    makeReceipt('demo-r2', 'st-c', d(-2, 18), [
      ['p-dipirona', 'DIPIRONA 500MG C/10', 2, 'un', 890],
      ['p-sabonete', 'SABONETE MARCA S 85G', 4, 'un', 329],
    ]),
    makeReceipt('demo-r3', 'st-b', d(-1, 3), [
      ['p-arroz', 'ARROZ T1 MARCA X 5KG', 2, 'un', 2390],
      ['p-feijao', 'FEIJAO CAR MARCA Y 1KG', 3, 'un', 729],
      ['p-cafe', 'CAFE MARCA Z 500G', 2, 'un', 1749],
      ['p-detergente', 'DETERG MARCA D 500ML', 6, 'un', 249],
      ['p-refri', 'REFRI COLA MARCA R 2L', 3, 'un', 899],
    ], 500),
    makeReceipt('demo-r4', 'st-a', d(-1, 20), [
      ['p-leite', 'LEITE UHT INT MARCA L 1L', 6, 'un', 579],
      ['p-tomate', 'TOMATE KG', 0.92, 'kg', 899],
      ['p-banana', 'BANANA PRATA KG', 1.1, 'kg', 749],
      ['p-frango', 'PEITO FRANGO KG', 1.32, 'kg', 2299, 200],
    ]),
    makeReceipt('demo-r5', 'st-a', d(0, 2), [
      ['p-arroz', 'ARROZ BCO T1 MARCA X 5KG', 1, 'un', 2690],
      ['p-cafe', 'CAFE MARCA Z 500G', 1, 'un', 1990],
      ['p-leite', 'LEITE UHT INT MARCA L 1L', 6, 'un', 599],
      ['p-tomate', 'TOMATE KG', 1.05, 'kg', 949],
      ['p-detergente', 'DETERG MARCA D 500ML', 3, 'un', 279],
    ]),
    makeReceipt('demo-r6', 'st-b', d(0, 10), [
      ['p-feijao', 'FEIJAO CAR MARCA Y 1KG', 4, 'un', 749],
      ['p-frango', 'PEITO FRANGO KG', 2.05, 'kg', 1989],
      ['p-refri', 'REFRI COLA MARCA R 2L', 2, 'un', 919],
      ['p-sabonete', 'SABONETE MARCA S 85G', 6, 'un', 299],
    ]),
  ]
}
