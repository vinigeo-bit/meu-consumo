/**
 * Simulação mínima dos serviços do Google Apps Script para testar Code.gs no Node.
 * Cobre apenas o que o backend usa.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'

type Cell = string | number | Date
type FetchHandler = (url: string, opts: Record<string, unknown>) => { status: number; body?: string; headers?: Record<string, string> }

class FakeRange {
  constructor(private sheet: FakeSheet, private row: number, private col: number, private rows: number, private cols: number) {}
  getValues(): Cell[][] {
    return Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) => this.sheet.data[this.row - 1 + r]?.[this.col - 1 + c] ?? ''),
    )
  }
  setValues(values: Cell[][]) {
    values.forEach((rowVals, r) => {
      const target = (this.sheet.data[this.row - 1 + r] ??= [])
      rowVals.forEach((v, c) => (target[this.col - 1 + c] = v))
    })
    return this
  }
  setNumberFormat() { return this }
  setFontWeight() { return this }
}

export class FakeSheet {
  data: Cell[][] = []
  constructor(public name: string) {}
  getLastRow() { return this.data.length }
  getRange(row: number, col: number, rows = 1, cols = 1) { return new FakeRange(this, row, col, rows, cols) }
  setFrozenRows() {}
  deleteRows(start: number, count: number) { this.data.splice(start - 1, count) }
}

export function loadBackend(fetchHandler?: FetchHandler) {
  const sheets = new Map<string, FakeSheet>()
  const props = new Map<string, string>()
  const fetchCalls: string[] = []
  const ss = {
    getSheetByName: (n: string) => sheets.get(n) ?? null,
    insertSheet: (n: string) => { const s = new FakeSheet(n); sheets.set(n, s); return s },
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const context = vm.createContext({
    console: { error: () => {}, log: () => {} },
    Logger: { log: () => {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props.get(k) ?? null, setProperty: (k: string, v: string) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: { createTextOutput: (s: string) => ({ setMimeType: () => ({ text: s }) }), MimeType: { JSON: 'json' } },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d: Date, _tz: string, fmt: string) => {
        if (fmt !== 'yyyy-MM-dd') throw new Error('formato não simulado: ' + fmt)
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      },
    },
    UrlFetchApp: {
      fetch: (url: string, opts: Record<string, unknown>) => {
        fetchCalls.push(url)
        if (!fetchHandler) throw new Error('sem rede no teste')
        const r = fetchHandler(url, opts)
        return { getResponseCode: () => r.status, getHeaders: () => r.headers ?? {}, getContentText: () => r.body ?? '' }
      },
    },
  })
  vm.runInContext(readFileSync(join(__dirname, '..', 'Code.gs'), 'utf8'), context)

  const call = (action: string, payload: unknown, token?: string) => {
    const out = context.doPost({ postData: { contents: JSON.stringify({ token: token ?? props.get('APP_TOKEN'), action, payload }) } })
    return JSON.parse(out.text)
  }
  return { context, sheets, props, call, fetchCalls, setup: () => context.setup() as string }
}
