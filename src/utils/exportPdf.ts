/**
 * Ein-Klick-PDF-Export. Rastert die vom Editor erzeugten Seiten (buildPages)
 * seitenweise per html2canvas und legt sie als jsPDF-Seiten ab. Die gewaehlte
 * Schrift wird dabei pixelgenau uebernommen -- unabhaengig davon, wie viele
 * eigene Schriften installiert sind.
 */

import {
  buildPages,
  DEFAULT_MARGIN_MM,
  mmToPx,
  pageLineStepPx,
  type PageImage,
  type PageRenderOptions,
} from './renderPages'
import { downloadBlob } from './files'

export interface PdfExportOptions extends PageRenderOptions {
  /** Dateiname ohne Endung. */
  fileName: string
  /** Aufloesungsfaktor fuer die Rasterung (2 = ~192 dpi). */
  scale?: number
}

/** Bereinigt einen Dokumentnamen zu einem sicheren Dateinamen. */
export function safeFileName(name: string): string {
  const clean = name
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 120)
  return clean || 'dokument'
}

/** Rechteck in px (relativ zu einem Bezugselement). */
export interface PxRect {
  left: number
  top: number
  width: number
  height: number
}

/** Klickbare Flaeche einer PDF-Seite in mm (Ursprung oben links). */
export interface PdfLinkArea {
  x: number
  y: number
  w: number
  h: number
  url: string
}

/** Im PDF nur absolute Ziele -- relative Pfade oder Anker fuehren dort ins Leere. */
const PDF_LINK_URL = /^(?:https?:|mailto:|tel:)/i

/**
 * Rechnet die Link-Rechtecke einer Seite in PDF-Flaechen um. Die Seiten werden
 * gerastert; damit Text- und Bild-Links trotzdem anklickbar bleiben, legt der
 * Export ueber jede sichtbare Link-Flaeche eine PDF-Link-Annotation. Rechtecke
 * werden auf den sichtbaren Inhaltsbereich (`clip`, in Seiten-px) beschnitten,
 * damit Links aus dem Seitenueberhang keine unsichtbaren Flaechen erzeugen.
 */
export function pdfLinkAreas(
  anchors: { href: string; rects: PxRect[] }[],
  clip: PxRect,
  mmPerPx: number,
): PdfLinkArea[] {
  const out: PdfLinkArea[] = []
  for (const { href, rects } of anchors) {
    const url = href.trim()
    if (!PDF_LINK_URL.test(url)) continue
    for (const r of rects) {
      const left = Math.max(r.left, clip.left)
      const top = Math.max(r.top, clip.top)
      const right = Math.min(r.left + r.width, clip.left + clip.width)
      const bottom = Math.min(r.top + r.height, clip.top + clip.height)
      if (right - left < 1 || bottom - top < 1) continue
      out.push({
        x: left * mmPerPx,
        y: top * mmPerPx,
        w: (right - left) * mmPerPx,
        h: (bottom - top) * mmPerPx,
        url,
      })
    }
  }
  return out
}

/** Liest die Link-Rechtecke einer gebauten (eingehaengten) Seite aus dem DOM. */
function collectPageLinks(page: HTMLElement, mmPerPx: number): PdfLinkArea[] {
  const base = page.getBoundingClientRect()
  const rel = (r: DOMRect): PxRect => ({
    left: r.left - base.left,
    top: r.top - base.top,
    width: r.width,
    height: r.height,
  })
  // Erstes Kind = Inhaltsfenster (siehe buildPages); ausserhalb ist nichts sichtbar.
  const windowEl = page.firstElementChild as HTMLElement | null
  const clip = windowEl
    ? rel(windowEl.getBoundingClientRect())
    : { left: 0, top: 0, width: base.width, height: base.height }
  const anchors = Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]')).map((a) => ({
    href: a.getAttribute('href') ?? '',
    // Mehrzeilige Text-Links haben je Zeile ein Rechteck.
    rects: Array.from(a.getClientRects()).map(rel),
  }))
  return pdfLinkAreas(anchors, clip, mmPerPx)
}

/**
 * Teile der weissen Kopf-Blende (siehe renderPdf), die NICHT uebermalt werden
 * duerfen, weil dort ein Bild liegt: Rechtecke in Seiten-px. Ein Bild, das ueber
 * den Seitenumbruch laeuft, beginnt auf der Folgeseite direkt am Inhaltsrand --
 * die Blende wuerde sonst einen weissen Streifen hineinmalen. Da Bilder in den
 * Seiten ueber dem Text liegen, ist unter ihnen auch kein Unterlaengen-Leck zu
 * verdecken.
 */
export function maskImageCutouts(
  images: readonly Pick<PageImage, 'x' | 'y' | 'w' | 'h'>[],
  pageTop: number,
  marginPx: number,
  contentW: number,
  maskPx: number,
): PxRect[] {
  const out: PxRect[] = []
  if (maskPx <= 0) return out
  for (const img of images) {
    if (img.w <= 0 || img.h <= 0) continue
    // Schnitt von Bild und Blende (beide content-relativ), dann in Seiten-px.
    const left = Math.max(0, img.x)
    const right = Math.min(contentW, img.x + img.w)
    const top = Math.max(pageTop, img.y)
    const bottom = Math.min(pageTop + maskPx, img.y + img.h)
    if (right <= left || bottom <= top) continue
    out.push({
      left: marginPx + left,
      top: marginPx + (top - pageTop),
      width: right - left,
      height: bottom - top,
    })
  }
  return out
}

