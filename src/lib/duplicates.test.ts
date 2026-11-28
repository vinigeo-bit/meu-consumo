import { findPossibleDuplicates } from './duplicates'
import { buildDemoReceipts } from '../data/demo'

describe('findPossibleDuplicates', () => {
  const existing = buildDemoReceipts(new Date(2026, 10, 27))
  it('detecta mesma loja, data e total', () => {
    const r = existing[0]!
    expect(findPossibleDuplicates({ storeId: r.storeId, purchasedAt: r.purchasedAt, total: r.total }, existing)).toHaveLength(1)
  })
  it('não acusa a própria nota nem notas diferentes', () => {
    const r = existing[0]!
    expect(findPossibleDuplicates(r, existing)).toHaveLength(0)
    expect(findPossibleDuplicates({ ...r, id: 'x', total: r.total + 1 }, existing)).toHaveLength(0)
  })
})
