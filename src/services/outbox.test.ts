import { enqueue, flushOutbox, loadOutbox } from './outbox'
import { ApiError } from './api'
import type { SavePayload } from '../lib/draft'

const payload = (id: string) => ({ receipt: { id }, store: {}, products: [], priceHistory: [] }) as unknown as SavePayload

beforeEach(() => localStorage.clear())

describe('outbox', () => {
  it('enfileira sem repetir a mesma nota', () => {
    enqueue(payload('a'))
    enqueue(payload('a'))
    enqueue(payload('b'))
    expect(loadOutbox().map((e) => e.payload.receipt.id)).toEqual(['a', 'b'])
  })
  it('envia pendentes e para ao primeiro erro de rede', async () => {
    enqueue(payload('a'))
    enqueue(payload('b'))
    enqueue(payload('c'))
    const send = vi.fn(async (p: SavePayload) => { if (p.receipt.id === 'b') throw new ApiError('NETWORK', 'off') })
    const r = await flushOutbox(send)
    expect(r.sent).toBe(1)
    expect(send).toHaveBeenCalledTimes(2)
    expect(r.remaining.map((e) => [e.payload.receipt.id, e.attempts])).toEqual([['b', 1], ['c', 0]])
  })
  it('mantém notas com erro definitivo e segue com as demais', async () => {
    enqueue(payload('a'))
    enqueue(payload('b'))
    const r = await flushOutbox(async (p) => { if (p.receipt.id === 'a') throw new ApiError('INVALID', 'Data inválida') })
    expect(r.sent).toBe(1)
    expect(r.remaining[0]).toMatchObject({ attempts: 1, lastError: 'Data inválida' })
  })
})
