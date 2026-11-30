import { describe, expect, it } from 'vitest'
import { maskImageCutouts } from '@/utils/exportPdf'
import { pageImageClip } from '@/utils/renderPages'

// A4: Rand 68 px, Inhaltsbreite 658 px, Seitenschritt 972 px (36 Zeilen a 27 px).
const MARGIN = 68
const CONTENT_W = 658
const STEP = 972

describe('pageImageClip (Bild an der Seitengrenze wie in der Vorschau)', () => {
  it('zeigt ein Bild innerhalb der Seite vollstaendig', () => {
    expect(pageImageClip({ x: 10, y: 100, w: 300, h: 200 }, 0, STEP)).toEqual({
      left: 10,
      top: 100,
      width: 300,
      height: 200,
    })
  })

  it('schneidet ein ueberlaufendes Bild exakt an der Seitengrenze ab (kein Zuschlag)', () => {
    // 800..1239 -> auf Seite 1 nur 800..972 sichtbar, auch wenn das Fenster
    // des PDF-Exports 5 px tiefer reicht.
    expect(pageImageClip({ x: 0, y: 800, w: 658, h: 439 }, 0, STEP)).toEqual({
      left: 0,
      top: 800,
      width: 658,
      height: 172,
    })
  })

  it('setzt den Rest auf der Folgeseite direkt am Inhaltsrand fort', () => {
    expect(pageImageClip({ x: 0, y: 800, w: 658, h: 439 }, STEP, STEP)).toEqual({
      left: 0,
      top: 0,
      width: 658,
      height: 267,
    })
  })

  it('liefert null fuer Bilder ausserhalb der Seite oder ohne Flaeche', () => {
    expect(pageImageClip({ x: 0, y: 1000, w: 100, h: 100 }, 0, STEP)).toBeNull()
    expect(pageImageClip({ x: 0, y: 100, w: 100, h: 100 }, STEP, STEP)).toBeNull()
    expect(pageImageClip({ x: 0, y: 100, w: 0, h: 100 }, 0, STEP)).toBeNull()
  })
})

describe('maskImageCutouts (weisse Kopf-Blende spart Bilder aus)', () => {
  it('spart den Bildstreifen am Seitenkopf aus', () => {
    const cut = maskImageCutouts([{ x: 20, y: 800, w: 300, h: 439 }], STEP, MARGIN, CONTENT_W, 5)
    expect(cut).toEqual([{ left: MARGIN + 20, top: MARGIN, width: 300, height: 5 }])
  })

  it('ignoriert Bilder, die die Blende nicht beruehren', () => {
    expect(
      maskImageCutouts([{ x: 0, y: 100, w: 300, h: 200 }], STEP, MARGIN, CONTENT_W, 5),
    ).toEqual([])
    // Bild beginnt erst unterhalb der Blende der Seite 2.
    expect(
      maskImageCutouts([{ x: 0, y: STEP + 5, w: 300, h: 200 }], STEP, MARGIN, CONTENT_W, 5),
    ).toEqual([])
  })

  it('beschneidet auf die Blende, wenn das Bild nur teilweise hineinragt', () => {
    // Bild endet 2 px unterhalb des Seitenkopfs, ragt links ueber den Rand.
    const cut = maskImageCutouts([{ x: -10, y: 900, w: 100, h: 74 }], STEP, MARGIN, CONTENT_W, 5)
    expect(cut).toEqual([{ left: MARGIN, top: MARGIN, width: 90, height: 2 }])
  })

  it('liefert ohne Blende nichts', () => {
    expect(
      maskImageCutouts([{ x: 0, y: 800, w: 300, h: 439 }], STEP, MARGIN, CONTENT_W, 0),
    ).toEqual([])
  })
})
