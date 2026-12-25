/**
 * Oeffnet eine URL in einem neuen Tab und meldet, ob das geklappt hat.
 *
 * Bewusst OHNE das Merkmal `noopener`: damit gibt `window.open` laut Spezifikation
 * immer `null` zurueck, auch wenn der Tab offen ist -- ein Popup-Blocker waere so
 * nicht zu erkennen. Die Verbindung zum oeffnenden Tab wird stattdessen gleich
 * danach getrennt. Nur fuer Seiten der eigenen App gedacht.
 */
export function openInNewTab(url: string): boolean {
  const win = window.open(url, '_blank')
  if (!win) return false
  win.opener = null
  return true
}
