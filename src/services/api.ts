/**
 * Cliente do backend (Google Apps Script).
 * Usa Content-Type text/plain para evitar a requisição de pré-verificação (CORS),
 * que o Apps Script não suporta.
 */
import type { ApiSettings } from './settings'

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Falhas em que tentar de novo pode resolver (sem internet, tempo esgotado). */
export const isTransient = (e: unknown) => e instanceof ApiError && (e.code === 'NETWORK' || e.code === 'TIMEOUT')

export async function callApi<T>(settings: ApiSettings, action: string, payload: unknown = {}, timeoutMs = 45_000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let res: Response
  try {
    res = await fetch(settings.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: settings.token, action, payload }),
      redirect: 'follow',
      signal: controller.signal,
    })
  } catch (e) {
    if (controller.signal.aborted) throw new ApiError('TIMEOUT', 'O servidor demorou demais para responder.')
    throw new ApiError('NETWORK', 'Sem conexão com o servidor. Verifique a internet.')
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) throw new ApiError('HTTP', `O servidor respondeu com erro ${res.status}. Confira a URL do Apps Script.`)
  let body: { ok: boolean; data?: T; error?: { code: string; message: string; details?: unknown } }
  try {
    body = await res.json()
  } catch {
    throw new ApiError('BAD_RESPONSE', 'Resposta inesperada do servidor. Confira se a URL termina em /exec e se a implantação permite acesso a "Qualquer pessoa".')
  }
  if (!body.ok) throw new ApiError(body.error?.code ?? 'UNKNOWN', body.error?.message ?? 'Erro desconhecido.', body.error?.details)
  return body.data as T
}

/** Repete operações idempotentes em falhas transitórias, com espera crescente. */
export async function withRetry<T>(fn: () => Promise<T>, retries = 2, baseMs = 1000, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (e) {
      if (!isTransient(e) || attempt >= retries) throw e
      await sleep(baseMs * 3 ** attempt)
    }
  }
}
