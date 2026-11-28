/** Gera CSV compatível com Excel/Sheets em pt-BR (separador `;`, BOM UTF-8). */
export function toCsv(rows: (string | number)[][]): string {
  const escape = (v: string | number) => {
    const s = String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(escape).join(';')).join('\r\n')
}

/** Centavos → "1234,56" (sem símbolo, para planilhas). */
export const centsToDecimal = (c: number) => (c / 100).toFixed(2).replace('.', ',')

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
