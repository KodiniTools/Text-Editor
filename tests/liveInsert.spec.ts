import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useEditorStore } from '@/stores/editor'
import { useRichText } from '@/composables/useRichText'
import type { LiveInsertTarget } from '@/types'

/** Minimaler Editor um useRichText, wie EditorArea ihn aufbaut. */
const Host = defineComponent({
  props: { withField: { type: Boolean, default: true } },
  setup(props, { expose }) {
    const editable = ref<HTMLElement | null>(null)
    const rich = useRichText({
      editable,
      measure: () => {},
      onCursor: () => {},
      onSelection: () => {},
    })
    expose({ rich, editable })
    return () => (props.withField ? h('div', { ref: editable, contenteditable: 'true' }) : h('div'))
  },
})

function setup(content: string) {
  setActivePinia(createPinia())
  const store = useEditorStore()
  store.openDocument('Test', content)
  const wrapper = mount(Host, { attachTo: document.body })
  const vm = wrapper.vm as unknown as {
    rich: ReturnType<typeof useRichText>
    editable: HTMLElement | null
  }
  const el = vm.editable!
  el.innerHTML = store.activeContent
  return { store, el, rich: vm.rich, wrapper }
}

function selectText(el: HTMLElement, text: string): void {
  const node = el.firstChild!.firstChild as Text
  const start = node.data.indexOf(text)
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, start + text.length)
  const sel = window.getSelection()!
  sel.removeAllRanges()
  sel.addRange(range)
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('beginLiveInsert', () => {
  it('ersetzt die Auswahl live und schreibt am Ende eine Undo-Stufe', async () => {
    const { store, el, rich } = setup('<div>Hallo Welt</div>')
    selectText(el, 'Welt')
    const live = rich.beginLiveInsert('selection')!
    expect(live).not.toBeNull()
    live.update('Mo')
    expect(el.textContent).toBe('Hallo Mo')
    expect(el.querySelector('[data-ai-live]')).not.toBeNull()
    // Store haelt waehrend des Streams den alten Stand.
    expect(store.activeContent).toBe('<div>Hallo Welt</div>')
    live.update('Mond')
    live.commit()
    expect(el.querySelector('[data-ai-live]')).toBeNull()
    expect(el.innerHTML).toBe('<div>Hallo Mond</div>')
    expect(store.activeContent).toBe('<div>Hallo Mond</div>')
    // Watcher auf activeContent abarbeiten lassen, bevor Undo den Wert zurueckdreht.
    await nextTick()
    store.undo()
    await nextTick()
    expect(store.activeContent).toBe('<div>Hallo Welt</div>')
    expect(el.innerHTML).toBe('<div>Hallo Welt</div>')
  })

  it('ersetzt das ganze Dokument, mehrzeilig als Bloecke', () => {
    const { store, el, rich } = setup('<div>Alt</div>')
    const live = rich.beginLiveInsert('document')!
    live.update('Neu 1\nNeu 2')
    expect(el.textContent).toBe('Neu 1\nNeu 2')
    live.commit()
    expect(el.innerHTML).toBe('<div>Neu 1</div><div>Neu 2</div>')
    expect(store.activeContent).toBe('<div>Neu 1</div><div>Neu 2</div>')
  })

  it('haengt ohne Cursor im Feld hinten an', () => {
    const { el, rich } = setup('<div>Anfang</div>')
    window.getSelection()?.removeAllRanges()
    const live = rich.beginLiveInsert('cursor')!
    live.update(' Ende')
    live.commit()
    expect(el.textContent).toBe('Anfang Ende')
  })

  it('abort stellt den alten Inhalt wieder her', () => {
    const { store, el, rich } = setup('<div>Hallo Welt</div>')
    selectText(el, 'Welt')
    const live = rich.beginLiveInsert('selection')!
    live.update('Teil')
    live.abort()
    expect(el.innerHTML).toBe('<div>Hallo Welt</div>')
    expect(store.activeContent).toBe('<div>Hallo Welt</div>')
    // Nach abort sind weitere Aufrufe wirkungslos.
    live.update('x')
    live.commit()
    expect(el.innerHTML).toBe('<div>Hallo Welt</div>')
  })

  it.each<LiveInsertTarget>(['selection', 'cursor', 'document'])(
    'liefert fuer %s ohne Feld null',
    (target) => {
      setActivePinia(createPinia())
      const w = mount(Host, { props: { withField: false } })
      const vm = w.vm as unknown as { rich: ReturnType<typeof useRichText> }
      expect(vm.rich.beginLiveInsert(target)).toBeNull()
    },
  )
})
