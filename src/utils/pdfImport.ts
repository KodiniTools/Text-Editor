/**
 * Liest den Text einer PDF im Browser (pdf.js, als eigener Chunk erst bei
 * Bedarf geladen -- nur die KI-Version bietet PDF-Import an). Layout, Bilder
 * und Formulare werden nicht uebernommen; gescannte PDFs ohne Textebene
 * liefern einen leeren Text.
 */
import { pageToText, pagesToText, type PdfTextItem } from './pdfText'

export interface PdfTextResult {
  text: string
  pages: number
}

export async function extractPdfText(file: File): Promise<PdfTextResult> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const data = new Uint8Array(await file.arrayBuffer())
  const task = pdfjs.getDocument({ data })
  const doc = await task.promise
  try {
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      pages.push(pageToText(content.items as PdfTextItem[]))
      page.cleanup()
    }
    return { text: pagesToText(pages), pages: doc.numPages }
  } finally {
    await task.destroy()
  }
}
