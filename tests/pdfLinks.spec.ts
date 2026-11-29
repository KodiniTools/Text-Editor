import { describe, expect, it } from 'vitest'
import { pdfLinkAreas } from '@/utils/exportPdf'

const clip = { left: 68, top: 68, width: 658, height: 980 }

describe('pdfLinkAreas', () => {
  it('rechnet sichtbare Link-Rechtecke in mm um', () => {
    const areas = pdfLinkAreas(
      [
        {
          href: 'https://kodinitools.com',
          rects: [{ left: 100, top: 200, width: 50, height: 20 }],
        },
      ],
      clip,
      0.5,
    )
    expect(areas).toEqual([{ x: 50, y: 100, w: 25, h: 10, url: 'https://kodinitools.com' }])
  })

  it('liefert je Zeile eines mehrzeiligen Links eine Flaeche', () => {
    const areas = pdfLinkAreas(
      [
        {
          href: 'mailto:info@example.com',
          rects: [
            { left: 600, top: 100, width: 120, height: 20 },
            { left: 68, top: 127, width: 80, height: 20 },
          ],
        },
      ],
      clip,
      1,
    )
    expect(areas).toHaveLength(2)
    expect(areas.every((a) => a.url === 'mailto:info@example.com')).toBe(true)
  })

  it('beschneidet auf den Inhaltsbereich und verwirft Unsichtbares', () => {
    const areas = pdfLinkAreas(
      [
        {
          href: 'https://a.example',
          rects: [
            { left: 100, top: 40, width: 50, height: 40 }, // ragt oben heraus -> beschnitten
            { left: 100, top: 1100, width: 50, height: 20 }, // ganz unterhalb -> weg
          ],
        },
      ],
      clip,
      1,
    )
    expect(areas).toEqual([{ x: 100, y: 68, w: 50, h: 12, url: 'https://a.example' }])
  })

  it('setzt nur absolute, sichere Ziele', () => {
    const r = [{ left: 100, top: 100, width: 10, height: 10 }]
    const areas = pdfLinkAreas(
      [
        { href: 'javascript:alert(1)', rects: r },
        { href: '#abschnitt', rects: r },
        { href: '/pfad', rects: r },
        { href: 'tel:+41441234567', rects: r },
      ],
      clip,
      1,
    )
    expect(areas.map((a) => a.url)).toEqual(['tel:+41441234567'])
  })
})