/** Ergebnis der PDF-Erzeugung: das Dokument als Blob plus Seitenzahl. */
export interface PdfResult {
  blob: Blob
  pages: number
}

/**
 * Baut die Seiten (unsichtbar), rastert sie und speichert das PDF.
 * Gibt die Anzahl der erzeugten Seiten zurueck.
 */
export async function exportPdf(opts: PdfExportOptions): Promise<number> {
  const { blob, pages } = await renderPdf(opts)
  downloadBlob(blob, `${safeFileName(opts.fileName)}.pdf`, 'application/pdf')
  return pages
}

/**
 * Erzeugt das PDF als Blob, ohne es zu speichern -- Grundlage fuer Download
 * (exportPdf) und Teilen (Web Share API).
 */
export async function renderPdf(opts: PdfExportOptions): Promise<PdfResult> {
  // jsPDF und html2canvas sind gross und werden nur beim Export gebraucht --
  // deshalb erst hier dynamisch laden (eigener Chunk, nicht im Startbundle).
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ])

  // html2canvas zeichnet die Unterlaengen (g, j, p, ...) der letzten Zeile ein
  // paar Pixel unter die Zeilengrenze. Ohne Gegenmassnahme entstehen dadurch am
  // Seitenschnitt zwei Artefakte: unten leicht abgeschnittene Unterlaengen und
  // oben ein schmales Leck derselben Zeile. Beide werden OHNE Inhaltsverschiebung
  // behoben, sodass die Zeilenpositionen exakt mit Editor/Vorschau/HTML
  // uebereinstimmen:
  //  - Unterer Zuschlag (bleed): das Fenster jeder Zwischenseite zeigt die
  //    Unterlaengen vollstaendig, ohne die naechste Zeile anzuschneiden.
  //  - Weisse Blende (mask): der Kopf-Durchschuss der Folgeseite wird NACH dem
  //    Rastern uebermalt (zuverlaessiger als ein DOM-Overlay, das html2canvas
  //    beim Stapeln ignoriert).
  const step = pageLineStepPx(opts.typography.fontSizePx, opts.typography.lineHeight)
  const leadingHalf = Math.max(0, Math.floor((step - opts.typography.fontSizePx) / 2))
  const bleedPx = Math.min(5, leadingHalf)
  const maskPx = Math.min(5, leadingHalf)

  const { root, pages, widthPx, heightPx, pageStepPx } = buildPages(opts, bleedPx)
  const marginMm = opts.marginMm ?? DEFAULT_MARGIN_MM
  const marginPx = Math.round(mmToPx(marginMm))
  const contentW = widthPx - 2 * marginPx

  // Ausserhalb des sichtbaren Bereichs einhaengen, sonst rendert html2canvas
  // nichts. Volle Groesse (kein Herunterskalieren) -> maximale Schaerfe.
  root.style.position = 'fixed'
  root.style.left = '-100000px'
  root.style.top = '0'
  root.style.gap = '0'
  document.body.appendChild(root)

  try {
    const scale = opts.scale ?? 2
    const pdf = new jsPDF({
      orientation: opts.widthMm > opts.heightMm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [opts.widthMm, opts.heightMm],
      compress: true,
    })

    for (let i = 0; i < pages.length; i++) {
      const raster = await html2canvas(pages[i]!, {
        scale,
        backgroundColor: '#ffffff',
        width: widthPx,
        height: heightPx,
        windowWidth: widthPx,
        windowHeight: heightPx,
        useCORS: true,
        logging: false,
      })
      // Ab Seite 2 das Rasterleck der Vorseite (Unterlaengen im Kopf-Durchschuss)
      // uebermalen. Bewusst ueber eine EIGENE Canvas: ein direkt auf die
      // html2canvas-Canvas gemaltes Rechteck taucht in deren toDataURL nicht auf.
      let img: string
      if (i > 0 && maskPx > 0) {
        const canvas = document.createElement('canvas')
        canvas.width = raster.width
        canvas.height = raster.height
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(raster, 0, 0)
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(marginPx * scale, marginPx * scale, contentW * scale, maskPx * scale)
          // Bilder, die am Seitenkopf liegen (ueber den Umbruch laufen), aus der
          // Blende wieder herstellen -- sonst bekaemen sie einen weissen Streifen.
          const cutouts = maskImageCutouts(
            opts.images ?? [],
            i * pageStepPx,
            marginPx,
            contentW,
            maskPx,
          )
          for (const r of cutouts) {
            const sx = r.left * scale
            const sy = r.top * scale
            const sw = r.width * scale
            const sh = r.height * scale
            ctx.drawImage(raster, sx, sy, sw, sh, sx, sy, sw, sh)
          }
          img = canvas.toDataURL('image/png')
        } else {
          img = raster.toDataURL('image/png')
        }
      } else {
        // PNG haelt Textkanten scharf (JPEG wuerde sie verwaschen).
        img = raster.toDataURL('image/png')
      }
      if (i > 0) {
        pdf.addPage(
          [opts.widthMm, opts.heightMm],
          opts.widthMm > opts.heightMm ? 'landscape' : 'portrait',
        )
      }
      pdf.addImage(img, 'PNG', 0, 0, opts.widthMm, opts.heightMm)
      for (const area of collectPageLinks(pages[i]!, opts.widthMm / widthPx)) {
        pdf.link(area.x, area.y, area.w, area.h, { url: area.url })
      }
    }

    return { blob: pdf.output('blob'), pages: pages.length }
  } finally {
    document.body.removeChild(root)
  }
}
