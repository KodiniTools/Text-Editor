import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadGlobalNav } from '@/utils/globalNav'

/** Baut eine fetch-Antwort mit dem gegebenen Text/Status. */
function response(body: string, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    text: () => Promise.resolve(body),
    headers: new Headers({ 'content-type': 'text/html' }),
  } as unknown as Response
}

/** Slot, in dem SSI nicht aktiv war: nur der Include-Kommentar steht drin. */
const FALLBACK = '<!--#include virtual="/partials/nav.html" -->'
const LIVE = '<nav class="global-nav">LIVE-SERVER</nav>'

beforeEach(() => {
  document.body.innerHTML = `<div id="global-nav-slot">${FALLBACK}</div>`
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('lang')
})

describe('loadGlobalNav', () => {
  it('ersetzt den Fallback durch die Live-Navigation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response(LIVE))),
    )
    await loadGlobalNav()
    const slot = document.getElementById('global-nav-slot')!
    expect(slot.innerHTML).toContain('LIVE-SERVER')
    expect(slot.innerHTML).not.toContain('#include')
  })

  it('laesst eine per SSI eingesetzte Navigation stehen und laedt nichts', async () => {
    document.body.innerHTML = '<div id="global-nav-slot"><nav class="global-nav">SSI</nav></div>'
    const fetchMock = vi.fn(() => Promise.resolve(response(LIVE)))
    vi.stubGlobal('fetch', fetchMock)
    await loadGlobalNav()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(document.getElementById('global-nav-slot')!.innerHTML).toContain('SSI')
  })

  it('holt auf englischen Seiten die englische Navigation', async () => {
    document.documentElement.lang = 'en'
    const fetchMock = vi.fn(() => Promise.resolve(response(LIVE)))
    vi.stubGlobal('fetch', fetchMock)
    await loadGlobalNav()
    expect(fetchMock).toHaveBeenCalledWith('/partials/nav.html?lang=en', expect.any(Object))
  })

  it('holt das wurzel-relative Server-Partial', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(response(LIVE)))
    vi.stubGlobal('fetch', fetchMock)
    await loadGlobalNav()
    expect(fetchMock).toHaveBeenCalledWith('/partials/nav.html', expect.any(Object))
  })

  it('behaelt den Fallback, wenn der Abruf fehlschlaegt', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )
    await loadGlobalNav()
    expect(document.getElementById('global-nav-slot')!.innerHTML).toContain('#include')
  })

  it('behaelt den Fallback bei HTTP-Fehler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response('<h1>500</h1>', false))),
    )
    await loadGlobalNav()
    expect(document.getElementById('global-nav-slot')!.innerHTML).toContain('#include')
  })

  it('uebernimmt keine SPA-Fallback-/Fehlerseite ohne Navigations-Kennung', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response('<!doctype html><div id="app"></div>'))),
    )
    await loadGlobalNav()
    expect(document.getElementById('global-nav-slot')!.innerHTML).toContain('#include')
  })

  it('tauscht erst nach DOMContentLoaded (keine doppelten Nav-Listener)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response(LIVE))),
    )
    const state = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading')
    const done = loadGlobalNav()
    await new Promise((r) => setTimeout(r, 0))
    const slot = document.getElementById('global-nav-slot')!
    expect(slot.innerHTML).toContain('#include')
    state.mockReturnValue('interactive')
    document.dispatchEvent(new Event('DOMContentLoaded'))
    await done
    expect(slot.innerHTML).toContain('LIVE-SERVER')
  })

  it('macht nichts, wenn der Slot fehlt', async () => {
    document.body.innerHTML = ''
    const fetchMock = vi.fn(() => Promise.resolve(response(LIVE)))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadGlobalNav()).resolves.toBeUndefined()
    // Ohne Slot wird gar nicht erst geladen.
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
