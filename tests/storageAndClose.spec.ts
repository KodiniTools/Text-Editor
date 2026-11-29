import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { isQuotaError, safeSetItem, useEditorStore } from '@/stores/editor'
import { _resetToastsForTests, useToast } from '@/composables/useToast'
import { messages } from '@/i18n'
import { textFileContent } from '@/utils/richText'

beforeEach(() => {
  localStorage.clear()
  _resetToastsForTests()
  setActivePinia(createPinia())
})
afterEach(() => vi.restoreAllMocks())

function quota(): DOMException {
  return new DOMException('voll', 'QuotaExceededError')
}

describe('Browser-Speicher (T2)', () => {
  it('erkennt den vollen Speicher', () => {
    expect(isQuotaError(quota())).toBe(true)
    expect(isQuotaError(new DOMException('nein', 'SecurityError'))).toBe(false)
    expect(isQuotaError('x')).toBe(false)
  })

  it('safeSetItem wirft nicht und meldet die Fehlerart', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem')
    spy.mockImplementationOnce(() => {
      throw quota()
    })
    expect(safeSetItem('k', 'v')).toBe('quota')
    spy.mockImplementationOnce(() => {
      throw new DOMException('gesperrt', 'SecurityError')
    })
    expect(safeSetItem('k', 'v')).toBe('blocked')
    expect(safeSetItem('k', 'v')).toBeNull()
  })

  it('zeigt bei vollem Speicher genau einen Hinweis statt still Daten zu verlieren', async () => {
    const store = useEditorStore()
    const { toasts } = useToast()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quota()
    })
    store.updateContent('eins')
    await nextTick()
    store.updateContent('zwei')
    await nextTick()
    const full = toasts.value.filter((t) => t.message === messages().toast.storageFull)
    expect(full).toHaveLength(1)
    expect(full[0]!.type).toBe('error')
    expect(store.storageFailure).toBe('quota')
  })

  it('startet auch, wenn der Speicher gesperrt ist', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('gesperrt', 'SecurityError')
    })
    const store = useEditorStore()
    expect(store.documents.length).toBe(1)
    expect(store.activeId).toBe(store.documents[0]!.id)
  })
})

describe('Dokument schliessen und zurueckholen (T3)', () => {
  it('holt ein geschlossenes Dokument an seine Position zurueck', () => {
    const store = useEditorStore()
    const a = store.newDocument('A')
    store.updateContent('Text A')
    const b = store.newDocument('B')
    store.switchDocument(a)
    const closed = store.closeDocument(a)
    expect(closed).not.toBeNull()
    expect(store.documents.some((d) => d.id === a)).toBe(false)
    store.restoreDocument(closed!)
    const ids = store.documents.map((d) => d.id)
    expect(ids.indexOf(a)).toBeLessThan(ids.indexOf(b))
    expect(store.activeId).toBe(a)
    expect(store.activeContent).toBe('Text A')
  })

  it('ersetzt beim Zurueckholen das leere Ersatzblatt', () => {
    const store = useEditorStore()
    const only = store.documents[0]!.id
    store.updateContent('Wichtig')
    const closed = store.closeDocument(only)!
    expect(store.documents).toHaveLength(1)
    expect(store.activeContent).toBe('')
    store.restoreDocument(closed)
    expect(store.documents).toHaveLength(1)
    expect(store.activeContent).toBe('Wichtig')
  })

  it('laesst andere leere Dokumente beim Zurueckholen stehen', () => {
    const store = useEditorStore()
    store.updateContent('Erstes')
    const first = store.activeId
    const second = store.newDocument()
    const closed = store.closeDocument(first)!
    store.restoreDocument(closed)
    expect(store.documents.map((d) => d.id)).toEqual([first, second])
  })

  it('doppeltes Zurueckholen legt kein zweites Exemplar an', () => {
    const store = useEditorStore()
    const a = store.newDocument('A')
    const closed = store.closeDocument(a)!
    store.restoreDocument(closed)
    store.restoreDocument(closed)
    expect(store.documents.filter((d) => d.id === a)).toHaveLength(1)
  })

  it('Toast-Aktion "Rueckgaengig" ist vorhanden', () => {
    const { toasts, showToast } = useToast()
    const run = vi.fn()
    showToast('Dokument geschlossen', { duration: 0, action: { label: 'Rückgängig', run } })
    expect(toasts.value[0]!.action?.label).toBe('Rückgängig')
    toasts.value[0]!.action!.run()
    expect(run).toHaveBeenCalledOnce()
  })
})

describe('Text-/Markdown-Dateien mit Tags (T6)', () => {
  it('uebernimmt Tags als sichtbaren Quelltext', () => {
    const html = textFileContent('Zeile<br>Zeile **fett** <b>x</b>')
    expect(html).toContain('&lt;br&gt;')
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;')
  })

  it('laesst reinen Text unveraendert', () => {
    expect(textFileContent('# Titel\n- Punkt')).toBe('# Titel\n- Punkt')
  })
})
