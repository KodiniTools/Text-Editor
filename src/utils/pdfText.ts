/**
 * Text aus PDF-Dateien (KI-Version): reine Helfer ohne pdf.js-Abhaengigkeit,
 * damit sie sich mit Vitest testen lassen. Das eigentliche Laden der PDF
 * uebernimmt utils/pdfImport.ts (laedt pdf.js erst bei Bedarf).
 */

/** PDF-Datei? (nach MIME-Typ oder Endung). */
export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/** Das, was pdf.js pro Textstueck liefert (nur die genutzten Felder). */
export interface PdfTextItem {
  str: string
  /** Zeilenende laut pdf.js (naechstes Stueck beginnt eine neue Zeile). */
  hasEOL?: boolean
  /** Transformationsmatrix; [5] ist die Grundlinie (y) auf der Seite. */
  transform?: number[]
}

/**
 * Setzt die Textstuecke einer Seite zu Zeilen zusammen. Zeilenwechsel erkennt
 * pdf.js meist selbst (hasEOL); zur Sicherheit zaehlt zusaetzlich ein Sprung
 * der Grundlinie. Woerter, die pdf.js ohne Leerzeichen aneinanderreiht, werden
 * nicht geraten -- sie bleiben, wie sie in der PDF stehen.
 */
export function pageToText(items: readonly PdfTextItem[]): string {
  const lines: string[] = []
  let line = ''
  let lastY: number | null = null
  for (const item of items) {
    const y = item.transform?.[5]
    if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 1 && line !== '') {
      lines.push(line)
      line = ''
    }
    line += item.str
    if (item.hasEOL) {
      lines.push(line)
      line = ''
    }
    if (y !== undefined) lastY = y
  }
  if (line !== '') lines.push(line)
  return lines
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Seiten zu einem Dokument: Leerzeile zwischen den Seiten, leere Seiten fallen weg. */
export function pagesToText(pages: readonly string[]): string {
  return pages.filter((p) => p.trim() !== '').join('\n\n')
}
