import type { Cents, ReceiptItem } from '../types/domain'
import { multiplyCents, sumCents } from './money'

export interface ItemIssue {
  itemId: string
  expected: Cents
  actual: Cents
}

export interface TotalsCheck {
  itemsSum: Cents
  expectedTotal: Cents
  declaredTotal: Cents
  difference: Cents
  ok: boolean
  itemIssues: ItemIssue[]
}

/**
 * Confere se (soma dos itens − desconto da nota) bate com o total impresso.
 * Também confere cada item: quantidade × preço unitário − desconto ≈ total do item.
 * A tolerância padrão (1 centavo por item) cobre arredondamentos de produtos pesados.
 */
export function checkReceiptTotals(
  items: Pick<ReceiptItem, 'id' | 'quantity' | 'unitPrice' | 'discount' | 'total'>[],
  declaredTotal: Cents,
  receiptDiscount: Cents = 0,
  tolerancePerItem: Cents = 1,
): TotalsCheck {
  const itemIssues: ItemIssue[] = []
  for (const item of items) {
    const expected = multiplyCents(item.unitPrice, item.quantity) - item.discount
    if (Math.abs(expected - item.total) > tolerancePerItem) {
      itemIssues.push({ itemId: item.id, expected, actual: item.total })
    }
  }
  const itemsSum = sumCents(items.map((i) => i.total))
  const expectedTotal = itemsSum - receiptDiscount
  const difference = declaredTotal - expectedTotal
  const tolerance = Math.max(1, tolerancePerItem * items.length)
  return {
    itemsSum,
    expectedTotal,
    declaredTotal,
    difference,
    ok: Math.abs(difference) <= tolerance && itemIssues.length === 0,
    itemIssues,
  }
}
