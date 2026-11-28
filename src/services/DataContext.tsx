/**
 * Camada de dados do app.
 *  - Sem conexão configurada: modo demonstração (dados fictícios, sinalizados na tela).
 *  - Com conexão: dados da planilha (via Apps Script), com cópia local para abrir
 *    instantaneamente e funcionar sem internet, mais a fila de notas a enviar.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Category, PricePoint, Product, Receipt, Store } from '../types/domain'
import { buildDemoReceipts, demoCategories, demoProducts, demoStores } from '../data/demo'
import { DEFAULT_CATEGORIES } from '../data/categories'
import { buildPriceHistory } from '../lib/prices'
import type { SavePayload } from '../lib/draft'
import { callApi, isTransient, withRetry } from './api'
import { loadSettings, saveSettings, type ApiSettings } from './settings'
import { enqueue, flushOutbox, loadOutbox, removeFromOutbox, type OutboxEntry } from './outbox'
import { ApiError } from './api'

interface ServerData {
  receipts: Receipt[]
  stores: Store[]
  products: Product[]
  categories: Category[]
}

export type DataStatus = 'demo' | 'loading' | 'ready' | 'offline' | 'error'

export interface AppData {
  receipts: Receipt[]
  stores: Store[]
  products: Product[]
  categories: Category[]
  priceHistory: PricePoint[]
  /** true enquanto os dados exibidos forem de demonstração. */
  isDemo: boolean
  status: DataStatus
  error: string | null
  settings: ApiSettings | null
  pending: OutboxEntry[]
  setSettings: (s: ApiSettings | null) => void
  refresh: () => Promise<void>
  /** Grava a nota. Retorna 'queued' se ficou na fila por falta de conexão. */
  saveReceipt: (p: SavePayload) => Promise<'saved' | 'queued'>
  /** Exclui a nota da planilha (ou da fila, se ainda não foi enviada). */
  deleteReceipt: (id: string) => Promise<void>
  syncPending: () => Promise<void>
}

const CACHE_KEY = 'meu-consumo:cache'

function loadCache(): ServerData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? (JSON.parse(raw) as ServerData) : null
  } catch {
    return null
  }
}

function storeCache(d: ServerData | null) {
  try {
    if (d) localStorage.setItem(CACHE_KEY, JSON.stringify(d))
    else localStorage.removeItem(CACHE_KEY)
  } catch {
    /* sem armazenamento local */
  }
}

function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const map = new Map(base.map((x) => [x.id, x]))
  for (const x of extra) map.set(x.id, x)
  return [...map.values()]
}

const DataContext = createContext<AppData | null>(null)

