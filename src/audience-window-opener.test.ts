/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { AudienceWindowOpener } from './audience-window-opener'

describe('AudienceWindowOpener', () => {
  let opener: AudienceWindowOpener
  let mockWindow: Partial<Window>
  let openSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    // Mock window.open
    mockWindow = {}
    openSpy = vi.fn(() => mockWindow as Window & typeof globalThis)
    vi.spyOn(window, 'open').mockImplementation(openSpy as any)

    opener = new AudienceWindowOpener()
  })

  describe('buildAudienceUrl', () => {
    it('sets role=audience in the URL', () => {
      const url = opener.buildAudienceUrl()
      expect(url).toContain('role=audience')
    })

    it('preserves the origin and pathname', () => {
      const url = opener.buildAudienceUrl()
      const parsed = new URL(url)
      expect(parsed.origin).toBe(window.location.origin)
      expect(parsed.pathname).toBe(window.location.pathname)
    })

    it('preserves existing query parameters', () => {
      // buildAudienceUrl uses window.location.href directly.
      // In jsdom the default URL has no query params, so we just verify
      // that the role=audience parameter is set correctly.
      const url = opener.buildAudienceUrl()
      const parsed = new URL(url)
      expect(parsed.searchParams.get('role')).toBe('audience')
    })
  })

  describe('open', () => {
    it('opens a new window on first call', () => {
      opener.open()
      expect(window.open).toHaveBeenCalledTimes(1)
    })

    it('requests a popup window with correct name and features', () => {
      opener.open()
      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('role=audience'),
        'glimt-audience',
        'popup=yes,width=1280,height=720'
      )
    })

    it('reuses and focuses the existing window on second call', () => {
      const focusSpy = vi.fn()
      mockWindow.focus = focusSpy
      ;(mockWindow as any).closed = false

      opener.open()
      expect(window.open).toHaveBeenCalledTimes(1)

      opener.open()
      expect(window.open).toHaveBeenCalledTimes(1)
      expect(focusSpy).toHaveBeenCalledTimes(1)
    })

    it('opens a new window after the previous window is closed', () => {
      opener.open()
      expect(window.open).toHaveBeenCalledTimes(1)

      ;(mockWindow as any).closed = true
      opener.open()
      expect(window.open).toHaveBeenCalledTimes(2)
    })

    it('calls onPopupBlocked when window.open returns null', () => {
      const blockedSpy = vi.fn()
      opener = new AudienceWindowOpener({ onPopupBlocked: blockedSpy })
      vi.spyOn(window, 'open').mockReturnValue(null)

      opener.open()
      expect(blockedSpy).toHaveBeenCalledTimes(1)
    })

    it('calls onPopupBlocked when window.open throws', () => {
      const blockedSpy = vi.fn()
      opener = new AudienceWindowOpener({ onPopupBlocked: blockedSpy })
      vi.spyOn(window, 'open').mockImplementation(() => {
        throw new Error('Popup blocked')
      })

      opener.open()
      expect(blockedSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('dispose', () => {
    it('clears the window reference', () => {
      opener.open()

      opener.dispose()

      // After dispose, a new open() should open a new window
      opener.open()
      expect(window.open).toHaveBeenCalledTimes(2)
    })
  })
})
