/**
 * Interpreta a página oficial de consulta da NFC-e no padrão SVRS
 * (dfe-portal.svrs.rs.gov.br), usada pela SEFAZ-RS.
 *
 * Só extrai o que está na página. Campos ausentes ficam null e geram aviso.
 */
import type { Cents, MeasureUnit } from '../../types/domain'
import { onlyDigits, parseBrNumber } from '../text'
import { mapNfceUnit } from './units'

export interface NfceItem {
  name: string
  code?: string
  quantity: number
  unitRaw: string
  unit: MeasureUnit
  unitPrice: Cents
  total: Cents
}

export interface NfceData {
  storeName: string | null
  cnpj: string | null
  address: string | null
  /** Data de emissão ISO `YYYY-MM-DD`. */
  issuedAt: string | null
  accessKey: string | null
  items: NfceItem[]
  /** "Valor total R$" — soma dos itens antes de descontos. */
  grossTotal: Cents | null
  discount: Cents
  surcharge: Cents
  /** "Valor a pagar R$" — o que efetivamente foi pago. */
  amountToPay: Cents | null
  itemCount: number | null
  warnings: string[]
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()
/** Remove o rótulo antes de ":" — "Qtde.:0,344" → "0,344". */
const afterLabel = (s: string | null | undefined) => clean(s).replace(/^[^:]*:\s*/, '')
const toCents = (n: number | null) => (n === null ? null : Math.round(n * 100))

export function parseSvrsNfce(html: string, sourceUrl = ''): NfceData {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const warnings: string[] = []
  const bodyText = clean(doc.body?.textContent)

  // Emitente
  const storeName = clean(doc.querySelector('.txtTopo, #u20')?.textContent) || null
  const textBlocks = [...doc.querySelectorAll('.txtCenter .text, #conteudo .text, div.text')].map((e) => clean(e.textContent))
  const cnpjBlock = textBlocks.find((t) => /CNPJ/i.test(t)) ?? bodyText
  const cnpjMatch = /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/.exec(cnpjBlock)
  const cnpj = cnpjMatch ? cnpjMatch[0] : null
  const cnpjIndex = textBlocks.findIndex((t) => /CNPJ/i.test(t))
  const address = cnpjIndex >= 0 && textBlocks[cnpjIndex + 1] ? textBlocks[cnpjIndex + 1]!.replace(/(\s*,)+\s*$/, '').replace(/\s*,\s*,/g, ',') : null

  // Itens
  const items: NfceItem[] = []
  doc.querySelectorAll('#tabResult tr').forEach((tr, index) => {
    const nameEl = tr.querySelector('span.txtTit, span.txtTit2')
    if (!nameEl) return
    const name = clean(nameEl.textContent)
    const quantity = parseBrNumber(afterLabel(tr.querySelector('.Rqtd')?.textContent))
    const unitRaw = afterLabel(tr.querySelector('.RUN')?.textContent)
    const unitPrice = parseBrNumber(afterLabel(tr.querySelector('.RvlUnit')?.textContent))
    const total = parseBrNumber(clean(tr.querySelector('.valor')?.textContent))
    const code = onlyDigits(tr.querySelector('.RCod')?.textContent) || undefined
    if (!name || quantity === null || total === null) {
      warnings.push(`Item ${index + 1} com dados incompletos na página da SEFAZ.`)
      return
    }
    items.push({
      name,
      code,
      quantity,
      unitRaw,
      unit: mapNfceUnit(unitRaw),
      unitPrice: toCents(unitPrice) ?? Math.round((total * 100) / quantity),
      total: toCents(total)!,
    })
  })

  // Totais
  let grossTotal: Cents | null = null
  let discount: Cents = 0
  let surcharge: Cents = 0
  let amountToPay: Cents | null = null
  let itemCount: number | null = null
  doc.querySelectorAll('#totalNota label').forEach((label) => {
    const key = clean(label.textContent).toLowerCase()
    const value = parseBrNumber(label.parentElement?.querySelector('.totalNumb')?.textContent)
    if (value === null) return
    if (key.startsWith('qtd')) itemCount = value
    else if (key.startsWith('valor total')) grossTotal = toCents(value)
    else if (key.startsWith('desconto')) discount = toCents(value)!
    else if (key.startsWith('acr') || key.startsWith('outras')) surcharge += toCents(value)!
    else if (key.startsWith('valor a pagar')) amountToPay = toCents(value)
  })
  if (amountToPay === null && grossTotal !== null) amountToPay = grossTotal - discount + surcharge

  // Emissão e chave
  const emission = /Emiss(?:ão|ao)\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(bodyText)
  const issuedAt = emission ? `${emission[3]}-${emission[2]}-${emission[1]}` : null
  const keyFromPage = onlyDigits(doc.querySelector('.chave')?.textContent)
  const keyFromUrl = /[?&]p=(\d{44})/.exec(sourceUrl)?.[1]
  const keyFromText = /(?:\d{4}\s?){10}\d{4}/.exec(bodyText)?.[0]
  const accessKey = [keyFromPage, keyFromUrl, onlyDigits(keyFromText)].find((k) => k && k.length === 44) ?? null

  if (!storeName) warnings.push('Nome do estabelecimento não encontrado.')
  if (!issuedAt) warnings.push('Data de emissão não encontrada — informe a data da compra.')
  if (amountToPay === null) warnings.push('Valor total não encontrado — informe o valor pago.')
  if (itemCount !== null && itemCount !== items.length) {
    warnings.push(`A nota informa ${itemCount} itens, mas ${items.length} foram lidos.`)
  }
  if (surcharge > 0) warnings.push('A nota tem acréscimos; o valor pago já os inclui.')

  return { storeName, cnpj, address, issuedAt, accessKey, items, grossTotal, discount, surcharge, amountToPay, itemCount, warnings }
}

export type QrContent =
  | { kind: 'nfce-rs'; value: string }
  | { kind: 'other-state'; uf: string }
  | { kind: 'invalid' }

const RS_HOSTS = /^https?:\/\/(?:dfe-portal\.svrs\.rs\.gov\.br|(?:www\.)?sefaz\.rs\.gov\.br)(?:[/?#]|$)/i
const UF_BY_CODE: Record<string, string> = { '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF' }

/** Classifica o conteúdo lido do QR Code (ou digitado): URL da NFC-e do RS ou chave de acesso. */
export function classifyQrContent(raw: string): QrContent {
  const text = raw.trim()
  const digits = text.replace(/\s/g, '')
  const key = /^\d{44}$/.test(digits) ? digits : /[?&]p=(\d{44})/.exec(text)?.[1]
  if (/^https?:\/\//i.test(text)) {
    if (RS_HOSTS.test(text)) return { kind: 'nfce-rs', value: text }
    if (key && key.slice(0, 2) !== '43') return { kind: 'other-state', uf: UF_BY_CODE[key.slice(0, 2)] ?? '??' }
    return { kind: 'invalid' }
  }
  if (key) {
    if (key.slice(0, 2) !== '43') return { kind: 'other-state', uf: UF_BY_CODE[key.slice(0, 2)] ?? '??' }
    if (key.slice(20, 22) !== '65') return { kind: 'invalid' } // modelo 65 = NFC-e
    return { kind: 'nfce-rs', value: key }
  }
  return { kind: 'invalid' }
}
