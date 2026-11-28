import { useMemo, useState } from 'react'
import { ChevronDown, Search, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { PriceLine, STORE_COLORS, type PriceSeriesPoint } from '../../components/charts/PriceLine'
import { useAppData, useLookups } from '../../services/DataContext'
import { compareStores, lowestPrice, priceTrend } from '../../lib/prices'
import { formatBRL } from '../../lib/money'
import { formatDate } from '../../lib/date'
import { BASE_UNIT_LABEL } from '../../lib/units'
import type { PricePoint } from '../../types/domain'

function seriesFor(history: PricePoint[], productId: string) {
  const pts = history.filter((p) => p.productId === productId)
  const storeIds = [...new Set(pts.map((p) => p.storeId))]
  const byDate = new Map<string, PriceSeriesPoint>()
  for (const p of pts) {
    const row = byDate.get(p.date) ?? { date: p.date }
    row[p.storeId] = p.normalizedPrice
    byDate.set(p.date, row)
  }
  return { storeIds, data: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)) }
}

export function PricesPage() {
  const { products, priceHistory } = useAppData()
  const lookup = useLookups()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const tracked = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return products
      .filter((p) => priceHistory.some((h) => h.productId === p.id))
      .filter((p) => !q || `${p.canonicalName} ${p.brand ?? ''}`.toLocaleLowerCase('pt-BR').includes(q))
  }, [products, priceHistory, query])

  return (
    <div>
      <PageHeader title="Preços" subtitle="Comparação por kg, litro ou unidade" />
      <label className="relative mb-4 block">
        <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar produto"
          className="h-12 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
        />
      </label>

      {tracked.length === 0 && <EmptyState title="Nenhum produto encontrado" />}

      <div className="space-y-3">
        {tracked.map((p) => {
          const best = lowestPrice(priceHistory, p.id)!
          const trend = priceTrend(priceHistory, p.id)
          const unit = BASE_UNIT_LABEL[best.baseUnit]
          const isOpen = open === p.id
          return (
            <Card key={p.id} className="p-0">
              <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{p.canonicalName}</p>
                  <p className="text-xs text-slate-500">
                    {[p.brand, p.packageSize && p.packageUnit ? `${p.packageSize} ${p.packageUnit}` : 'a granel'].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular font-semibold text-brand-700">{formatBRL(best.normalizedPrice)}<span className="text-xs font-normal text-slate-500">{unit}</span></p>
                  {trend !== null && (
                    <p className={`tabular flex items-center justify-end gap-0.5 text-xs ${trend > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                      {trend > 0 ? <TrendingUp size={12} aria-hidden /> : <TrendingDown size={12} aria-hidden />}
                      {trend > 0 ? '+' : ''}{trend.toFixed(1).replace('.', ',')}%
                    </p>
                  )}
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {isOpen && <ProductDetail productId={p.id} unit={unit} lookupStore={(id) => lookup.store(id)?.name ?? '—'} history={priceHistory} />}
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function ProductDetail({ productId, unit, history, lookupStore }: { productId: string; unit: string; history: PricePoint[]; lookupStore: (id: string) => string }) {
  const comparison = compareStores(history, productId)
  const best = lowestPrice(history, productId)!
  const { storeIds, data } = seriesFor(history, productId)
  return (
    <div className="space-y-4 border-t border-slate-100 p-4">
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        <Trophy size={16} aria-hidden />
        <span>Menor preço: <strong className="tabular">{formatBRL(best.normalizedPrice)}{unit}</strong> em {lookupStore(best.storeId)} ({formatDate(best.date)})</span>
      </div>
      <PriceLine data={data} unitLabel={unit} series={storeIds.map((id, i) => ({ key: id, name: lookupStore(id), color: STORE_COLORS[i % STORE_COLORS.length]! }))} />
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500"><th className="pb-1 font-medium">Estabelecimento</th><th className="pb-1 text-right font-medium">Último</th><th className="pb-1 text-right font-medium">Menor</th></tr></thead>
        <tbody>
          {comparison.map((c, i) => (
            <tr key={c.storeId} className="border-t border-slate-100">
              <td className="py-2">{lookupStore(c.storeId)} {i === 0 && comparison.length > 1 && <Badge tone="success">mais barato</Badge>}</td>
              <td className="tabular py-2 pl-3 text-right whitespace-nowrap">{formatBRL(c.latest.normalizedPrice)}</td>
              <td className="tabular py-2 pl-3 text-right whitespace-nowrap text-slate-500">{formatBRL(c.min.normalizedPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-slate-400">Preços normalizados {unit}, já descontadas promoções do item.</p>
    </div>
  )
}
