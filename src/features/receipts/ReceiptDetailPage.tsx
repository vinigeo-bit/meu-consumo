import { Link, useLocation, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { useAppData, useLookups } from '../../services/DataContext'
import { formatDate } from '../../lib/date'
import { formatBRL } from '../../lib/money'
import { checkReceiptTotals } from '../../lib/receiptValidation'

const qtyFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function ReceiptDetailPage() {
  const { id } = useParams()
  const { receipts } = useAppData()
  const lookup = useLookups()
  const receipt = receipts.find((r) => r.id === id)
  const saved = (useLocation().state as { saved?: 'saved' | 'queued' } | null)?.saved

  if (!receipt) return <p className="text-slate-500">Nota não encontrada.</p>
  const check = checkReceiptTotals(receipt.items, receipt.total, receipt.discount)

  return (
    <div className="space-y-4">
      <Link to="/notas" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700">
        <ArrowLeft size={16} aria-hidden /> Notas
      </Link>
      {saved && (
        <div role="status" className={`rounded-2xl p-3 text-sm ${saved === 'saved' ? 'bg-emerald-50 text-emerald-800' : 'bg-sky-50 text-sky-900'}`}>
          {saved === 'saved' ? 'Nota salva na planilha.' : 'Sem conexão: a nota ficou guardada no aparelho e será enviada automaticamente.'}
        </div>
      )}
      <header>
        <h1 className="text-xl font-bold">{lookup.store(receipt.storeId)?.name}</h1>
        <p className="text-sm text-slate-500">{formatDate(receipt.purchasedAt)}</p>
      </header>

      <Card className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500">Total da nota</p>
          <p className="tabular text-2xl font-bold">{formatBRL(receipt.total)}</p>
        </div>
        {check.ok ? (
          <Badge tone="success"><CheckCircle2 size={12} aria-hidden /> Soma conferida</Badge>
        ) : (
          <Badge tone="danger"><AlertTriangle size={12} aria-hidden /> Divergência {formatBRL(check.difference)}</Badge>
        )}
      </Card>

      <Card className="p-0">
        <div className="px-4 pt-4"><CardTitle>Itens ({receipt.items.length})</CardTitle></div>
        <ul className="divide-y divide-slate-100">
          {receipt.items.map((item) => {
            const product = item.productId ? lookup.product(item.productId) : undefined
            const cat = lookup.category(item.categoryId)
            return (
              <li key={item.id} className="px-4 py-3">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{product?.canonicalName ?? item.rawName}</p>
                    <p className="truncate font-mono text-[11px] text-slate-400">{item.rawName}</p>
                  </div>
                  <span className="tabular font-semibold">{formatBRL(item.total)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="tabular">{qtyFmt.format(item.quantity)} {item.unit} × {formatBRL(item.unitPrice)}</span>
                  {item.discount > 0 && <Badge tone="success">−{formatBRL(item.discount)}</Badge>}
                  {cat && <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: cat.color }} />{cat.name}</span>}
                </div>
              </li>
            )
          })}
        </ul>
        <dl className="space-y-1 border-t border-slate-200 px-4 py-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Soma dos itens</dt><dd className="tabular">{formatBRL(check.itemsSum)}</dd></div>
          {receipt.discount > 0 && <div className="flex justify-between"><dt className="text-slate-500">Desconto na nota</dt><dd className="tabular text-emerald-700">−{formatBRL(receipt.discount)}</dd></div>}
          <div className="flex justify-between font-semibold"><dt>Total</dt><dd className="tabular">{formatBRL(receipt.total)}</dd></div>
        </dl>
      </Card>
    </div>
  )
}
