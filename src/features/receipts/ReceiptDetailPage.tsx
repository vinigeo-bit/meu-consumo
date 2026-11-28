import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, CloudOff, Loader2, Trash2 } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CategoryDonut } from '../../components/charts/CategoryDonut'
import { useAppData, useLookups } from '../../services/DataContext'
import { formatDate } from '../../lib/date'
import { formatBRL } from '../../lib/money'
import { checkReceiptTotals } from '../../lib/receiptValidation'
import { totalsByCategory } from '../../lib/analytics'

const qtyFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function ReceiptDetailPage() {
  const { id } = useParams()
  const data = useAppData()
  const lookup = useLookups()
  const navigate = useNavigate()
  const saved = (useLocation().state as { saved?: 'saved' | 'queued' } | null)?.saved
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const receipt = data.receipts.find((r) => r.id === id)

  if (!receipt) {
    return (
      <div className="space-y-3">
        <p className="text-slate-500">Nota não encontrada.</p>
        <Link to="/notas" className="font-semibold text-brand-700">Voltar às notas</Link>
      </div>
    )
  }

  const check = checkReceiptTotals(receipt.items, receipt.total, receipt.discount)
  const storeName = lookup.store(receipt.storeId)?.name ?? 'Estabelecimento'
  // Desconto da nota rateado entre os itens: a soma das categorias = valor pago.
  const byCategory = totalsByCategory([receipt]).map((b) => {
    const c = lookup.category(b.key)
    return { name: c?.name ?? 'Sem categoria', value: b.total, color: c?.color ?? '#94a3b8' }
  })

  async function handleDelete() {
    if (!receipt) return
    const ok = window.confirm(
      `Excluir a nota de ${storeName} de ${formatDate(receipt.purchasedAt)} (${formatBRL(receipt.total)})?\n\n` +
        'Ela será apagada da planilha, com seus itens e preços. Esta ação não pode ser desfeita.',
    )
    if (!ok) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await data.deleteReceipt(receipt.id)
      navigate('/notas', { replace: true, state: { deleted: true } })
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : String(e))
      setDeleting(false)
    }
  }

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
        <h1 className="text-xl font-bold">{storeName}</h1>
        <p className="flex items-center gap-2 text-sm text-slate-500">
          {formatDate(receipt.purchasedAt)}
          {receipt.syncStatus !== 'synced' && <Badge tone="info"><CloudOff size={12} aria-hidden /> aguardando envio</Badge>}
        </p>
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

      {byCategory.length > 0 && (
        <Card>
          <CardTitle>Gastos por categoria</CardTitle>
          <CategoryDonut data={byCategory} showValues />
          {receipt.discount > 0 && <p className="mt-3 text-xs text-slate-400">O desconto da nota foi distribuído proporcionalmente entre as categorias.</p>}
        </Card>
      )}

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

      {!data.isDemo && (
        <div className="space-y-2 pt-2">
          {deleteError && <p role="alert" className="text-sm text-red-700">{deleteError}</p>}
          <Button variant="danger" className="w-full" onClick={handleDelete} disabled={deleting}>
            {deleting ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Trash2 size={18} aria-hidden />} Excluir nota
          </Button>
        </div>
      )}
    </div>
  )
}
