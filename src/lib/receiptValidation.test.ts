import { checkReceiptTotals } from './receiptValidation'

const item = (id: string, quantity: number, unitPrice: number, total: number, discount = 0) => ({ id, quantity, unitPrice, discount, total })

describe('checkReceiptTotals', () => {
  it('aprova nota cuja soma bate com o total', () => {
    const r = checkReceiptTotals([item('a', 2, 500, 1000), item('b', 1.235, 699, 863)], 1863)
    expect(r.ok).toBe(true)
    expect(r.difference).toBe(0)
  })
  it('considera desconto do item e da nota', () => {
    const r = checkReceiptTotals([item('a', 1, 1000, 800, 200)], 700, 100)
    expect(r.ok).toBe(true)
  })
  it('sinaliza divergência no total', () => {
    const r = checkReceiptTotals([item('a', 1, 1000, 1000)], 1200)
    expect(r.ok).toBe(false)
    expect(r.difference).toBe(200)
  })
  it('sinaliza item com conta errada (ex.: OCR leu preço errado)', () => {
    const r = checkReceiptTotals([item('a', 3, 199, 897)], 897)
    expect(r.ok).toBe(false)
    expect(r.itemIssues[0]).toMatchObject({ itemId: 'a', expected: 597 })
  })
})
