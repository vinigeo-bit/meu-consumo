import { monthlyTotals, topProducts, totalForMonth, totalsByCategory } from './analytics'
import { buildDemoReceipts } from '../data/demo'
import { addMonths } from './date'
import { checkReceiptTotals } from './receiptValidation'

const today = new Date(2026, 10, 27)
const receipts = buildDemoReceipts(today)

describe('analytics', () => {
  it('soma categorias igual ao total do mês (rateio do desconto)', () => {
    const key = addMonths('2026-11', -1)
    const cats = totalsByCategory(receipts, [key]).reduce((a, b) => a + b.total, 0)
    expect(Math.abs(cats - totalForMonth(receipts, key))).toBeLessThanOrEqual(2)
  })
  it('inclui meses sem compras', () => {
    const m = monthlyTotals(receipts, '2026-11', 6)
    expect(m).toHaveLength(6)
    expect(m[0]).toEqual({ key: '2026-06', total: 0 })
  })
  it('ordena produtos mais comprados', () => {
    expect(topProducts(receipts)[0]!.purchases).toBeGreaterThanOrEqual(3)
  })
  it('dados de demonstração são consistentes e marcados', () => {
    for (const r of receipts) {
      expect(r.source).toBe('demo')
      expect(checkReceiptTotals(r.items, r.total, r.discount).ok).toBe(true)
    }
  })
})
