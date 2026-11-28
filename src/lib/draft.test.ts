import { draftDuplicates, draftErrors, draftToSavePayload, draftTotalsCheck, nfceToDraft, type Catalog } from './draft'
import { parseSvrsNfce } from './nfce/parseSvrs'
import { SVRS_FIXTURE_HTML, FIXTURE_KEY } from './nfce/fixture'
import { DEFAULT_CATEGORIES } from '../data/categories'
import { guessCategory } from './categorize'

const nfce = parseSvrsNfce(SVRS_FIXTURE_HTML)
const empty: Catalog = { receipts: [], stores: [], products: [], categories: DEFAULT_CATEGORIES }

describe('nfceToDraft', () => {
  it('monta o rascunho com categorias sugeridas e embalagem do nome', () => {
    const d = nfceToDraft(nfce, empty)
    expect(d).toMatchObject({ storeName: 'Mercado exemplo teste ltda', purchasedAt: '2026-11-03', total: 7000, discount: 362, accessKey: FIXTURE_KEY })
    expect(d.items[0]).toMatchObject({ name: 'Arroz branco t1 marca x', packageSize: 5, packageUnit: 'kg', categoryId: 'cat-mercearia' })
    expect(d.items[1]).toMatchObject({ unit: 'kg', packageSize: null, categoryId: 'cat-laticinios' })
    expect(d.items[2]).toMatchObject({ packageSize: 500, packageUnit: 'ml', categoryId: 'cat-limpeza' })
    expect(draftTotalsCheck(d).ok).toBe(true)
    expect(draftErrors(d)).toEqual([])
  })

  it('não inventa a data quando a nota não informa', () => {
    const d = nfceToDraft({ ...nfce, issuedAt: null }, empty)
    expect(d.purchasedAt).toBe('')
    expect(draftErrors(d)).toContain('Informe a data da compra.')
  })

  it('reconhece produto e loja já cadastrados e reaproveita a categoria escolhida', () => {
    const first = draftToSavePayload(nfceToDraft(nfce, empty), empty)
    first.receipt.items[1]!.categoryId = 'cat-padaria' // usuário corrigiu a categoria
    const catalog: Catalog = { ...empty, receipts: [first.receipt], stores: [first.store], products: first.products }
    const d = nfceToDraft(nfce, catalog)
    expect(d.storeId).toBe(first.store.id)
    expect(d.items[0]!.productId).toBe(first.products[0]!.id)
    expect(d.items[1]!.categoryId).toBe('cat-padaria')
    expect(draftDuplicates(d, catalog)).toHaveLength(1) // mesma chave de acesso

    const second = draftToSavePayload({ ...d, accessKey: '' }, catalog)
    expect(second.store.id).toBe(first.store.id)
    expect(second.products.map((p) => p.id).sort()).toEqual(first.products.map((p) => p.id).sort())
    expect(second.receipt.id).not.toBe(first.receipt.id)
  })
})

describe('draftToSavePayload', () => {
  it('gera nota, produtos e histórico de preços normalizado', () => {
    const p = draftToSavePayload(nfceToDraft(nfce, empty), empty)
    expect(p.receipt).toMatchObject({ total: 7000, discount: 362, accessKey: FIXTURE_KEY, source: 'real' })
    expect(p.receipt.items).toHaveLength(3)
    expect(p.products).toHaveLength(3)
    const arroz = p.priceHistory.find((h) => h.unitPrice === 2490)!
    expect(arroz).toMatchObject({ normalizedPrice: 498, baseUnit: 'kg' })
    const queijo = p.priceHistory.find((h) => h.baseUnit === 'kg' && h.unitPrice !== 2490)!
    expect(queijo.normalizedPrice).toBe(4491) // 15,45 / 0,344 kg
  })

  it('itens iguais na mesma nota usam o mesmo produto', () => {
    const d = nfceToDraft(nfce, empty)
    d.items.push({ ...d.items[0]!, key: 'x' })
    const p = draftToSavePayload(d, empty)
    expect(p.products).toHaveLength(3)
    expect(p.receipt.items[0]!.productId).toBe(p.receipt.items[3]!.productId)
  })

  it('recusa rascunho incompleto', () => {
    expect(() => draftToSavePayload({ ...nfceToDraft(nfce, empty), storeName: ' ' }, empty)).toThrow(/estabelecimento/)
  })
})

describe('guessCategory', () => {
  it('sugere por palavra-chave', () => {
    expect(guessCategory('PAO FRANCES KG')).toBe('cat-padaria')
    expect(guessCategory('CERV LATA 350ML')).toBe('cat-bebidas')
    expect(guessCategory('XYZ 123')).toBeNull()
  })
})
