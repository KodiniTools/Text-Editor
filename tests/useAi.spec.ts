import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useAi } from '@/composables/useAi'

function ndjsonResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c))
      controller.close()
    },
  })
  return new Response(body, { status })
}

afterEach(() => vi.unstubAllGlobals())

describe('useAi', () => {
  it('streamt den Text in output und meldet am Ende hasResult', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ndjsonResponse(['{"t":"Hal"}\n', '{"t":"lo"}\n{"done":true,"truncated":false}\n']),
      ),
    )
    const ai = useAi('/api/ai')
    const pending = ai.run({ action: 'write', text: '', instruction: 'Hi', locale: 'de' })
    expect(ai.running.value).toBe(true)
    const result = await pending
    expect(result).toEqual({ text: 'Hallo', truncated: false })
    expect(ai.output.value).toBe('Hallo')
    expect(ai.running.value).toBe(false)
    expect(ai.error.value).toBeNull()
    expect(ai.hasResult.value).toBe(true)
  })

  it('meldet jeden Zwischenstand an onDelta (Direkt-Schreiben)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ndjsonResponse(['{"t":"Hal"}\n', '{"t":"lo"}\n{"done":true,"truncated":false}\n']),
      ),
    )
    const ai = useAi('/api/ai')
    const seen: string[] = []
    await ai.run(
      { action: 'write', text: '', instruction: 'Hi', locale: 'de' },
      { onDelta: (soFar) => seen.push(soFar) },
    )
    expect(seen).toEqual(['Hal', 'Hallo'])
  })

  it('legt HTTP-Fehler in error ab und liefert null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Zu lang' }), { status: 400 })),
    )
    const ai = useAi('/api/ai')
    expect(await ai.run({ action: 'write', text: 'x', instruction: 'y', locale: 'de' })).toBeNull()
    expect(ai.error.value?.code).toBe('http')
    expect(ai.error.value?.message).toBe('Zu lang')
    expect(ai.hasResult.value).toBe(false)
  })

  it('cancel bricht ab, ohne einen Fehler zu setzen; der Teiltext bleibt', async () => {
    let release: (() => void) | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            release = () => reject(new DOMException('abort', 'AbortError'))
            init?.signal?.addEventListener('abort', () => release?.())
          }),
      ),
    )
    const ai = useAi('/api/ai')
    const pending = ai.run({
      action: 'translate',
      text: 'Hi',
      targetLanguage: 'English',
      locale: 'de',
    })
    await nextTick()
    ai.cancel()
    expect(await pending).toBeNull()
    expect(ai.running.value).toBe(false)
    expect(ai.error.value).toBeNull()
  })

  it('reset leert Ausgabe und Fehler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    )
    const ai = useAi('/api/ai')
    await ai.run({ action: 'write', text: 'x', instruction: 'y', locale: 'en' })
    expect(ai.error.value).not.toBeNull()
    ai.reset()
    expect(ai.error.value).toBeNull()
    expect(ai.output.value).toBe('')
  })
})
