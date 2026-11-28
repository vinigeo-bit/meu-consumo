import { ApiError, callApi, withRetry } from './api'

const settings = { url: 'https://script.google.com/macros/s/abc/exec', token: 't' }
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

afterEach(() => vi.unstubAllGlobals())

describe('callApi', () => {
  it('envia ação e token como text/plain e devolve os dados', async () => {
    const fetchMock = vi.fn(() => json({ ok: true, data: { pong: 1 } }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(callApi(settings, 'ping')).resolves.toEqual({ pong: 1 })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' })
    expect(JSON.parse(init.body as string)).toEqual({ token: 't', action: 'ping', payload: {} })
  })
  it('converte erro do servidor em ApiError com código', async () => {
    vi.stubGlobal('fetch', () => json({ ok: false, error: { code: 'DUPLICATE', message: 'dup', details: { id: 'r1' } } }))
    await expect(callApi(settings, 'saveReceipt')).rejects.toMatchObject({ code: 'DUPLICATE', details: { id: 'r1' } })
  })
  it('identifica falta de conexão e resposta que não é JSON', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(callApi(settings, 'ping')).rejects.toMatchObject({ code: 'NETWORK' })
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('<html>login</html>', { status: 200 })))
    await expect(callApi(settings, 'ping')).rejects.toMatchObject({ code: 'BAD_RESPONSE' })
  })
})

describe('withRetry', () => {
  it('repete só falhas transitórias', async () => {
    const sleep = vi.fn(() => Promise.resolve())
    let n = 0
    const fn = vi.fn(async () => { if (n++ < 2) throw new ApiError('NETWORK', 'x'); return 'ok' })
    await expect(withRetry(fn, 2, 10, sleep)).resolves.toBe('ok')
    expect(sleep).toHaveBeenCalledTimes(2)
    const fatal = vi.fn(async () => { throw new ApiError('INVALID', 'x') })
    await expect(withRetry(fatal, 2, 10, sleep)).rejects.toMatchObject({ code: 'INVALID' })
    expect(fatal).toHaveBeenCalledTimes(1)
  })
})
