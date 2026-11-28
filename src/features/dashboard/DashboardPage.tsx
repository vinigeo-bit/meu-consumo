import { Link, useNavigate } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, ChevronRight, QrCode, Settings } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Stat } from '../../components/ui/Stat'
import { EmptyState } from '../../components/ui/EmptyState'
import { CategoryDonut } from '../../components/charts/CategoryDonut'
import { useAppData, useLookups } from '../../services/DataContext'
import { addMonths, formatDate, formatMonthLong, monthKey, toIsoDate } from '../../lib/date'
import { formatBRL, percentChange } from '../../lib/money'
import { totalForMonth, totalsByCategory } from '../../lib/analytics'

export function DashboardPage() {
  const { receipts } = useAppData()
  const lookup = useLookups()
  const navigate = useNavigate()

  const current = toIsoDate(new Date()).slice(0, 7)
  const previous = addMonths(current, -1)
  const monthTotal = totalForMonth(receipts, current)
  const prevTotal = totalForMonth(receipts, previous)
  const change = percentChange(monthTotal, prevTotal)
  const monthReceipts = receipts.filter((r) => monthKey(r.purchasedAt) === current)
  const byCategory = totalsByCategory(receipts, [current]).map((b) => {
    const c = lookup.category(b.key)
    return { name: c?.name ?? 'Sem categoria', value: b.total, color: c?.color ?? '#94a3b8' }
  })
  const recent = [...receipts].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt)).slice(0, 4)

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-700">MEU CONSUMO</p>
          <h1 className="mt-1 text-2xl font-bold">{formatMonthLong(current)}</h1>
        </div>
        <Link to="/ajustes" aria-label="Ajustes" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><Settings size={22} /></Link>
      </header>

      <Card className="bg-gradient-to-br from-brand-700 to-brand-800 border-none text-white">
        <p className="text-sm text-brand-100">Total gasto no mês</p>
        <p className="tabular mt-1 text-4xl font-bold">{formatBRL(monthTotal)}</p>
        <div className="mt-3 flex items-center gap-2 text-sm text-brand-50">
          {change === null ? (
            <span>Sem dados do mês anterior para comparar</span>
          ) : (
            <>
              {change > 0 ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownRight size={16} aria-hidden />}
              <span>
                {Math.abs(change).toFixed(1).replace('.', ',')}% {change > 0 ? 'acima' : 'abaixo'} de{' '}
                {formatMonthLong(previous).split(' ')[0]!.toLowerCase()} ({formatBRL(prevTotal)})
              </span>
            </>
          )}
        </div>
      </Card>

      <Button size="lg" className="w-full" onClick={() => navigate('/capturar')}>
        <QrCode size={22} aria-hidden /> Ler nota fiscal
      </Button>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <Stat label="Notas no mês" value={monthReceipts.length} hint={<span className="text-slate-500">{receipts.length} no total</span>} />
        </Card>
        <Card>
          <Stat
            label="Ticket médio"
            value={formatBRL(monthReceipts.length ? Math.round(monthTotal / monthReceipts.length) : 0)}
            hint={<span className="text-slate-500">por nota</span>}
          />
        </Card>
      </div>

      <Card>
        <CardTitle>Gastos por categoria</CardTitle>
        {byCategory.length ? <CategoryDonut data={byCategory} /> : <EmptyState title="Nenhuma compra neste mês" />}
      </Card>

      <Card>
        <CardTitle action={<Link to="/notas" className="text-sm font-medium text-brand-700">Ver todas</Link>}>Últimas notas</CardTitle>
        {recent.length === 0 ? (
          <EmptyState title="Nenhuma nota registrada">Fotografe sua primeira nota fiscal.</EmptyState>
        ) : (
          <ul className="-mx-2 divide-y divide-slate-100">
            {recent.map((r) => (
              <li key={r.id}>
                <Link to={`/notas/${r.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{lookup.store(r.storeId)?.name}</p>
                    <p className="text-xs text-slate-500">{formatDate(r.purchasedAt)} · {r.items.length} itens</p>
                  </div>
                  <span className="tabular font-semibold">{formatBRL(r.total)}</span>
                  <ChevronRight size={16} className="text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
