/**
 * Layout-Helfer fuer den Browser-Druck (Strg+P / "Drucken" im Editor).
 *
 * Frei platzierte Bilder liegen nicht im Dokument-HTML, sondern als
 * content-relative px-Koordinaten im Store. Sie liegen im inneren
 * Inhaltscontainer (.print-content), der genau am Satzspiegel beginnt; daher
 * koennen die Editor-Koordinaten 1:1 als absolute Position uebernommen werden
 * -- wie in Vorschau, PDF- und HTML-Export (renderPages/exportHtml).
 *
 * Seitenrand: Die @page-Regel setzt margin 0, damit der Browser keine eigenen
 * Kopf- und Fusszeilen (Titel, Adresse, Datum, Seitenzahl) in den Rand druckt.
 * Den Rand von DEFAULT_MARGIN_MM bildet stattdessen das Padding von
 * #print-root, das per box-decoration-break auf jeder Seite wiederholt wird
 * (style.css, @media print).
 */

import type { ImagePlacement } from '@/stores/editor'

/** @page-Regel fuer den Druck: Papiergroesse, Rand 0 (siehe Modulkommentar). */
export function printPageRule(size: string): string {
  return `@page { size: ${size}; margin: 0; }`
}

type ImageBox = Pick<ImagePlacement, 'x' | 'y' | 'w' | 'h'>

/** Inline-Style eines Bildes im Druck (absolut, content-relativ, in px). */
export function printImageStyle(img: ImageBox): Record<string, string> {
  return {
    position: 'absolute',
    left: `${img.x}px`,
    top: `${img.y}px`,
    width: `${img.w}px`,
    height: `${img.h}px`,
    objectFit: 'fill',
  }
}

/**
 * Inline-Style des Druckcontainers: Mindesthoehe bis zur Unterkante des
 * tiefsten Bildes, damit Bilder unterhalb des Textes nicht abgeschnitten werden.
 * Ohne Bilder leer (kein Einfluss auf den reinen Textdruck).
 */
export function printRootStyle(images: readonly ImageBox[]): Record<string, string> {
  const bottom = images.reduce((max, img) => Math.max(max, img.y + img.h), 0)
  return bottom > 0 ? { minHeight: `${bottom}px` } : {}
}
