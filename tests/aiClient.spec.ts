import { describe, expect, it } from 'vitest'
import { AiError, streamAi, type AiRequest } from '@/utils/aiClient'

const REQ: AiRequest = { action: 'write', text: 'Hallo', instruction: 'Kuerzer', locale: 'de' }

/** Baut eine NDJSON-Antwort aus beliebig geschnittenen Chunks. */
function ndjsonResponse(chunks: string[], init: ResponseInit = {}): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c))
      controller.close()
    },
  })
  return new Response(body, { status: 200, ...init })
}

function fetchWith(res: Response | (() => Response)): typeof fetch {
  return async () => (typeof res === 'function' ? res() : res)
}

describe('streamAi', () => {
  it('setzt Textstuecke zusammen und meldet jedes Delta', async () => {
    const deltas: string[] = []
    const result = await streamAi(REQ, {
      endpoint: '/api/ai',
      fetchImpl: fetchWith(
        ndjsonResponse(['{"t":"Hal"}\n{"t":"lo"}\n', '{"done":true,"truncated":false}\n']),
      ),
      onDelta: (chunk) => deltas.push(chunk),
    })
    expect(result).toEqual({ text: 'Hallo', truncated: false })
    expect(deltas).toEqual(['Hal', 'lo'])
  })

  it('verkraftet Zeilen, die ueber Chunk-Grenzen gehen', async () => {
    const result = await streamAi(REQ, {
      endpoint: '/api/ai',
      fetchImpl: fetchWith(
        ndjsonResponse(['{"t":"A', 'B"}\n{"do', 'ne":true,"truncated":true}\n']),
      ),
    })
    expect(result).toEqual({ text: 'AB', truncated: true })
  })

  it('wirft bei einer Fehlerzeile im Stream einen server-Fehler', async () => {
    await expect(
      streamAi(REQ, {
        endpoint: '/api/ai',
        fetchImpl: fetchWith(ndjsonResponse(['{"t":"x"}\n{"error":"Abgelehnt"}\n'])),
      }),
    ).rejects.toMatchObject({ code: 'server', message: 'Abgelehnt' } satisfies Partial<AiError>)
  })

  it('liest die Fehlermeldung einer HTTP-Fehlantwort', async () => {
    const res = new Response(JSON.stringify({ error: 'Zu viele Anfragen' }), { status: 429 })
    await expect(
      streamAi(REQ, { endpoint: '/api/ai', fetchImpl: fetchWith(res) }),
    ).rejects.toMatchObject({ code: 'http', status: 429, message: 'Zu viele Anfragen' })
  })

  it('meldet einen Abbruch ohne done-Zeile als Verbindungsfehler', async () => {
    await expect(
      streamAi(REQ, { endpoint: '/api/ai', fetchImpl: fetchWith(ndjsonResponse(['{"t":"x"}\n'])) }),
    ).rejects.toMatchObject({ code: 'network' })
  })

  it('meldet einen Nutzer-Abbruch als aborted', async () => {
    const controller = new AbortController()
    const fetchImpl: typeof fetch = async (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('abort', 'AbortError')),
        )
      })
    const pending = streamAi(REQ, { endpoint: '/api/ai', signal: controller.signal, fetchImpl })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
  })

  it('sendet die Anfrage als JSON per POST', async () => {
    let seen: { url: string; init?: RequestInit } | null = null
    const fetchImpl: typeof fetch = async (url, init) => {
      seen = { url: String(url), init }
      return ndjsonResponse(['{"done":true,"truncated":false}\n'])
    }
    await streamAi(REQ, { endpoint: '/texteditor/api/ai', fetchImpl })
    expect(seen!.url).toBe('/texteditor/api/ai')
    expect(seen!.init?.method).toBe('POST')
    expect(JSON.parse(String(seen!.init?.body))).toEqual(REQ)
  })
})
