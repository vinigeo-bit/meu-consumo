import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronDown, Loader2, Plus, Trash2, X } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Field, MoneyInput, QuantityInput, Select, TextInput } from '../../components/ui/Inputs'
import { useAppData } from '../../services/DataContext'
import { useDraft } from '../../services/DraftContext'
import { ApiError } from '../../services/api'
import { draftDuplicates, draftErrors, draftToSavePayload, draftTotalsCheck, type DraftItem, type ReceiptDraft } from '../../lib/draft'
import { formatBRL, multiplyCents } from '../../lib/money'
import { formatDate } from '../../lib/date'
import type { MeasureUnit } from '../../types/domain'

const UNITS: { value: MeasureUnit; label: string }[] = [
  { value: 'un', label: 'un' }, { value: 'kg', label: 'kg' }, { value: 'g', label: 'g' }, { value: 'l', label: 'L' }, { value: 'ml', label: 'ml' },
]

export function ReviewPage() {
  const { draft, setDraft } = useDraft()
  if (!draft) {
    return (
      <div className="space-y-3 text-center text-slate-500">
        <p>Nenhuma nota em conferência.</p>
        <Link to="/capturar" className="font-semibold text-brand-700">Ler uma nota</Link>
      </div>
    )
  }
  return <ReviewForm draft={draft} setDraft={setDraft} />
}

