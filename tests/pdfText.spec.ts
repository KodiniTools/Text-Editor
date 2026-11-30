import { describe, expect, it } from 'vitest'
import { isPdfFile, pageToText, pagesToText } from '@/utils/pdfText'

describe('isPdfFile', () => {
  it('erkennt PDFs an MIME-Typ oder Endung', () => {
    expect(isPdfFile(new File([''], 'brief.pdf', { type: 'application/pdf' }))).toBe(true)
    expect(isPdfFile(new File([''], 'BRIEF.PDF', { type: '' }))).toBe(true)
    expect(isPdfFile(new File([''], 'brief.txt', { type: 'text/plain' }))).toBe(false)
  })
})

describe('pageToText', () => {
  it('setzt Stuecke einer Zeile zusammen und bricht bei hasEOL um', () => {
    const text = pageToText([
      { str: 'Hallo ', transform: [1, 0, 0, 1, 10, 700] },
      { str: 'Welt', transform: [1, 0, 0, 1, 50, 700], hasEOL: true },
      { str: 'Zweite Zeile', transform: [1, 0, 0, 1, 10, 680] },
    ])
    expect(text).toBe('Hallo Welt\nZweite Zeile')
  })

  it('bricht auch ohne hasEOL um, wenn die Grundlinie springt', () => {
    const text = pageToText([
      { str: 'Oben', transform: [1, 0, 0, 1, 10, 700] },
      { str: 'Unten', transform: [1, 0, 0, 1, 10, 650] },
    ])
    expect(text).toBe('Oben\nUnten')
  })

  it('behaelt Leerzeilen (Absaetze), aber hoechstens eine', () => {
    const text = pageToText([
      { str: 'A', hasEOL: true },
      { str: '', hasEOL: true },
      { str: '', hasEOL: true },
      { str: '', hasEOL: true },
      { str: 'B', hasEOL: true },
    ])
    expect(text).toBe('A\n\nB')
  })

  it('liefert fuer eine Seite ohne Text einen leeren String', () => {
    expect(pageToText([])).toBe('')
    expect(pageToText([{ str: '  ' }])).toBe('')
  })
})

describe('pagesToText', () => {
  it('trennt Seiten mit einer Leerzeile und laesst leere Seiten weg', () => {
    expect(pagesToText(['Seite 1', '', 'Seite 3'])).toBe('Seite 1\n\nSeite 3')
  })
})
