import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import DocumentTabs from '@/components/DocumentTabs.vue'
import { useEditorStore } from '@/stores/editor'

describe('DocumentTabs: Umbenennen', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('setzt nach dem Doppelklick den Fokus ins Feld und markiert den Namen', async () => {
    const store = useEditorStore()
    store.openDocument('Zweites', '')
    const wrapper = mount(DocumentTabs, { attachTo: document.body })
    await wrapper.findAll('button')[1]!.trigger('dblclick')
    await nextTick()

    const input = wrapper.find('input')
    const el = input.element as HTMLInputElement
    expect(document.activeElement).toBe(el)
    expect(el.value.slice(el.selectionStart!, el.selectionEnd!)).toBe('Zweites')

    await input.setValue('Einladung')
    await input.trigger('keydown', { key: 'Enter' })
    expect(store.documents[1]!.name).toBe('Einladung')
    expect(wrapper.find('input').exists()).toBe(false)
    wrapper.unmount()
  })
})
