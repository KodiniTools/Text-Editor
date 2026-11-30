/**
 * Client für den KI-Proxy (server/): schickt die Anfrage per fetch und liest den
 * NDJSON-Stream Stück für Stück. Kein API-Key im Browser -- der liegt nur beim
 * Proxy. Abbruch über AbortSignal; Fehler kommen als AiError mit `code`.
 */

export type AiAction = 'write' | 'translate' | 'csv'

export interface AiRequest {
  action: AiAction
  text: string
  /** `write`: Anweisung; `csv`: gewuenschte Spalten. */
  instruction?: string
  targetLanguage?: string
  locale: 'de' | 'en'
}

export type AiErrorCode = 'aborted' | 'network' | 'http' | 'server' | 'protocol'

export class AiError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'AiError'
  }
}

export interface AiResult {
  text: string
  /** Antwort wurde vom Modell wegen der Token-Grenze abgeschnitten. */
  truncated: boolean
}

export interface StreamOptions {
  endpoint: string
  signal?: AbortSignal
  /** Wird für jedes Textstück aufgerufen (Live-Anzeige). */
  onDelta?: (chunk: string, soFar: string) => void
  /** Testbar: eigenes fetch. */
  fetchImpl?: typeof fetch
}

type Line = { t?: unknown; done?: unknown; truncated?: unknown; error?: unknown }

/** Verarbeitet eine NDJSON-Zeile; gibt das Ende-Ergebnis zurück, sobald `done` kam. */
function applyLine(
  raw: string,
  state: { text: string },
  onDelta?: StreamOptions['onDelta'],
): AiResult | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  let line: Line
  try {
    line = JSON.parse(trimmed) as Line
  } catch {
    throw new AiError('protocol', 'Ungültige Antwort des KI-Dienstes')
  }
  if (typeof line.error === 'string') throw new AiError('server', line.error)
  if (typeof line.t === 'string') {
    state.text += line.t
    onDelta?.(line.t, state.text)
    return null
  }
  if (line.done === true) return { text: state.text, truncated: line.truncated === true }
  return null
}

/** Liest die Fehlermeldung einer Nicht-200-Antwort (JSON `{error}` oder Statustext). */
async function httpError(res: Response): Promise<AiError> {
  let message = `Fehler ${res.status}`
  try {
    const body = (await res.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error) message = body.error
  } catch {
    /* kein JSON */
  }
  return new AiError('http', message, res.status)
}

/**
 * Startet die Anfrage und liefert am Ende den vollständigen Text.
 * Wirft AiError: `aborted` (Nutzer), `network`, `http` (Status vor dem Stream),
 * `server` (Fehlerzeile im Stream), `protocol` (kaputte Antwort).
 */
export async function streamAi(request: AiRequest, opts: StreamOptions): Promise<AiResult> {
  const doFetch = opts.fetchImpl ?? fetch
  let res: Response
  try {
    res = await doFetch(opts.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
      body: JSON.stringify(request),
      signal: opts.signal,
    })
  } catch (err) {
    if (opts.signal?.aborted) throw new AiError('aborted', 'Abgebrochen')
    throw new AiError('network', err instanceof Error ? err.message : 'Netzwerkfehler')
  }
  if (!res.ok) throw await httpError(res)
  if (!res.body) throw new AiError('protocol', 'Leere Antwort des KI-Dienstes')

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const state = { text: '' }
  let buffer = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let nl = buffer.indexOf('\n')
      while (nl !== -1) {
        const result = applyLine(buffer.slice(0, nl), state, opts.onDelta)
        buffer = buffer.slice(nl + 1)
        if (result) return result
        nl = buffer.indexOf('\n')
      }
    }
    buffer += decoder.decode()
    const result = applyLine(buffer, state, opts.onDelta)
    if (result) return result
  } catch (err) {
    if (err instanceof AiError) throw err
    if (opts.signal?.aborted) throw new AiError('aborted', 'Abgebrochen')
    throw new AiError('network', err instanceof Error ? err.message : 'Verbindung unterbrochen')
  }
  if (opts.signal?.aborted) throw new AiError('aborted', 'Abgebrochen')
  // Stream endete ohne done-Zeile (Verbindung weg): Teiltext nicht als fertig ausgeben.
  throw new AiError('network', 'Verbindung unterbrochen')
}
