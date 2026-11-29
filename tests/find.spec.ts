import { describe, expect, it } from 'vitest'
import { buildSearchRegex, countMatches, escapeRegExp } from '@/utils/find'

const base = { caseSensitive: false, wholeWord: false, regex: false }

describe('find utils', () => {
  it('escaped Sonderzeichen', () => {
    expect(escapeRegExp('a.b*c')).toBe('a\\.b\\*c')
  })
  it('leerer Begriff -> null', () => {
    expect(buildSearchRegex('', base)).toBeNull()
  })
  it('ungueltiges Regex -> null', () => {
    expect(buildSearchRegex('(', { ...base, regex: true })).toBeNull()
  })
  it('zaehlt case-insensitiv', () => {
    expect(countMatches('Test test TEST', 'test', base)).toBe(3)
  })
  it('case-sensitiv', () => {
    expect(countMatches('Test test TEST', 'test', { ...base, caseSensitive: true })).toBe(1)
  })
  it('ganzes Wort', () => {
    expect(countMatches('cat category cat', 'cat', { ...base, wholeWord: true })).toBe(2)
  })
  it('ganzes Wort mit Umlaut oder Akzent am Wortrand', () => {
    const text = 'Wir gehen über die Brücke, ade Café. Überall Cafés.'
    const ww = { ...base, wholeWord: true }
    expect(countMatches(text, 'über', ww)).toBe(1)
    expect(countMatches(text, 'Café', ww)).toBe(1)
    expect(countMatches(text, 'Brücke', ww)).toBe(1)
    // Teilwoerter bleiben ausgeschlossen ("Überall", "Cafés").
    expect(countMatches('Überall überzeugt', 'über', ww)).toBe(0)
    expect(countMatches('Cafés', 'Café', ww)).toBe(0)
  })
  it('ganzes Wort mit Regex-Alternative gilt fuer jede Alternative', () => {
    expect(countMatches('ab xab abx b', 'a|b', { ...base, regex: true, wholeWord: true })).toBe(1)
  })
  it('regex-modus', () => {
    expect(countMatches('a1 b2 c3', '\\d', { ...base, regex: true })).toBe(3)
  })
})
