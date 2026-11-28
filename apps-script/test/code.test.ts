// @vitest-environment node
import { loadBackend } from './gasHarness'

const KEY = '43261187558037002080650240003941799006082750'

function receiptPayload(overrides: Record<string, unknown> = {}) {
  return {
    store: { id: 'st-1', name: 'Mercado Teste', cnpj: '00.000.000/0001-00' },
    products: [{ id: 'p-1', canonicalName: 'Arroz branco', packageSize: 5, packageUnit: 'kg', categoryId: 'cat-mercearia', key: 'arroz branco||5|kg' }],
    receipt: {
      id: 'r-1', storeId: 'st-1', purchasedAt: '2026-11-03', total: 2390, discount: 100, accessKey: KEY,
      items: [{ id: 'i-1', productId: 'p-1', rawName: 'ARROZ 5KG', quantity: 1, unit: 'un', unitPrice: 2490, discount: 0, total: 2490, categoryId: 'cat-mercearia' }],
    },
    priceHistory: [{ itemId: 'i-1', productId: 'p-1', storeId: 'st-1', date: '2026-11-03', unitPrice: 2490, normalizedPrice: 498, baseUnit: 'kg' }],
    ...overrides,
  }
}

describe('Code.gs', () => {
  it('setup cria as abas, categorias e o código de acesso', () => {
    const b = loadBackend()
    const token = b.setup()
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    expect([...b.sheets.keys()]).toEqual(expect.arrayContaining(['Compras', 'Itens', 'Produtos', 'Estabelecimentos', 'Categorias', 'Histórico de preços']))
    expect(b.sheets.get('Categorias')!.getLastRow()).toBe(13)
    expect(b.setup()).toBe(token) // idempotente
  })

  it('recusa código de acesso errado', () => {
    const b = loadBackend()
    b.setup()
    expect(b.call('ping', {}, 'errado').error.code).toBe('UNAUTHORIZED')
    expect(b.call('ping', {}).ok).toBe(true)
  })

  it('grava a nota, relê os mesmos valores e não duplica em reenvio', () => {
    const b = loadBackend()
    b.setup()
    expect(b.call('saveReceipt', receiptPayload()).data).toEqual({ id: 'r-1', created: true })
    expect(b.call('saveReceipt', receiptPayload()).data).toEqual({ id: 'r-1', created: false })
    expect(b.sheets.get('Compras')!.getLastRow()).toBe(2)
    expect(b.sheets.get('Itens')!.getLastRow()).toBe(2)
    expect(b.sheets.get('Histórico de preços')!.getLastRow()).toBe(2)
    // planilha guarda reais e data de verdade
    const row = b.sheets.get('Compras')!.data[1]!
    expect(row[4]).toBe(23.9)
    expect(Object.prototype.toString.call(row[1])).toBe('[object Date]')

    const data = b.call('getData', {}).data
    expect(data.receipts).toHaveLength(1)
    expect(data.receipts[0]).toMatchObject({ id: 'r-1', purchasedAt: '2026-11-03', total: 2390, discount: 100, accessKey: KEY, source: 'real' })
    expect(data.receipts[0].items[0]).toMatchObject({ unitPrice: 2490, quantity: 1, unit: 'un', productId: 'p-1' })
    expect(data.products[0]).toMatchObject({ canonicalName: 'Arroz branco', packageSize: 5, packageUnit: 'kg' })
    expect(data.stores[0]).toMatchObject({ name: 'Mercado Teste' })
  })

  it('bloqueia nota com mesma chave de acesso, salvo confirmação', () => {
    const b = loadBackend()
    b.setup()
    b.call('saveReceipt', receiptPayload())
    const other = receiptPayload()
    other.receipt = { ...other.receipt, id: 'r-2', items: [{ ...other.receipt.items[0]!, id: 'i-2' }] }
    const res = b.call('saveReceipt', other)
    expect(res.error.code).toBe('DUPLICATE')
    expect(b.call('saveReceipt', { ...other, force: true }).ok).toBe(true)
  })

  it('valida os dados recebidos', () => {
    const b = loadBackend()
    b.setup()
    const bad = receiptPayload()
    bad.receipt = { ...bad.receipt, total: 23.9 }
    expect(b.call('saveReceipt', bad).error.code).toBe('INVALID')
  })

  it('aceita só portais oficiais do RS e codifica o |', () => {
    const b = loadBackend()
    const n = b.context.normalizeNfceUrl_ as (s: string) => string
    expect(n(KEY)).toBe('https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=' + KEY)
    expect(n(`http://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${KEY}|2|1|1|ABC`)).toBe(`https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${KEY}%7C2%7C1%7C1%7CABC`)
    expect(() => n('https://example.com/?p=1')).toThrow(/Rio Grande do Sul/)
    expect(() => n('https://dfe-portal.svrs.rs.gov.br.evil.com/x')).toThrow()
  })

  it('segue redirecionamento e iframe somente para hosts permitidos', () => {
    const b = loadBackend((url) => {
      if (url.endsWith('/NFCE/frame.aspx')) return { status: 200, body: `<iframe src="https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=${KEY}|2"></iframe>` }
      if (url.startsWith('https://www.sefaz.rs.gov.br/')) return { status: 302, headers: { Location: '/NFCE/frame.aspx' } }
      return { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<table id="tabResult"></table>' }
    })
    b.setup()
    const res = b.call('fetchNfce', { url: `https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${KEY}|2|1|1|X` })
    expect(res.ok).toBe(true)
    expect(res.data.url).toBe(`https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=${KEY}%7C2`)
    expect(b.fetchCalls).toHaveLength(3)
  })

  it('não segue redirecionamento para fora da SEFAZ', () => {
    const b = loadBackend(() => ({ status: 302, headers: { location: 'https://example.com/' } }))
    b.setup()
    expect(b.call('fetchNfce', { url: KEY }).error.code).toBe('NFCE_UNSUPPORTED')
  })

  it('informa quando a SEFAZ não devolve os itens', () => {
    const b = loadBackend(() => ({ status: 200, body: '<p>Nota não encontrada</p>' }))
    b.setup()
    expect(b.call('fetchNfce', { url: KEY }).error.code).toBe('NFCE_NOT_FOUND')
  })
})
