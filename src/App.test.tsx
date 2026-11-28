import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { DataProvider } from './services/DataContext'
import { SVRS_FIXTURE_HTML, FIXTURE_KEY } from './lib/nfce/fixture'
import { DEFAULT_CATEGORIES } from './data/categories'
import { parseSvrsNfce } from './lib/nfce/parseSvrs'
import { draftToSavePayload, nfceToDraft } from './lib/draft'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DataProvider>
        <App />
      </DataProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('modo demonstração', () => {
  it('mostra o painel com aviso de demonstração', () => {
    renderAt('/')
    expect(screen.getByText('MEU CONSUMO')).toBeInTheDocument()
    expect(screen.getByText(/Modo demonstração/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ler nota fiscal/ })).toBeInTheDocument()
  })
  it('captura pede para conectar a planilha', () => {
    renderAt('/capturar')
    expect(screen.getByText(/conecte sua planilha Google/i)).toBeInTheDocument()
  })
  it.each(['/notas', '/precos', '/relatorios', '/ajustes', '/revisar'])('renderiza %s', (path) => {
    renderAt(path)
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
  })
  it('detalhe da nota confere a soma e mostra as categorias, sem botão de excluir', () => {
    renderAt('/notas/demo-r3')
    expect(screen.getByText('Soma conferida')).toBeInTheDocument()
    expect(screen.getByText('Gastos por categoria')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Excluir nota/ })).not.toBeInTheDocument()
  })
})

describe('com planilha conectada', () => {
  const calls: { action: string; payload: Record<string, unknown> }[] = []
  let serverReceipts: unknown[] = []

  beforeEach(() => {
    calls.length = 0
    serverReceipts = []
    localStorage.setItem('meu-consumo:settings', JSON.stringify({ url: 'https://script.google.com/macros/s/x/exec', token: 'tok' }))
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const req = JSON.parse(init.body as string)
      calls.push(req)
      const reply = (data: unknown) => new Response(JSON.stringify({ ok: true, data }))
      switch (req.action) {
        case 'getData': return reply({ receipts: serverReceipts, stores: [], products: [], categories: DEFAULT_CATEGORIES })
        case 'fetchNfce': return reply({ html: SVRS_FIXTURE_HTML, url: 'https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=' + FIXTURE_KEY })
        case 'saveReceipt': serverReceipts = [{ ...req.payload.receipt, syncStatus: 'synced' }]; return reply({ id: req.payload.receipt.id, created: true })
        default: return reply({})
      }
    }))
  })

  it('não mostra dados fictícios', async () => {
    renderAt('/')
    await waitFor(() => expect(calls.some((c) => c.action === 'getData')).toBe(true))
    expect(screen.queryByText(/Modo demonstração/)).not.toBeInTheDocument()
    expect(screen.getByText('Nenhuma nota registrada')).toBeInTheDocument()
  })

  it('lê a chave, mostra a conferência e só salva após confirmar', async () => {
    renderAt('/capturar')
    fireEvent.click(screen.getByRole('button', { name: /Digitar chave/ }))
    fireEvent.change(screen.getByLabelText('Chave de acesso'), { target: { value: FIXTURE_KEY } })
    fireEvent.click(screen.getByRole('button', { name: 'Consultar nota' }))

    expect(await screen.findByText('Conferir nota')).toBeInTheDocument()
    expect(calls.find((c) => c.action === 'fetchNfce')!.payload).toEqual({ url: FIXTURE_KEY })
    expect(calls.some((c) => c.action === 'saveReceipt')).toBe(false)
    expect(screen.getByDisplayValue('Mercado exemplo teste ltda')).toBeInTheDocument()
    expect(screen.getByDisplayValue('2026-11-03')).toBeInTheDocument()
    expect(screen.getByText(/Soma dos itens confere/)).toBeInTheDocument()

    // Edita a categoria do queijo antes de salvar
    fireEvent.change(screen.getByLabelText('Categoria 2'), { target: { value: 'cat-padaria' } })
    fireEvent.click(screen.getByRole('button', { name: /Confirmar e salvar/ }))

    expect(await screen.findByText('Nota salva na planilha.')).toBeInTheDocument()
    const saved = calls.find((c) => c.action === 'saveReceipt')!.payload as { receipt: { total: number; accessKey: string; items: { categoryId: string }[] } }
    expect(saved.receipt.total).toBe(7000)
    expect(saved.receipt.accessKey).toBe(FIXTURE_KEY)
    expect(saved.receipt.items[1]!.categoryId).toBe('cat-padaria')
  })

  it('exige confirmação quando a soma não bate', async () => {
    renderAt('/capturar')
    fireEvent.click(screen.getByRole('button', { name: /Digitar chave/ }))
    fireEvent.change(screen.getByLabelText('Chave de acesso'), { target: { value: FIXTURE_KEY } })
    fireEvent.click(screen.getByRole('button', { name: 'Consultar nota' }))
    await screen.findByText('Conferir nota')

    const paid = screen.getByLabelText('Valor pago')
    fireEvent.change(paid, { target: { value: '80,00' } })
    fireEvent.blur(paid)
    expect(screen.getByText(/Diferença de R\$\s10,00/)).toBeInTheDocument()
    const save = screen.getByRole('button', { name: /Confirmar e salvar/ })
    expect(save).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Conferi e quero salvar assim'))
    expect(save).toBeEnabled()
  })

  it('recusa QR Code de outro estado sem consultar o servidor', async () => {
    renderAt('/capturar')
    fireEvent.click(screen.getByRole('button', { name: /Digitar chave/ }))
    fireEvent.change(screen.getByLabelText('Chave de acesso'), { target: { value: '35' + FIXTURE_KEY.slice(2) } })
    fireEvent.click(screen.getByRole('button', { name: 'Consultar nota' }))
    expect(await screen.findByText(/Esta nota é de SP/)).toBeInTheDocument()
    expect(calls.some((c) => c.action === 'fetchNfce')).toBe(false)
  })

  it('guarda a nota no aparelho quando está sem internet', async () => {
    renderAt('/capturar')
    fireEvent.click(screen.getByRole('button', { name: /Digitar chave/ }))
    fireEvent.change(screen.getByLabelText('Chave de acesso'), { target: { value: FIXTURE_KEY } })
    fireEvent.click(screen.getByRole('button', { name: 'Consultar nota' }))
    await screen.findByText('Conferir nota')

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    fireEvent.click(screen.getByRole('button', { name: /Confirmar e salvar/ }))
    expect(await screen.findByText(/será enviada automaticamente/, {}, { timeout: 8000 })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('meu-consumo:outbox')!)).toHaveLength(1)
  }, 10_000)
})

