/**
 * Schalter und Endpunkt der KI-Funktionen (Schreiben/Übersetzen über den
 * Server-Proxy in server/). Standard: AUS -- die öffentliche Seite bleibt ohne
 * KI-Knopf, bis `VITE_AI_ENABLED=true` gebaut wird und der Proxy läuft.
 */
export const AI_ENABLED: boolean = import.meta.env.VITE_AI_ENABLED === 'true'

/** Endpunkt des Proxys; Standard liegt unter dem Vite-`base` (/texteditor/api/ai). */
export const AI_ENDPOINT: string =
  import.meta.env.VITE_AI_ENDPOINT || `${import.meta.env.BASE_URL}api/ai`

/** Obergrenze für den gesendeten Text (muss zu AI_MAX_CHARS des Proxys passen). */
export const AI_MAX_CHARS = 40_000

/** Standardspalten fuer den CSV-Modus (Bild-Prompts); muss zu server/src/lib.ts passen. */
export const AI_CSV_COLUMNS = 'Nr; Titel; Prompt; Negativ-Prompt'

/** Zielsprachen für „Übersetzen“ (Anzeige in der jeweiligen Sprache selbst). */
export const AI_TARGET_LANGUAGES: readonly { value: string; label: string }[] = [
  { value: 'Deutsch', label: 'Deutsch' },
  { value: 'English', label: 'English' },
  { value: 'Français', label: 'Français' },
  { value: 'Español', label: 'Español' },
  { value: 'Italiano', label: 'Italiano' },
  { value: 'Português', label: 'Português' },
  { value: 'Nederlands', label: 'Nederlands' },
  { value: 'Polski', label: 'Polski' },
  { value: 'Türkçe', label: 'Türkçe' },
  { value: 'Русский', label: 'Русский' },
  { value: 'Українська', label: 'Українська' },
  { value: 'العربية', label: 'العربية' },
  { value: '中文', label: '中文' },
  { value: '日本語', label: '日本語' },
]