function ReviewForm({ draft, setDraft }: { draft: ReceiptDraft; setDraft: (d: ReceiptDraft | null) => void }) {
  const data = useAppData()
  const navigate = useNavigate()
  const [ackDifference, setAckDifference] = useState(false)
  const [ackDuplicate, setAckDuplicate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [serverDuplicate, setServerDuplicate] = useState(false)

  const check = useMemo(() => draftTotalsCheck(draft), [draft])
  const duplicates = useMemo(() => draftDuplicates(draft, data), [draft, data])
  const errors = draftErrors(draft)
  const isDuplicate = duplicates.length > 0 || serverDuplicate
  const canSave = errors.length === 0 && (check.ok || ackDifference) && (!isDuplicate || ackDuplicate) && !saving
  const issueKeys = new Set(check.itemIssues.map((i) => i.itemId))

  const update = (patch: Partial<ReceiptDraft>) => setDraft({ ...draft, ...patch })
  const updateItem = (key: string, patch: Partial<DraftItem>) =>
    update({
      items: draft.items.map((i) => {
        if (i.key !== key) return i
        const next = { ...i, ...patch }
        // Ao mudar quantidade ou preço, recalcula o total do item (o usuário pode ajustar depois).
        if ('quantity' in patch || 'unitPrice' in patch) next.total = multiplyCents(next.unitPrice, next.quantity)
        return next
      }),
    })
  const removeItem = (key: string) => update({ items: draft.items.filter((i) => i.key !== key) })
  const addItem = () =>
    update({
      items: [...draft.items, {
        key: crypto.randomUUID(), rawName: '(incluído manualmente)', name: '', brand: '', packageSize: null, packageUnit: null,
        quantity: 1, unit: 'un', unitPrice: 0, total: 0, categoryId: data.categories.find((c) => c.id === 'cat-outros')?.id ?? data.categories[0]!.id,
      }],
    })

  function discard() {
    if (!window.confirm('Descartar esta nota? Nada foi salvo.')) return
    setDraft(null)
    navigate('/capturar')
  }

  async function save() {
    setSaving(true)
    setSaveError(null)
    try {
      const payload = { ...draftToSavePayload(draft, data), force: isDuplicate && ackDuplicate }
      const result = await data.saveReceipt(payload)
      setDraft(null)
      navigate(`/notas/${payload.receipt.id}`, { state: { saved: result } })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'DUPLICATE') setServerDuplicate(true)
      setSaveError(e instanceof Error ? e.message : String(e))
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4 pb-40">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Conferir nota</h1>
          <p className="text-sm text-slate-500">Revise e corrija antes de salvar.</p>
        </div>
        <button onClick={discard} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Descartar nota"><X size={22} /></button>
      </header>

      {draft.warnings.length > 0 && (
        <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="mb-1 flex items-center gap-2 font-semibold"><AlertTriangle size={16} aria-hidden /> Atenção</p>
          <ul className="list-disc space-y-0.5 pl-5">{draft.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}

      {isDuplicate && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">Esta nota parece já estar registrada.</p>
          {duplicates[0] && (
            <p className="mt-1">
              Registro existente: {formatDate(duplicates[0].purchasedAt)}, {formatBRL(duplicates[0].total)}.{' '}
              <Link to={`/notas/${duplicates[0].id}`} className="font-semibold underline">Ver nota</Link>
            </p>
          )}
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" checked={ackDuplicate} onChange={(e) => setAckDuplicate(e.target.checked)} className="size-5 accent-red-700" />
            Não é duplicada, salvar mesmo assim
          </label>
        </div>
      )}

      <Card className="space-y-3">
        <CardTitle>Compra</CardTitle>
        <Field label="Estabelecimento" hint={draft.cnpj ? `CNPJ ${draft.cnpj}` : undefined}>
          <TextInput value={draft.storeName} onChange={(e) => update({ storeName: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data da compra">
            <TextInput type="date" value={draft.purchasedAt} onChange={(e) => update({ purchasedAt: e.target.value })} className={draft.purchasedAt ? '' : 'border-amber-400 bg-amber-50'} />
          </Field>
          <Field label="Valor pago (R$)">
            <MoneyInput cents={draft.total} onChange={(total) => update({ total })} aria-label="Valor pago" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desconto na nota (R$)">
            <MoneyInput cents={draft.discount} onChange={(discount) => update({ discount })} aria-label="Desconto na nota" />
          </Field>
          <div className="flex flex-col justify-end text-right text-xs text-slate-500">
            <span>Soma dos itens</span>
            <span className="tabular text-base font-semibold text-slate-800">{formatBRL(check.itemsSum)}</span>
          </div>
        </div>
        {draft.accessKey && <p className="break-all font-mono text-[11px] text-slate-400">Chave {draft.accessKey}</p>}
      </Card>

      <Card className="p-0">
        <div className="px-4 pt-4"><CardTitle action={<span className="text-xs text-slate-500">{draft.items.length} itens</span>}>Itens</CardTitle></div>
        <ul className="divide-y divide-slate-100">
          {draft.items.map((item, n) => (
            <li key={item.key} className={`space-y-2 px-4 py-3 ${issueKeys.has(item.key) ? 'bg-amber-50' : ''}`}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <TextInput value={item.name} onChange={(e) => updateItem(item.key, { name: e.target.value })} aria-label={`Nome do produto ${n + 1}`} placeholder="Nome do produto" />
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{item.rawName}</p>
                </div>
                <button onClick={() => removeItem(item.key)} className="mt-1 rounded-full p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remover item ${n + 1}`}><Trash2 size={18} /></button>
              </div>
              <div className="grid grid-cols-[1fr_4.5rem_1fr_1fr] gap-2">
                <QuantityInput value={item.quantity} onChange={(quantity) => updateItem(item.key, { quantity })} aria-label={`Quantidade ${n + 1}`} />
                <Select value={item.unit} onChange={(e) => updateItem(item.key, { unit: e.target.value as MeasureUnit })} aria-label={`Unidade ${n + 1}`} className="px-2">
                  {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                </Select>
                <MoneyInput cents={item.unitPrice} onChange={(unitPrice) => updateItem(item.key, { unitPrice })} aria-label={`Preço unitário ${n + 1}`} />
                <MoneyInput cents={item.total} onChange={(total) => updateItem(item.key, { total })} aria-label={`Total do item ${n + 1}`} className="font-semibold" />
              </div>
              <div className="flex items-center gap-2">
                <Select value={item.categoryId} onChange={(e) => updateItem(item.key, { categoryId: e.target.value })} aria-label={`Categoria ${n + 1}`} className="h-9 flex-1 text-sm">
                  {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                {item.productId && <Badge tone="info">já cadastrado</Badge>}
              </div>
              <details className="group text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-slate-500">
                  <ChevronDown size={14} className="transition group-open:rotate-180" aria-hidden />
                  Marca e embalagem {item.packageSize ? `· ${item.packageSize} ${item.packageUnit}` : ''}
                </summary>
                <div className="mt-2 grid grid-cols-[1fr_5rem_4.5rem] gap-2">
                  <TextInput value={item.brand} onChange={(e) => updateItem(item.key, { brand: e.target.value })} placeholder="Marca" aria-label={`Marca ${n + 1}`} />
                  <QuantityInput value={item.packageSize ?? 0} onChange={(v) => updateItem(item.key, { packageSize: v > 0 ? v : null, packageUnit: v > 0 ? (item.packageUnit ?? 'un') : null })} aria-label={`Tamanho da embalagem ${n + 1}`} />
                  <Select value={item.packageUnit ?? ''} onChange={(e) => updateItem(item.key, { packageUnit: (e.target.value || null) as MeasureUnit | null })} aria-label={`Unidade da embalagem ${n + 1}`} className="px-2">
                    <option value="">—</option>
                    {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                  </Select>
                </div>
                <p className="mt-1 text-xs text-slate-400">A embalagem permite comparar preço por kg, litro ou unidade.</p>
              </details>
            </li>
          ))}
        </ul>
        <div className="p-3"><Button variant="ghost" className="w-full" onClick={addItem}><Plus size={18} aria-hidden /> Adicionar item</Button></div>
      </Card>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-2xl space-y-2 px-4 py-3">
          {check.ok ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={16} aria-hidden /> Soma dos itens confere com o valor pago.</p>
          ) : (
            <div className="space-y-1 text-sm text-amber-800">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle size={16} aria-hidden />
                {check.difference !== 0
                  ? `Diferença de ${formatBRL(Math.abs(check.difference))} entre os itens (${formatBRL(check.expectedTotal)}) e o valor pago.`
                  : `${check.itemIssues.length} item(ns) com quantidade × preço diferente do total (destacados).`}
              </p>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={ackDifference} onChange={(e) => setAckDifference(e.target.checked)} className="size-5 accent-amber-700" />
                Conferi e quero salvar assim
              </label>
            </div>
          )}
          {errors.length > 0 && <p className="text-sm text-red-700">{errors[0]}</p>}
          {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
          <Button size="lg" className="w-full" disabled={!canSave} onClick={save}>
            {saving ? <><Loader2 size={20} className="animate-spin" aria-hidden /> Salvando…</> : <>Confirmar e salvar · {formatBRL(draft.total)}</>}
          </Button>
        </div>
      </div>
    </div>
  )
}