export function DataProvider({ children, today }: { children: ReactNode; today?: Date }) {
  const [settings, setSettingsState] = useState<ApiSettings | null>(() => loadSettings())
  const [server, setServer] = useState<ServerData | null>(() => (loadSettings() ? loadCache() : null))
  const [status, setStatus] = useState<DataStatus>(() => (loadSettings() ? 'loading' : 'demo'))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<OutboxEntry[]>(() => loadOutbox())
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const refresh = useCallback(async () => {
    const s = settingsRef.current
    if (!s) return
    try {
      const data = await withRetry(() => callApi<ServerData>(s, 'getData'))
      setServer(data)
      storeCache(data)
      setStatus('ready')
      setError(null)
    } catch (e) {
      setStatus(isTransient(e) ? 'offline' : 'error')
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  const syncPending = useCallback(async () => {
    const s = settingsRef.current
    if (!s || loadOutbox().length === 0) return
    const { sent, remaining } = await flushOutbox((p) => callApi(s, 'saveReceipt', p))
    setPending(remaining)
    if (sent > 0) await refresh()
  }, [refresh])

  useEffect(() => {
    if (!settings) return
    void refresh().then(syncPending)
    const onOnline = () => void syncPending().then(refresh)
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [settings, refresh, syncPending])

  const setSettings = useCallback((s: ApiSettings | null) => {
    saveSettings(s)
    storeCache(null)
    setServer(null)
    setSettingsState(s)
    setStatus(s ? 'loading' : 'demo')
    setError(null)
  }, [])

  const saveReceipt = useCallback(
    async (p: SavePayload): Promise<'saved' | 'queued'> => {
      const s = settingsRef.current
      if (!s) throw new Error('Conecte a planilha em Ajustes antes de salvar notas.')
      try {
        await withRetry(() => callApi(s, 'saveReceipt', p))
      } catch (e) {
        if (!isTransient(e)) throw e
        setPending(enqueue(p))
        return 'queued'
      }
      // Atualização otimista; a releitura confirma o que está na planilha.
      setServer((cur) => {
        const base = cur ?? { receipts: [], stores: [], products: [], categories: DEFAULT_CATEGORIES }
        const next = {
          ...base,
          receipts: mergeById(base.receipts, [{ ...p.receipt, syncStatus: 'synced' as const }]),
          stores: mergeById(base.stores, [p.store]),
          products: mergeById(base.products, p.products),
        }
        storeCache(next)
        return next
      })
      void refresh()
      return 'saved'
    },
    [refresh],
  )

  const deleteReceipt = useCallback(
    async (id: string) => {
      const s = settingsRef.current
      if (!s) throw new Error('Notas de demonstração não podem ser excluídas.')
      const queued = loadOutbox().some((e) => e.payload.receipt.id === id)
      if (queued) setPending(removeFromOutbox(id))
      const onServer = server?.receipts.some((r) => r.id === id)
      if (onServer || !queued) {
        try {
          await withRetry(() => callApi(s, 'deleteReceipt', { id }))
        } catch (e) {
          if (e instanceof ApiError && e.code === 'UNKNOWN_ACTION') {
            throw new Error('O servidor está desatualizado: atualize o código do Apps Script e crie uma nova versão da implantação.')
          }
          throw e
        }
      }
      setServer((cur) => {
        if (!cur) return cur
        const next = { ...cur, receipts: cur.receipts.filter((r) => r.id !== id) }
        storeCache(next)
        return next
      })
      void refresh()
    },
    [server, refresh],
  )

  const value = useMemo<AppData>(() => {
    const common = { settings, pending, setSettings, refresh, saveReceipt, deleteReceipt, syncPending, error }
    if (!settings) {
      const receipts = buildDemoReceipts(today)
      return {
        ...common, receipts, stores: demoStores, products: demoProducts, categories: demoCategories,
        priceHistory: buildPriceHistory(receipts, demoProducts), isDemo: true, status: 'demo',
      }
    }
    const base = server ?? { receipts: [], stores: [], products: [], categories: DEFAULT_CATEGORIES }
    const queued = pending.filter((e) => !base.receipts.some((r) => r.id === e.payload.receipt.id))
    const receipts = mergeById(base.receipts, queued.map((e) => ({ ...e.payload.receipt, syncStatus: e.lastError && !e.lastError.includes('conexão') ? ('error' as const) : ('pending' as const) })))
    const products = mergeById(base.products, queued.flatMap((e) => e.payload.products))
    return {
      ...common,
      receipts,
      stores: mergeById(base.stores, queued.map((e) => e.payload.store)),
      products,
      categories: base.categories.length ? base.categories : DEFAULT_CATEGORIES,
      priceHistory: buildPriceHistory(receipts, products),
      isDemo: false,
      status,
    }
  }, [settings, server, pending, status, error, today, setSettings, refresh, saveReceipt, deleteReceipt, syncPending])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useAppData(): AppData {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useAppData deve ser usado dentro de <DataProvider>')
  return ctx
}

export function useLookups() {
  const { stores, products, categories } = useAppData()
  return useMemo(
    () => ({
      store: (id: string) => stores.find((s) => s.id === id),
      product: (id: string) => products.find((p) => p.id === id),
      category: (id: string) => categories.find((c) => c.id === id),
    }),
    [stores, products, categories],
  )
}
