/**
 * Hellgold-Buttons (kodini-buttons-gold.css): Werte wie Kodinitools-Home #568,
 * Kontraste nach WCAG 2.2 und Abwesenheit des alten Dunkelgold-Verlaufs.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { contrastRatio } from '@/design-system/__tests__/tokenTestUtils'

const STYLES = join(__dirname, '..', 'src', 'styles')
const css = readFileSync(join(STYLES, 'kodini-buttons-gold.css'), 'utf8')

/** Liest die Custom Properties eines Blocks (erste Fundstelle des Selektors). */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))
  const vars: Record<string, string> = {}
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
  return vars
}

const dark = block(':root')
const light = block('.light-theme')
const INK = '#2a1a04'
const stops = (t: Record<string, string>, kind: '' | 'hover-' | 'active-') =>
  [1, 2, 3].map((i) => t[`--btn-gold-${kind}${i}`])

describe('Hellgold-Buttons: Token-Werte', () => {
  it('Dunkel: Stufen und Schrift wie Home #568', () => {
    expect(stops(dark, '')).toEqual(['#f1deba', '#e3c798', '#d3ab6f'])
    expect(stops(dark, 'hover-')).toEqual(['#e6cca0', '#d8b37a', '#cc9e5c'])
    expect(dark['--btn-gold-text']).toBe(INK)
    expect(dark['--btn-gold-contour']).toBe('none')
  })

  it('Hell: Stufen, weisse Schrift mit Kontur und Rahmen #7a5218', () => {
    expect(stops(light, '')).toEqual(['#f7e8c9', '#ecd6ae', '#dcba85'])
    expect(stops(light, 'hover-')).toEqual(['#efdcb6', '#e0c290', '#d2a96b'])
    expect(light['--btn-gold-text']).toBe('#ffffff')
    expect(light['--btn-gold-ink']).toBe(INK)
    expect(light['--btn-gold-contour'].match(/var\(--btn-gold-ink\)/g)).toHaveLength(8)
    expect(light['--btn-gold-border']).toBe('#7a5218')
  })

  it('deklariert die Verlaeufe (mit var()) in beiden Themes', () => {
    for (const t of [dark, light]) {
      for (const v of ['--btn-gold-bg', '--btn-gold-bg-hover', '--btn-gold-bg-active']) {
        expect(t[v]).toContain('var(--btn-gold-')
      }
    }
  })
})

describe('Hellgold-Buttons: Kontrast (WCAG 2.2)', () => {
  it('Dunkel: Schrift auf allen Goldstufen >= 6,8:1', () => {
    for (const bg of [...stops(dark, ''), ...stops(dark, 'hover-'), ...stops(dark, 'active-')]) {
      expect(contrastRatio(INK, bg)).toBeGreaterThanOrEqual(6.8)
    }
  })

  it('Hell: Kontur gegen Gold >= 6,8:1, Weiss gegen Kontur >= 16,8:1', () => {
    for (const bg of [...stops(light, ''), ...stops(light, 'hover-'), ...stops(light, 'active-')]) {
      expect(contrastRatio(INK, bg)).toBeGreaterThanOrEqual(6.8)
    }
    expect(contrastRatio('#ffffff', INK)).toBeGreaterThanOrEqual(16.8)
  })

  it('Hell: Rahmen hebt sich von hellen Flaechen ab (1.4.11, >= 6,3:1)', () => {
    for (const page of ['#f6f5f1', '#ffffff']) {
      expect(contrastRatio(light['--btn-gold-border'], page)).toBeGreaterThanOrEqual(6.3)
    }
  })

  it('Fokusring >= 3:1 gegen die Seite', () => {
    expect(contrastRatio(light['--btn-gold-focus'], '#f6f5f1')).toBeGreaterThanOrEqual(3)
    expect(contrastRatio(dark['--btn-gold-focus'], '#0a1324')).toBeGreaterThanOrEqual(3)
  })
})

describe('Hellgold-Buttons: Altbestand', () => {
  it('kein Dunkelgold-Verlauf (--kt-gold-*, #9c6c26, #4a2f0a) mehr in src/styles', () => {
    const hits = readdirSync(STYLES)
      .filter((f) => f.endsWith('.css'))
      .filter((f) => /--kt-gold|#9c6c26|#4a2f0a/i.test(readFileSync(join(STYLES, f), 'utf8')))
    expect(hits).toEqual([])
  })

  it('wird in main.ts nach den uebrigen Stylesheets eingebunden', () => {
    const main = readFileSync(join(__dirname, '..', 'src', 'main.ts'), 'utf8')
    expect(main.indexOf("'./styles/kodini-buttons-gold.css'")).toBeGreaterThan(
      main.indexOf("'./styles/kodini-document.css'"),
    )
  })
})
