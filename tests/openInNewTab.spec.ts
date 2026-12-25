import { afterEach, describe, expect, it, vi } from 'vitest'
import { openInNewTab } from '@/utils/openInNewTab'

afterEach(() => vi.restoreAllMocks())

describe('openInNewTab', () => {
  it('meldet Erfolg und trennt die Verbindung zum oeffnenden Tab', () => {
    const tab = { opener: window } as unknown as Window
    const open = vi.spyOn(window, 'open').mockReturnValue(tab)
    expect(openInNewTab('/preview')).toBe(true)
    expect(tab.opener).toBeNull()
    // `noopener` liefert immer null und wuerde Erfolg als Blockade melden.
    expect(open).toHaveBeenCalledWith('/preview', '_blank')
  })

  it('meldet einen blockierten Tab', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(openInNewTab('/preview')).toBe(false)
  })
})
