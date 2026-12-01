/**
 * Globale Navigation nachladen, falls SSI sie nicht eingesetzt hat.
 *
 * Der Editor wird unter https://kodinitools.com/texteditor/ ausgeliefert. Wie in den
 * anderen Tools setzt nginx die gemeinsame Navigation per SSI in den Slot
 * #global-nav-slot ein (`<!--#include virtual="/partials/nav.html" -->`); bei
 * ?lang=en liefert nginx die englische Fassung nav.en.html.
 *
 * Wo SSI nicht aktiv ist (Vite-Dev-Server, eine Installation ohne SSI), bleibt im
 * Slot nur der Kommentar stehen. Dann holt diese Funktion /partials/nav.html (bei
 * englischer Seite mit ?lang=en) vom Server und setzt sie ein. Schlaegt der Abruf
 * fehl (offline, nicht erreichbar, falsche Antwort), bleibt der Slot unveraendert.
 */

/** Wurzel-relative URL des Server-Partials (NICHT unter /texteditor/). */
const NAV_URL = '/partials/nav.html'

/** Kennung, an der wir eine gueltige Navigations-Antwort erkennen. Verhindert,
 *  dass eine SPA-Fallback- oder Fehlerseite die Navigation ueberschreibt. */
const NAV_MARKER = 'global-nav'

/**
 * Holt /partials/nav.html (englische Seite: ?lang=en) und setzt sie in den
 * Nav-Slot, sofern SSI ihn nicht schon gefuellt hat. Fehler werden bewusst
 * verschluckt -- der Slot bleibt dann unveraendert. Laeuft nur im Browser (kein
 * Effekt in SSR/Tests ohne DOM/fetch).
 */
export async function loadGlobalNav(): Promise<void> {
  if (typeof document === 'undefined' || typeof fetch === 'undefined') return
  const slot = document.getElementById('global-nav-slot')
  if (!slot) return
  // SSI hat die Navigation schon eingesetzt -> nichts zu tun (kein doppeltes Skript).
  if (slot.querySelector('.' + NAV_MARKER)) return
  const url = document.documentElement.lang === 'en' ? `${NAV_URL}?lang=en` : NAV_URL
  try {
    // no-store: immer die aktuelle Fassung vom Server, nichts aus dem Cache.
    const res = await fetch(url, { cache: 'no-store', credentials: 'omit' })
    if (!res.ok) return
    const html = await res.text()
    // Nur uebernehmen, wenn es wirklich die Navigation ist (kein index.html-
    // Fallback, keine Fehlerseite).
    if (!html.includes(NAV_MARKER)) return
    // Erst nach DOMContentLoaded tauschen: Das eingebackene Nav-Skript bindet
    // seine Listener per DOMContentLoaded an die dann vorhandenen Knoten. Kommt
    // die Antwort vorher, wuerde es auf die NEUEN Knoten binden, die das neu
    // ausgefuehrte Skript ebenfalls bindet -- doppelte Klick-Handler, und der
    // Theme-Schalter schaltet hin und zurueck (wirkt "tot").
    await domReady()
    replaceSlot(slot, html)
  } catch {
    /* offline / nicht erreichbar -> Fallback bleibt */
  }
}

/** Wartet, bis DOMContentLoaded gefeuert hat (sofort, wenn schon geschehen). */
function domReady(): Promise<void> {
  if (document.readyState !== 'loading') return Promise.resolve()
  return new Promise((resolve) => {
    document.addEventListener('DOMContentLoaded', () => resolve(), { once: true })
  })
}

/**
 * Ersetzt den Slot-Inhalt durch das geladene Markup. `<script>`-Elemente werden
 * neu erzeugt, damit sie ausgefuehrt werden (ueber innerHTML eingefuegte Skripte
 * laufen nicht). Das Nav-Skript bindet seine Listener an konkrete Knoten aus dem
 * neuen Markup -- eine erneute Ausfuehrung ist daher unkritisch.
 */
function replaceSlot(slot: HTMLElement, html: string): void {
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  // Skripte herausloesen, restliches Markup einsetzen, dann Skripte lauffaehig
  // nachziehen.
  const scripts = Array.from(tpl.content.querySelectorAll('script'))
  scripts.forEach((s) => s.remove())
  slot.replaceChildren(tpl.content)
  for (const old of scripts) {
    const s = document.createElement('script')
    for (const attr of Array.from(old.attributes)) s.setAttribute(attr.name, attr.value)
    s.textContent = old.textContent
    slot.appendChild(s)
  }
}
