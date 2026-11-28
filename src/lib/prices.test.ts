import { buildPriceHistory, compareStores, lowestPrice } from './prices'
import { buildDemoReceipts, demoProducts } from '../data/demo'

const history = buildPriceHistory(buildDemoReceipts(new Date(2026, 10, 27)), demoProducts)

describe('prices', () => {
  it('normaliza arroz de 5 kg para preço por kg', () => {
    const p = history.find((h) => h.productId === 'p-arroz')!
    expect(p.baseUnit).toBe('kg')
    expect(p.normalizedPrice).toBe(518)
  })
  it('produto a granel usa o preço por kg da nota, descontado', () => {
    const frango = history.filter((h) => h.productId === 'p-frango')
    expect(frango.every((f) => f.baseUnit === 'kg')).toBe(true)
  })
  it('identifica menor preço e compara lojas', () => {
    expect(lowestPrice(history, 'p-arroz')!.storeId).toBe('st-b')
    const cmp = compareStores(history, 'p-arroz')
    expect(cmp.map((c) => c.storeId)).toEqual(['st-b', 'st-a'])
  })
})
