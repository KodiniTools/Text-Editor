/**
 * KI-Proxy des Kodini Texteditors.
 *
 * Nimmt POST <AI_PATH> (Standard /texteditor/api/ai) vom Frontend an, ruft die
 * Anthropic API mit dem Server-Key auf und streamt die Antwort als NDJSON
 * zurueck ({"t":"..."} je Textstueck, {"done":true,...} am Ende,
 * {"error":"..."} bei Fehlern). Der Key kommt ausschliesslich aus der
 * Umgebung (ANTHROPIC_API_KEY); das Frontend sieht ihn nie.
 *
 * Start: npm run build && ANTHROPIC_API_KEY=... node dist/index.js
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import Anthropic from '@anthropic-ai/sdk'
import {
  DEFAULT_LIMITS,
  RateLimiter,
  buildPrompt,
  ndjson,
  originAllowed,
  parseAiRequest,
  parseList,
} from './lib.js'

const HOST = process.env.AI_HOST ?? '127.0.0.1'
const PORT = Number(process.env.AI_PORT ?? 8787)
const PATH = process.env.AI_PATH ?? '/texteditor/api/ai'
const MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-opus-5-5'
const MAX_CHARS = Number(process.env.AI_MAX_CHARS ?? DEFAULT_LIMITS.maxChars)
const RATE_PER_MINUTE = Number(process.env.AI_RATE_PER_MINUTE ?? 20)
const ALLOWED_ORIGINS = parseList(process.env.AI_ALLOWED_ORIGINS)
/** Groesste akzeptierte Body-Groesse (Text + Anweisung + JSON-Rahmen). */
const MAX_BODY_BYTES = MAX_CHARS * 4 + 16_384
/** Harte Obergrenze je Anfrage, damit ein haengender Upstream den Prozess nicht blockiert. */
const REQUEST_TIMEOUT_MS = 5 * 60_000

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY fehlt -- der Proxy startet nicht.')
  process.exit(1)
}

const client = new Anthropic({ timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 })
const limiter = new RateLimiter(RATE_PER_MINUTE)

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function clientIp(req: IncomingMessage): string {
  // nginx setzt X-Real-IP (siehe deploy/nginx-texteditor.conf); sonst Socket.
  const real = req.headers['x-real-ip']
  if (typeof real === 'string' && real) return real
  return req.socket.remoteAddress ?? 'unknown'
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        resolve(null)
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Nutzerfreundliche Meldung + HTTP-Status fuer einen Upstream-Fehler. */
function describeError(err: unknown): { status: number; message: string } {
  if (err instanceof Anthropic.RateLimitError) {
    return { status: 429, message: 'Der KI-Dienst ist gerade ausgelastet. Bitte kurz warten.' }
  }
  if (
    err instanceof Anthropic.AuthenticationError ||
    err instanceof Anthropic.PermissionDeniedError
  ) {
    return { status: 500, message: 'KI-Dienst falsch konfiguriert (Zugang abgelehnt).' }
  }
  if (err instanceof Anthropic.BadRequestError) {
    return { status: 400, message: 'Die Anfrage wurde vom KI-Dienst abgelehnt.' }
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return { status: 504, message: 'Zeitüberschreitung beim KI-Dienst.' }
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return { status: 502, message: 'KI-Dienst nicht erreichbar.' }
  }
  if (err instanceof Anthropic.APIError) {
    return { status: 502, message: 'Fehler beim KI-Dienst.' }
  }
  return { status: 500, message: 'Unerwarteter Fehler.' }
}

async function handleAi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!originAllowed(req.headers.origin, ALLOWED_ORIGINS)) {
    json(res, 403, { error: 'Origin nicht erlaubt' })
    return
  }
  if (!limiter.allow(clientIp(req))) {
    json(res, 429, { error: 'Zu viele Anfragen. Bitte eine Minute warten.' })
    return
  }
  const raw = await readBody(req)
  if (raw === null) {
    json(res, 413, { error: 'Anfrage zu groß' })
    return
  }
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    json(res, 400, { error: 'Ungültiges JSON' })
    return
  }
  const parsed = parseAiRequest(body, { maxChars: MAX_CHARS })
  if (!parsed.ok) {
    json(res, 400, { error: parsed.error })
    return
  }
  const prompt = buildPrompt(parsed.request)

  // Streaming: Thinking bleibt adaptiv (Standard), Tiefe ueber effort.
  // Server-seitiger Fallback, falls ein Sicherheitsfilter die Anfrage ablehnt.
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 16_000,
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.user }],
    output_config: { effort: prompt.effort },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  })

  // Abbruch durch den Nutzer (AbortController im Frontend) -> Upstream stoppen.
  // Bewusst res.on('close'), nicht req: das Request-Objekt meldet 'close' schon,
  // sobald der Body gelesen ist, also lange vor einem echten Verbindungsabbruch.
  res.on('close', () => {
    if (!res.writableEnded) stream.abort()
  })

  let headersSent = false
  const begin = (): void => {
    if (headersSent) return
    headersSent = true
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    })
  }

  try {
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        begin()
        res.write(ndjson({ t: event.delta.text }))
      }
    }
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') {
      const line = ndjson({ error: 'Diese Anfrage kann der KI-Dienst nicht bearbeiten.' })
      if (headersSent) res.end(line)
      else json(res, 422, { error: 'Diese Anfrage kann der KI-Dienst nicht bearbeiten.' })
      return
    }
    begin()
    res.end(ndjson({ done: true, truncated: message.stop_reason === 'max_tokens' }))
  } catch (err) {
    if (err instanceof Anthropic.APIUserAbortError || res.destroyed) {
      if (!res.writableEnded) res.end()
      return
    }
    const { status, message } = describeError(err)
    console.error(`[ai-proxy] ${status}: ${err instanceof Error ? err.message : String(err)}`)
    if (headersSent) res.end(ndjson({ error: message }))
    else json(res, status, { error: message })
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (req.method === 'GET' && url.pathname === `${PATH}/health`) {
    json(res, 200, { ok: true, model: MODEL })
    return
  }
  if (url.pathname !== PATH) {
    json(res, 404, { error: 'Nicht gefunden' })
    return
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    json(res, 405, { error: 'Nur POST' })
    return
  }
  handleAi(req, res).catch((err: unknown) => {
    console.error('[ai-proxy] unbehandelt:', err)
    if (!res.headersSent) json(res, 500, { error: 'Unerwarteter Fehler.' })
    else if (!res.writableEnded) res.end()
  })
})

server.listen(PORT, HOST, () => {
  console.log(`[ai-proxy] lauscht auf http://${HOST}:${PORT}${PATH} (Modell ${MODEL})`)
})
