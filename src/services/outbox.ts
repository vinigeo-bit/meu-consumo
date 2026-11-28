/**
 * Fila de notas confirmadas que ainda não chegaram à planilha (ex.: sem internet).
 * Fica no aparelho e é reenviada automaticamente; o servidor grava por id,
 * então reenviar nunca duplica.
 */
import type { SavePayload } from '../lib/draft'
import { ApiError, isTransient } from './api'

export interface OutboxEntry {
  payload: SavePayload
  attempts: number
  lastError?: string
}

const KEY = 'meu-consumo:outbox'

export function loadOutbox(): OutboxEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as OutboxEntry[]
  } catch {
    return []
  }
}

function persist(entries: OutboxEntry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries))
  } catch {
    /* sem armazenamento: a fila vale só enquanto o app estiver aberto */
  }
}

export function enqueue(payload: SavePayload): OutboxEntry[] {
  const entries = loadOutbox().filter((e) => e.payload.receipt.id !== payload.receipt.id)
  entries.push({ payload, attempts: 0 })
  persist(entries)
  return entries
}

export function removeFromOutbox(receiptId: string): OutboxEntry[] {
  const entries = loadOutbox().filter((e) => e.payload.receipt.id !== receiptId)
  persist(entries)
  return entries
}

/**
 * Tenta enviar cada nota pendente. Para ao primeiro erro de rede (continua offline).
 * Erros definitivos (ex.: dados inválidos) ficam registrados para o usuário ver.
 */
export async function flushOutbox(send: (p: SavePayload) => Promise<unknown>): Promise<{ sent: number; remaining: OutboxEntry[] }> {
  let sent = 0
  for (const entry of loadOutbox()) {
    try {
      await send(entry.payload)
      removeFromOutbox(entry.payload.receipt.id)
      sent++
    } catch (e) {
      const entries = loadOutbox().map((x) =>
        x.payload.receipt.id === entry.payload.receipt.id
          ? { ...x, attempts: x.attempts + 1, lastError: e instanceof ApiError ? e.message : String(e) }
          : x,
      )
      persist(entries)
      if (isTransient(e)) break
    }
  }
  return { sent, remaining: loadOutbox() }
}
