import { Link } from 'react-router-dom'
import { CloudOff, Info, AlertTriangle } from 'lucide-react'
import { useAppData } from '../../services/DataContext'

/** Faixa no topo: modo demonstração, sem conexão ou notas aguardando envio. */
export function StatusBanner() {
  const { isDemo, status, error, pending } = useAppData()
  if (isDemo) {
    return (
      <div role="status" className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
        <Info size={14} aria-hidden className="shrink-0" />
        <span>
          <strong>Modo demonstração:</strong> os valores exibidos são fictícios e não representam compras reais.{' '}
          <Link to="/ajustes" className="font-semibold underline">Conectar planilha</Link>
        </span>
      </div>
    )
  }
  if (status === 'offline' || status === 'error') {
    return (
      <div role="status" className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs text-slate-700">
        {status === 'offline' ? <CloudOff size={14} aria-hidden className="shrink-0" /> : <AlertTriangle size={14} aria-hidden className="shrink-0" />}
        <span>{status === 'offline' ? 'Sem conexão com a planilha — mostrando os dados salvos neste aparelho.' : error}</span>
      </div>
    )
  }
  if (pending.length > 0) {
    return (
      <div role="status" className="flex items-center gap-2 border-b border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-900">
        <CloudOff size={14} aria-hidden className="shrink-0" />
        <span>{pending.length} nota(s) aguardando envio para a planilha. <Link to="/ajustes" className="font-semibold underline">Ver</Link></span>
      </div>
    )
  }
  return null
}
