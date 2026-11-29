export interface FindOptions {
  caseSensitive: boolean
  wholeWord: boolean
  regex: boolean
}

/** Escaped Regex-Sonderzeichen fuer Literal-Suche. */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Baut ein RegExp aus Suchbegriff + Optionen.
 * Gibt null zurueck bei leerem Begriff oder ungueltigem Regex.
 */
export function buildSearchRegex(query: string, opts: FindOptions, global = false): RegExp | null {
  if (query === '') return null
  const base = opts.regex ? query : escapeRegExp(query)
  const flags = `${global ? 'g' : ''}${opts.caseSensitive ? '' : 'i'}`
  // Ganzes Wort: `\b` kennt in JavaScript nur ASCII-Buchstaben -- "über" oder
  // "Café" wuerden nie gefunden. Mit u-Flag deshalb Unicode-Wortgrenzen ueber
  // Lookarounds (Buchstabe, Ziffer, Unterstrich zaehlen zum Wort).
  const unicodePattern = opts.wholeWord
    ? `(?<![\\p{L}\\p{N}_])(?:${base})(?![\\p{L}\\p{N}_])`
    : base
  try {
    return new RegExp(unicodePattern, `${flags}u`)
  } catch {
    // 'u'-Flag kann bei manchen (Regex-)Patterns scheitern -> ohne u erneut
    // versuchen; dort bleibt fuer "Ganzes Wort" nur die ASCII-Grenze.
    try {
      return new RegExp(opts.wholeWord ? `\\b(?:${base})\\b` : base, flags)
    } catch {
      return null
    }
  }
}

/** Zaehlt alle Treffer im Text. */
export function countMatches(text: string, query: string, opts: FindOptions): number {
  const re = buildSearchRegex(query, opts, true)
  if (!re) return 0
  return (text.match(re) ?? []).length
}
