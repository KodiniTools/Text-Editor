# KI-Proxy (Schreiben & Übersetzen)

Kleiner Node-Server zwischen dem Texteditor und der Anthropic API. Der API-Key liegt
**nur hier** als Umgebungsvariable -- nie im Frontend, nie im Repo. Das Frontend ruft
`POST /texteditor/api/ai` auf; nginx reicht den Pfad an diesen Prozess durch.

## Schnittstelle

`POST /texteditor/api/ai` mit JSON-Body:

| Feld             | Typ                      | Bedeutung                                              |
| ---------------- | ------------------------ | ------------------------------------------------------ |
| `action`         | `"write"` / `"translate"` | Text schreiben/überarbeiten oder übersetzen            |
| `text`           | string                   | Auswahl bzw. Dokument (bei `write` optional leer)      |
| `instruction`    | string                   | nur `write`: Anweisung                                 |
| `targetLanguage` | string                   | nur `translate`: Zielsprache                           |
| `locale`         | `"de"` / `"en"`          | Sprache der Oberfläche                                 |

Antwort: `application/x-ndjson`, eine JSON-Zeile je Ereignis:

```
{"t":"Textstück"}            // beliebig oft
{"done":true,"truncated":false}
{"error":"Meldung"}          // statt done, wenn mitten im Stream ein Fehler auftritt
```

Fehler vor dem ersten Textstück kommen als normaler JSON-Fehler mit HTTP-Status
(400 ungültig, 403 Origin, 413 zu groß, 422 abgelehnt, 429 Rate-Limit, 5xx Upstream).
`GET /texteditor/api/ai/health` liefert `{"ok":true,"model":"..."}`.

## Betrieb auf dem VPS

```bash
cd /opt/kodini-build/texteditor/server
npm ci --no-audit --no-fund
npm run build                      # -> dist/index.js

sudo mkdir -p /etc/kodini
sudo install -m 600 -o www-data .env.example /etc/kodini/ai-proxy.env
sudo nano /etc/kodini/ai-proxy.env # ANTHROPIC_API_KEY eintragen

sudo cp kodini-ai-proxy.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kodini-ai-proxy
curl -s http://127.0.0.1:8787/texteditor/api/ai/health
```

nginx: den Block `location ^~ /texteditor/api/` aus `deploy/nginx-texteditor.conf`
einbinden und `nginx -s reload`. Danach das Frontend mit `VITE_AI_ENABLED=true` bauen
(z. B. in `/opt/kodini-build/texteditor/.env.production.local`), sonst bleibt der
KI-Knopf ausgeblendet.

Umgebungsvariablen: siehe `.env.example` (`ANTHROPIC_MODEL`, `AI_PORT`, `AI_MAX_CHARS`,
`AI_RATE_PER_MINUTE`, `AI_ALLOWED_ORIGINS`).

## Lokal entwickeln

```bash
cd server && npm install && ANTHROPIC_API_KEY=sk-ant-... npm run dev
# zweites Terminal, Projektwurzel:
VITE_AI_ENABLED=true npm run dev   # Vite leitet /texteditor/api/ an 127.0.0.1:8787 weiter
```

## Sicherheit

- Key nur in der Umgebung; der Prozess lauscht nur auf `127.0.0.1`.
- Rate-Limit je IP (Standard 20/min), Body-Grenze, optional Origin-Allowlist.
- Nutzertext steht im Prompt in einem eigenen `<text>`-Block und gilt als Material,
  nicht als Anweisung. Ablehnungen des Modells (`refusal`) werden als Fehler gemeldet;
  ein server-seitiger Fallback (`fallbacks: "default"`) ist aktiviert.
- Der Proxy speichert nichts; Dokumente bleiben wie bisher im Browser.
