import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { MonthlyBars } from '../../components/charts/MonthlyBars'
import { useAppData, useLookups } from '../../services/DataContext'
import { monthlyTotals, topProducts, totalsByCategory, totalsByStore } from '../../lib/analytics'
import { formatMonthShort, toIsoDate } from '../../lib/date'
import { formatBRL } from '../../lib/money'
import { centsToDecimal, downloadText, toCsv } from '../../lib/csv'

const PERIODS = [3, 6, 12] as const

function HBar({ label, value, max, color = '#0f766e', right }: { label: string; value: number; max: number; color?: string; right: string }) {
  return (
    <li>
      <div className="flex justify-between text-sm"><span className="truncate">{label}</span><span className="tabular text-slate-600">{right}</span></div>
      <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} /></div>
    </li>
  )
}

export function ReportsPage() {
  const { receipts, isDemo } = useAppData()
  const lookup = useLookups()
  const [months, setMonths] = useState<(typeof PERIODS)[number]>(6)

  const current = toIsoDate(new Date()).slice(0, 7)
  const monthly = useMemo(() => monthlyTotals(receipts, current, months), [receipts, current, months])
  const keys = monthly.map((m) => m.key)
  const byCat = totalsByCategory(receipts, keys)
  const byStore = totalsByStore(receipts, keys)
  const top = topProducts(receipts, keys, 8)
  const periodTotal = monthly.reduce((a, m) => a + m.total, 0)

  function exportCsv() {
    const rows: (string | number)[][] = [['nota_id', 'data', 'estabelecimento', 'produto', 'texto_nota', 'quantidade', 'unidade', 'preco_unitario', 'desconto', 'total_item', 'categoria']]
    for (const r of receipts) {
      if (!keys.includes(r.purchasedAt.slice(0, 7))) continue
      for (const i of r.items) {
        rows.push([r.id, r.purchasedAt, lookup.store(r.storeId)?.name ?? '', i.productId ? lookup.product(i.productId)?.canonicalName ?? '' : '', i.rawName, String(i.quantity).replace('.', ','), i.unit, centsToDecimal(i.unitPrice), centsToDecimal(i.discount), centsToDecimal(i.total), lookup.category(i.categoryId)?.name ?? ''])
      }
    }
    downloadText(`meu-consumo-${isDemo ? 'DEMONSTRACAO-' : ''}${current}.csv`, toCsv(rows))
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Relatórios" subtitle={`Total no período: ${formatBRL(periodTotal)}`} />

      <div role="tablist" aria-label="Período" className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1">
        {PERIODS.map((p) => (
          <button key={p} role="tab" aria-selected={months === p} onClick={() => setMonths(p)}
            className={`h-9 rounded-lg text-sm font-medium transition ${months === p ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
            {p} meses
          </button>
        ))}
      </div>

      <Card>
        <CardTitle>Gastos por mês</CardTitle>
        <MonthlyBars data={monthly.map((m) => ({ label: formatMonthShort(m.key), total: m.total }))} />
      </Card>

      <Card>
        <CardTitle>Por categoria</CardTitle>
        <ul className="space-y-3">
          {byCat.map((b) => { const c = lookup.category(b.key); return <HBar key={b.key} label={c?.name ?? '—'} value={b.total} max={byCat[0]?.total ?? 0} color={c?.color} right={formatBRL(b.total)} /> })}
        </ul>
      </Card>

      <Card>
        <CardTitle>Por estabelecimento</CardTitle>
        <ul className="space-y-3">
          {byStore.map((b) => <HBar key={b.key} label={`${lookup.store(b.key)?.name ?? '—'} (${b.count})`} value={b.total} max={byStore[0]?.total ?? 0} right={formatBRL(b.total)} />)}
        </ul>
      </Card>

      <Card>
        <CardTitle>Produtos mais comprados</CardTitle>
        <ol className="space-y-2 text-sm">
          {top.map((t, i) => (
            <li key={t.productId} className="flex items-center gap-3">
              <span className="tabular w-5 text-slate-400">{i + 1}</span>
              <span className="flex-1 truncate">{lookup.product(t.productId)?.canonicalName}</span>
              <span className="text-xs text-slate-500">{t.purchases}×</span>
              <span className="tabular w-24 text-right">{formatBRL(t.total)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-slate-400">A evolução de preço de cada produto está na aba Preços.</p>
      </Card>

      <Button variant="secondary" size="lg" className="w-full" onClick={exportCsv}>
        <Download size={20} aria-hidden /> Exportar CSV do período
      </Button>
    </div>
  )
}
