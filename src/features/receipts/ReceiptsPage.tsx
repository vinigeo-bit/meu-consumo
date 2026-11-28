import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, CloudOff } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { useAppData, useLookups } from '../../services/DataContext'
import { formatDate, formatMonthLong, monthKey } from '../../lib/date'
import { formatBRL } from '../../lib/money'

export function ReceiptsPage() {
  const { receipts } = useAppData()
  const lookup = useLookups()
  const deleted = (useLocation().state as { deleted?: boolean } | null)?.deleted
  const sorted = [...receipts].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))
  const groups = new Map<string, typeof sorted>()
  for (const r of sorted) {
    const k = monthKey(r.purchasedAt)
    groups.set(k, [...(groups.get(k) ?? []), r])
  }

  return (
    <div>
      <PageHeader title="Notas" subtitle={`${receipts.length} notas registradas`} />
      {deleted && <div role="status" className="mb-4 rounded-2xl bg-slate-100 p-3 text-sm text-slate-700">Nota excluída.</div>}
      {receipts.length === 0 && <EmptyState title="Nenhuma nota ainda" />}
      <div className="space-y-5">
        {[...groups.entries()].map(([k, list]) => (
          <section key={k}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="text-sm font-semibold text-slate-600">{formatMonthLong(k)}</h2>
              <span className="tabular text-sm text-slate-500">{formatBRL(list.reduce((a, r) => a + r.total, 0))}</span>
            </div>
            <Card className="p-0">
              <ul className="divide-y divide-slate-100">
                {list.map((r) => (
                  <li key={r.id}>
                    <Link to={`/notas/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{lookup.store(r.storeId)?.name}</p>
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          {formatDate(r.purchasedAt)} · {r.items.length} itens
                          {r.status === 'pending_review' && <Badge tone="warning">Revisar</Badge>}
                          {r.syncStatus !== 'synced' && <CloudOff size={12} aria-label="Não sincronizada" />}
                        </p>
                      </div>
                      <span className="tabular font-semibold">{formatBRL(r.total)}</span>
                      <ChevronRight size={16} className="text-slate-400" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))}
      </div>
    </div>
  )
}
