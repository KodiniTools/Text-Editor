import { useEditorStore } from '@/stores/editor'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { plainToHtml } from '@/utils/richText'

/**
 * Oeffnet eine PDF als neues Textdokument (KI-Version): Text im Browser
 * auslesen, als Dokument anlegen, Hinweise per Toast. Danach lassen sich
 * Bearbeiten/Uebersetzen/CSV ueber das KI-Panel wie bei jedem Dokument nutzen.
 */
export function useOpenPdf() {
  const store = useEditorStore()
  const { t } = useI18n()
  const { showToast } = useToast()

  async function openPdf(file: File): Promise<boolean> {
    showToast(t.value.toast.pdfReading, { key: 'pdf', type: 'info' })
    try {
      const { extractPdfText } = await import('@/utils/pdfImport')
      const { text, pages } = await extractPdfText(file)
      if (text === '') {
        showToast(t.value.toast.pdfEmpty, { key: 'pdf', type: 'error' })
        return false
      }
      const name = file.name.replace(/\.[^.]+$/, '')
      store.openDocument(name, plainToHtml(text))
      showToast(t.value.toast.pdfOpened(name, pages), { key: 'pdf' })
      return true
    } catch {
      showToast(t.value.toast.pdfReadFailed, { key: 'pdf', type: 'error' })
      return false
    }
  }

  return { openPdf }
}