describe('detalhe de nota real', () => {
  const catalog = { receipts: [], stores: [], products: [], categories: DEFAULT_CATEGORIES }
  const saved = draftToSavePayload(nfceToDraft(parseSvrsNfce(SVRS_FIXTURE_HTML), catalog), catalog)
  const calls: { action: string; payload: Record<string, unknown> }[] = []
  let receipts: unknown[] = []

  beforeEach(() => {
    calls.length = 0
    receipts = [{ ...saved.receipt, syncStatus: 'synced' }]
    localStorage.setItem('meu-consumo:settings', JSON.stringify({ url: 'https://script.google.com/macros/s/x/exec', token: 'tok' }))
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const req = JSON.parse(init.body as string)
      calls.push(req)
      if (req.action === 'deleteReceipt') receipts = []
      const data = req.action === 'getData'
        ? { receipts, stores: [saved.store], products: saved.products, categories: DEFAULT_CATEGORIES }
        : { id: req.payload.id, deleted: true }
      return new Response(JSON.stringify({ ok: true, data }))
    }))
  })

  it('mostra o percentual de cada categoria, com o desconto rateado', async () => {
    renderAt(`/notas/${saved.receipt.id}`)
    expect(await screen.findByText('Gastos por categoria')).toBeInTheDocument()
    // Itens: mercearia 49,80 + laticínios 15,45 + limpeza 8,37 = 73,62; pago 70,00
    expect(screen.getByText('68%')).toBeInTheDocument()
    expect(screen.getByText('21%')).toBeInTheDocument()
    expect(screen.getByText('11%')).toBeInTheDocument()
    expect(screen.getByText(/desconto da nota foi distribuído/)).toBeInTheDocument()
  })

  it('exclui a nota após confirmação', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderAt(`/notas/${saved.receipt.id}`)
    fireEvent.click(await screen.findByRole('button', { name: /Excluir nota/ }))
    expect(await screen.findByText('Nota excluída.')).toBeInTheDocument()
    expect(confirm).toHaveBeenCalled()
    expect(calls.find((c) => c.action === 'deleteReceipt')!.payload).toEqual({ id: saved.receipt.id })
    await waitFor(() => expect(screen.getByText('0 notas registradas')).toBeInTheDocument())
    confirm.mockRestore()
  })

  it('não exclui se o usuário cancelar', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderAt(`/notas/${saved.receipt.id}`)
    fireEvent.click(await screen.findByRole('button', { name: /Excluir nota/ }))
    expect(calls.some((c) => c.action === 'deleteReceipt')).toBe(false)
    confirm.mockRestore()
  })

  it('avisa quando o Apps Script ainda não foi atualizado', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const req = JSON.parse(init.body as string)
      if (req.action === 'deleteReceipt') return new Response(JSON.stringify({ ok: false, error: { code: 'UNKNOWN_ACTION', message: 'Ação desconhecida.' } }))
      return new Response(JSON.stringify({ ok: true, data: { receipts, stores: [saved.store], products: saved.products, categories: DEFAULT_CATEGORIES } }))
    }))
    renderAt(`/notas/${saved.receipt.id}`)
    fireEvent.click(await screen.findByRole('button', { name: /Excluir nota/ }))
    expect(await screen.findByText(/atualize o código do Apps Script/)).toBeInTheDocument()
  })
})
