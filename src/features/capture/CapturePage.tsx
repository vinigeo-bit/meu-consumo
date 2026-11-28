import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, Image as ImageIcon, Keyboard, Loader2, QrCode, ShieldCheck, X } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextInput } from '../../components/ui/Inputs'
import { useAppData } from '../../services/DataContext'
import { useDraft } from '../../services/DraftContext'
import { callApi, ApiError } from '../../services/api'
import { classifyQrContent, parseSvrsNfce } from '../../lib/nfce/parseSvrs'
import { nfceToDraft } from '../../lib/draft'
import { CameraError, decodeQrFromFile, startQrScan } from '../../lib/qr'

type Phase = { name: 'idle' } | { name: 'scanning' } | { name: 'fetching' } | { name: 'error'; message: string }

/**
 * Captura da NFC-e pelo QR Code. Três caminhos, do mais rápido ao mais manual:
 * câmera ao vivo, foto do QR Code (funciona mesmo sem HTTPS) e digitação da chave.
 */
export function CapturePage() {
  const data = useAppData()
  const { setDraft } = useDraft()
  const navigate = useNavigate()
  const [phase, setPhase] = useState<Phase>({ name: 'idle' })
  const [typed, setTyped] = useState('')
  const [showTyping, setShowTyping] = useState(false)
  const photoRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const stopRef = useRef<(() => void) | null>(null)

  useEffect(() => () => stopRef.current?.(), [])

  async function handleContent(text: string) {
    stopRef.current?.()
    stopRef.current = null
    const qr = classifyQrContent(text)
    if (qr.kind === 'other-state') return setPhase({ name: 'error', message: `Esta nota é de ${qr.uf}. Por enquanto o app lê apenas NFC-e do Rio Grande do Sul.` })
    if (qr.kind === 'invalid') return setPhase({ name: 'error', message: 'Este código não é o QR Code de uma NFC-e. Procure o QR Code no fim do cupom.' })
    if (!data.settings) return
    setPhase({ name: 'fetching' })
    try {
      const page = await callApi<{ html: string; url: string }>(data.settings, 'fetchNfce', { url: qr.value }, 60_000)
      const nfce = parseSvrsNfce(page.html, page.url)
      if (nfce.items.length === 0) throw new ApiError('NFCE_EMPTY', 'A página da SEFAZ não trouxe os itens desta nota. Tente novamente mais tarde.')
      setDraft(nfceToDraft(nfce, data))
      navigate('/revisar')
    } catch (e) {
      setPhase({ name: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }

  async function startCamera() {
    setPhase({ name: 'scanning' })
    // aguarda o <video> ser renderizado
    await new Promise((r) => requestAnimationFrame(r))
    try {
      stopRef.current = await startQrScan(videoRef.current!, (text) => void handleContent(text))
    } catch (e) {
      setPhase({ name: 'error', message: e instanceof CameraError ? e.message : 'Não foi possível abrir a câmera.' })
    }
  }

  function stopCamera() {
    stopRef.current?.()
    stopRef.current = null
    setPhase({ name: 'idle' })
  }

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPhase({ name: 'fetching' })
    try {
      const text = await decodeQrFromFile(file)
      if (!text) return setPhase({ name: 'error', message: 'Não encontrei um QR Code na foto. Aproxime a câmera do QR Code e tente de novo.' })
      await handleContent(text)
    } catch {
      setPhase({ name: 'error', message: 'Não foi possível abrir a imagem.' })
    }
  }

  if (data.isDemo) {
    return (
      <div>
        <PageHeader title="Nova nota" />
        <Card className="space-y-3 text-sm text-slate-600">
          <p>Para registrar notas, conecte sua planilha Google. Enquanto isso, o app mostra apenas dados de demonstração.</p>
          <Link to="/ajustes" className="inline-flex h-11 items-center rounded-xl bg-brand-700 px-4 font-semibold text-white">Conectar planilha</Link>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Nova nota" subtitle="Leia o QR Code impresso no fim da NFC-e." />
      <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} data-testid="photo-input" />

      {phase.name === 'scanning' ? (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-3xl bg-black">
            <video ref={videoRef} className="aspect-[3/4] w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="size-56 rounded-3xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" />
            </div>
            <p className="absolute inset-x-0 bottom-4 text-center text-sm font-medium text-white">Centralize o QR Code no quadro</p>
          </div>
          <Button variant="secondary" size="lg" className="w-full" onClick={stopCamera}><X size={20} aria-hidden /> Cancelar</Button>
        </div>
      ) : phase.name === 'fetching' ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <Loader2 size={36} className="animate-spin text-brand-700" aria-hidden />
          <p className="font-medium">Consultando a nota na SEFAZ-RS…</p>
          <p className="text-sm text-slate-500">Isso costuma levar poucos segundos.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {phase.name === 'error' && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{phase.message}</div>
          )}
          <button
            onClick={startCamera}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-brand-500/60 bg-brand-50 text-brand-800 transition active:scale-[.99]"
          >
            <span className="flex size-24 items-center justify-center rounded-full bg-brand-700 text-white shadow-xl shadow-brand-700/30">
              <QrCode size={44} aria-hidden />
            </span>
            <span className="text-lg font-semibold">Escanear QR Code</span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" size="lg" onClick={() => photoRef.current?.click()}>
              <Camera size={20} aria-hidden /> Ler de uma foto
            </Button>
            <Button variant="secondary" size="lg" onClick={() => setShowTyping((v) => !v)} aria-expanded={showTyping}>
              <Keyboard size={20} aria-hidden /> Digitar chave
            </Button>
          </div>
          {showTyping && (
            <Card>
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void handleContent(typed) }}>
                <TextInput
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  inputMode="numeric"
                  placeholder="Chave de acesso (44 números) ou link do QR Code"
                  aria-label="Chave de acesso"
                />
                <Button type="submit" className="w-full" disabled={typed.replace(/\s/g, '').length < 44}>Consultar nota</Button>
              </form>
            </Card>
          )}
          <Card className="flex gap-3 text-sm text-slate-600">
            <ShieldCheck size={20} className="shrink-0 text-brand-700" aria-hidden />
            <p>Os dados vêm da consulta oficial da SEFAZ-RS. Nada é salvo antes de você conferir e confirmar.</p>
          </Card>
          <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><ImageIcon size={12} aria-hidden /> Notas de outros estados ainda não são suportadas.</p>
        </div>
      )}
    </div>
  )
}
