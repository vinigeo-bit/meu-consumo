import { useState } from 'react'
import { CheckCircle2, CloudUpload, Eye, EyeOff, Loader2, Unplug } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Inputs'
import { useAppData } from '../../services/DataContext'
import { callApi } from '../../services/api'
import { isValidScriptUrl } from '../../services/settings'

export function SettingsPage() {
  const data = useAppData()
  const [url, setUrl] = useState(data.settings?.url ?? '')
  const [token, setToken] = useState(data.settings?.token ?? '')
  const [showToken, setShowToken] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [syncing, setSyncing] = useState(false)

  async function connect(e: React.FormEvent) {
    e.preventDefault()
    const s = { url: url.trim(), token: token.trim() }
    if (!isValidScriptUrl(s.url)) return setMessage({ ok: false, text: 'A URL deve ter o formato https://script.google.com/macros/s/…/exec' })
    setTesting(true)
    setMessage(null)
    try {
      await callApi(s, 'ping', {}, 20_000)
      data.setSettings(s)
      setMessage({ ok: true, text: 'Conectado! Os dados agora vêm da sua planilha.' })
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : String(err) })
    } finally {
      setTesting(false)
    }
  }

  function disconnect() {
    if (!window.confirm('Desconectar a planilha deste aparelho? Os dados continuam salvos na planilha.')) return
    data.setSettings(null)
    setUrl('')
    setToken('')
    setMessage(null)
  }

  async function syncNow() {
    setSyncing(true)
    await data.syncPending()
    setSyncing(false)
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Ajustes" subtitle={data.isDemo ? 'Modo demonstração' : 'Conectado à planilha Google'} />

      <Card>
        <CardTitle>Conexão com a planilha</CardTitle>
        <form className="space-y-3" onSubmit={connect}>
          <Field label="URL do Apps Script (termina em /exec)">
            <TextInput value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" inputMode="url" autoComplete="off" />
          </Field>
          <Field label="Código de acesso" hint="Gerado pela função setup() no Apps Script.">
            <div className="relative">
              <TextInput type={showToken ? 'text' : 'password'} value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" className="pr-11" />
              <button type="button" onClick={() => setShowToken((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-500" aria-label={showToken ? 'Ocultar código' : 'Mostrar código'}>
                {showToken ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          {message && (
            <p role="status" className={`flex items-start gap-2 text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>
              {message.ok && <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />}{message.text}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={testing || !url || !token}>
            {testing ? <><Loader2 size={18} className="animate-spin" aria-hidden /> Testando…</> : 'Testar e conectar'}
          </Button>
        </form>
        {!data.isDemo && (
          <Button variant="ghost" className="mt-2 w-full text-red-700" onClick={disconnect}><Unplug size={18} aria-hidden /> Desconectar</Button>
        )}
      </Card>

      {!data.isDemo && (
        <Card>
          <CardTitle>Sincronização</CardTitle>
          {data.pending.length === 0 ? (
            <p className="text-sm text-slate-600">Todas as notas estão na planilha.</p>
          ) : (
            <div className="space-y-2 text-sm">
              <p>{data.pending.length} nota(s) aguardando envio.</p>
              {data.pending.filter((p) => p.lastError).map((p) => (
                <p key={p.payload.receipt.id} className="text-xs text-red-700">{p.payload.store.name}: {p.lastError}</p>
              ))}
              <Button variant="secondary" className="w-full" onClick={syncNow} disabled={syncing}>
                {syncing ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <CloudUpload size={18} aria-hidden />} Enviar agora
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card className="text-sm text-slate-600">
        <CardTitle>Como configurar</CardTitle>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Crie uma planilha Google e abra <strong>Extensões → Apps Script</strong>.</li>
          <li>Cole o código do arquivo <code>apps-script/Code.gs</code> e execute a função <code>setup</code>.</li>
          <li>Copie o código de acesso exibido no registro de execução.</li>
          <li>Implante como <strong>App da Web</strong> (executar como você, acesso: qualquer pessoa) e copie a URL.</li>
        </ol>
        <p className="mt-2 text-xs text-slate-500">Passo a passo completo em docs/CONFIGURACAO.md.</p>
      </Card>
    </div>
  )
}
