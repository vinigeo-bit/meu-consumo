import { classifyQrContent, parseSvrsNfce } from './parseSvrs'
import { FIXTURE_KEY, SVRS_FIXTURE_HTML } from './fixture'
import { mapNfceUnit } from './units'
import { checkReceiptTotals } from '../receiptValidation'

describe('parseSvrsNfce', () => {
  const nfce = parseSvrsNfce(SVRS_FIXTURE_HTML)

  it('lê emitente, data e chave', () => {
    expect(nfce.storeName).toBe('MERCADO EXEMPLO TESTE LTDA')
    expect(nfce.cnpj).toBe('00.000.000/0001-91')
    expect(nfce.address).toBe('RUA DE TESTE, 100, CENTRO, PORTO ALEGRE, RS')
    expect(nfce.issuedAt).toBe('2026-11-03')
    expect(nfce.accessKey).toBe(FIXTURE_KEY)
  })

  it('lê itens com quantidade decimal, unidade e preços em centavos', () => {
    expect(nfce.items).toHaveLength(3)
    expect(nfce.items[0]).toEqual({ name: 'ARROZ BRANCO T1 MARCA X 5KG', code: '7890000000011', quantity: 2, unitRaw: 'UN', unit: 'un', unitPrice: 2490, total: 4980 })
    expect(nfce.items[1]).toMatchObject({ quantity: 0.344, unit: 'kg', unitPrice: 4490, total: 1545 })
  })

  it('lê totais e desconto, e a soma confere', () => {
    expect(nfce).toMatchObject({ grossTotal: 7362, discount: 362, amountToPay: 7000, itemCount: 3, surcharge: 0 })
    expect(nfce.warnings).toEqual([])
    const items = nfce.items.map((i, n) => ({ id: String(n), quantity: i.quantity, unitPrice: i.unitPrice, discount: 0, total: i.total }))
    expect(checkReceiptTotals(items, nfce.amountToPay!, nfce.discount).ok).toBe(true)
  })

  it('não inventa dados quando a página vem incompleta', () => {
    const r = parseSvrsNfce('<html><body><table id="tabResult"></table></body></html>')
    expect(r).toMatchObject({ storeName: null, issuedAt: null, amountToPay: null, accessKey: null, items: [] })
    expect(r.warnings.length).toBeGreaterThanOrEqual(3)
  })

  it('usa a chave da URL quando a página não a mostra', () => {
    const html = SVRS_FIXTURE_HTML.replace(/<span class="chave">.*?<\/span>/, '')
    expect(parseSvrsNfce(html, `https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=${FIXTURE_KEY}%7C2`).accessKey).toBe(FIXTURE_KEY)
  })
})

describe('classifyQrContent', () => {
  it('reconhece QR Code e chave do RS', () => {
    expect(classifyQrContent(`https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${FIXTURE_KEY}|2|1|1|ABC`).kind).toBe('nfce-rs')
    expect(classifyQrContent(`https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=${FIXTURE_KEY}`).kind).toBe('nfce-rs')
    expect(classifyQrContent(FIXTURE_KEY.replace(/(\d{4})/g, '$1 '))).toEqual({ kind: 'nfce-rs', value: FIXTURE_KEY })
  })
  it('identifica nota de outro estado e conteúdo inválido', () => {
    expect(classifyQrContent('35' + FIXTURE_KEY.slice(2))).toEqual({ kind: 'other-state', uf: 'SP' })
    expect(classifyQrContent('https://www.nfce.fazenda.sp.gov.br/qrcode?p=35' + FIXTURE_KEY.slice(2))).toEqual({ kind: 'other-state', uf: 'SP' })
    expect(classifyQrContent('https://example.com')).toEqual({ kind: 'invalid' })
    expect(classifyQrContent('texto qualquer')).toEqual({ kind: 'invalid' })
  })
})

describe('mapNfceUnit', () => {
  it('converte unidades comerciais', () => {
    expect(mapNfceUnit('KG')).toBe('kg')
    expect(mapNfceUnit('LT')).toBe('l')
    expect(mapNfceUnit('PCT')).toBe('un')
  })
})
