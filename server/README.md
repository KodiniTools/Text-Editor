# KI-Proxy (Schreiben & Übersetzen)

Kleiner Node-Server zwischen dem Texteditor und der Anthropic API. Der API-Key liegt
**nur hier** als Umgebungsvariable -- nie im Frontend, nie im Repo. Das Frontend ruft
`POST /texteditor/api/ai` auf; nginx reicht den Pfad an diesen Prozess durch.

## Schnittstelle

`POST /texteditor/api/ai` mit JSON-Body:

| Feld             | Typ                       | Bedeutung                                         |
| ---------------- | ------------------------- | ------------------------------------------------- |
| `action`         | `"write"` / `"translate"` | Text schreiben/überarbeiten oder übersetzen       |
| `text`           | string                    | Auswahl bzw. Dokument (bei `write` optional leer) |
| `instruction`    | string                    | nur `write`: Anweisung                            |
| `targetLanguage` | string                    | nur `translate`: Zielsprache                      |
| `locale`         | `"de"` / `"en"`           | Sprache der Oberfläche                            |

Antwort: `application/x-ndjson`, eine JSON-Zeile je Ereignis:

```
{"t":"Textstück"}            // beliebig oft
{"done":true,"truncated":false}
{"error":"Meldung"}          // statt done, wenn mitten im Stream ein Fehler auftritt
```

Fehler vor dem ersten Textstück kommen als normaler JSON-Fehler mit HTTP-Status
(400 ungültig, 403 Origin, 413 zu groß, 422 abgelehnt, 429 Rate-Limit, 5xx Upstream).
`GET /texteditor/api/ai/health` liefert `{"ok":true,"model":"..."}`.

## Private Installation nur für dich (empfohlen)

Die KI-Version läuft als **zweite Kopie** unter `https://kodinitools.com/texteditor-ki/` mit
nginx-Passwortschutz; die öffentliche Seite unter `/texteditor/` bleibt ohne KI.

```bash
# 1. Proxy wie unten einrichten, in /etc/kodini/ai-proxy.env zusätzlich:
#    AI_PATH=/texteditor-ki/api/ai
# 2. Passwort anlegen (Paket apache2-utils) und nginx-Block einbinden:
sudo htpasswd -c /etc/nginx/.htpasswd-texteditor-ki kodini
#    -> deploy/nginx-texteditor-ki.conf in den server-Block, dann: sudo nginx -t && sudo nginx -s reload
# 3. Bauen und ausliefern (Ziel /var/www/kodinitools.com/texteditor-ki/):
BASE_PATH=/texteditor-ki/ VITE_AI_ENABLED=true /opt/kodini-build/texteditor/deploy/deploy.sh
```

Der normale Aufruf `deploy.sh` ohne Variablen baut weiterhin die öffentliche Seite ohne KI.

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

nginx: für die private Kopie `deploy/nginx-texteditor-ki.conf` (siehe oben). Soll die KI
stattdessen **öffentlich** unter `/texteditor/` laufen (alle Besucher nutzen deinen Key),
den Block `location ^~ /texteditor/api/` aus `deploy/nginx-texteditor.conf` einbinden und
mit `VITE_AI_ENABLED=true ./deploy/deploy.sh` bauen. Ohne den Schalter bleibt der KI-Knopf
ausgeblendet.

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
