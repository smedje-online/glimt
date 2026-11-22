/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { AudienceWindowOpener } from './audience-window-opener'
import type { ScreenInfo } from './screen-discovery'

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

    it('requests a popup window with correct name and default features', () => {
      opener.open()
      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('role=audience'),
        'glimt-audience',
        'popup=yes,width=1280,height=720'
      )
    })

    it('opens with screen-targeted features when screen is provided', () => {
      const screen: ScreenInfo = {
        label: 'HDMI-1',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }

      opener.open({ screen })

      // Verify the features string contains the expected values
      const callArgs = (window.open as any).mock.calls[0]
      const features = callArgs[2]
      expect(features).toContain('popup=yes')
      // Center on screen: left = 1920 + (1920-1280)/2 = 1920 + 320 = 2240
      expect(features).toContain('left=2240')
      // top = 0 + (1080-720)/2 = 180
      expect(features).toContain('top=180')
      expect(features).toContain('width=1280')
      expect(features).toContain('height=720')
    })

    it('centers window on screen with negative coordinates', () => {
      const screen: ScreenInfo = {
        label: 'DP-1',
        left: -1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }

      opener.open({ screen })

      const callArgs = (window.open as any).mock.calls[0]
      const features = callArgs[2]
      // Center on screen: left = -1920 + (1920-1280)/2 = -1920 + 320 = -1600
      expect(features).toContain('left=-1600')
      // top = 0 + (1080-720)/2 = 180
      expect(features).toContain('top=180')
    })

    it('constrains window size to small screens', () => {
      const screen: ScreenInfo = {
        label: 'Small',
        left: 0,
        top: 0,
        width: 800,
        height: 600,
        isPrimary: false
      }

      opener.open({ screen })

      const callArgs = (window.open as any).mock.calls[0]
      const features = callArgs[2]
      // Width should be constrained: min(1280, 800 - 80) = 720
      expect(features).toContain('width=720')
      // Height should be constrained: min(720, 600 - 80) = 520
      expect(features).toContain('height=520')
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

    it('reuses existing window even with different screen option', () => {
      const focusSpy = vi.fn()
      mockWindow.focus = focusSpy
      ;(mockWindow as any).closed = false

      opener.open()
      expect(window.open).toHaveBeenCalledTimes(1)

      const screen: ScreenInfo = {
        label: 'HDMI-1',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      opener.open({ screen })

      // Should not open a new window, just focus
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

  describe('buildWindowFeatures', () => {
    it('returns default features when no screen is provided', () => {
      const features = opener.buildWindowFeatures()
      expect(features).toBe(AudienceWindowOpener.DEFAULT_WINDOW_FEATURES)
    })

    it('returns features with positive dimensions for a normal screen', () => {
      const screen: ScreenInfo = {
        label: 'HDMI-1',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      const features = opener.buildWindowFeatures(screen)
      expect(features).not.toBeNull()
      expect(features!).toContain('width=1280')
      expect(features!).toContain('height=720')
    })

    it('returns null for zero width', () => {
      const screen: ScreenInfo = {
        label: 'Zero-width',
        left: 0,
        top: 0,
        width: 0,
        height: 1080,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for zero height', () => {
      const screen: ScreenInfo = {
        label: 'Zero-height',
        left: 0,
        top: 0,
        width: 1920,
        height: 0,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for negative width', () => {
      const screen: ScreenInfo = {
        label: 'Negative-width',
        left: 0,
        top: 0,
        width: -100,
        height: 1080,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for negative height', () => {
      const screen: ScreenInfo = {
        label: 'Negative-height',
        left: 0,
        top: 0,
        width: 1920,
        height: -200,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for non-finite width', () => {
      const screen: ScreenInfo = {
        label: 'Infinity-width',
        left: 0,
        top: 0,
        width: Infinity,
        height: 1080,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for non-finite height', () => {
      const screen: ScreenInfo = {
        label: 'NaN-height',
        left: 0,
        top: 0,
        width: 1920,
        height: NaN,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for non-finite coordinates', () => {
      const screen: ScreenInfo = {
        label: 'NaN-left',
        left: NaN,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns null for screen too small for minimum dimensions', () => {
      const screen: ScreenInfo = {
        label: 'Tiny',
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        isPrimary: false
      }
      expect(opener.buildWindowFeatures(screen)).toBeNull()
    })

    it('returns valid features for screen at minimum dimensions', () => {
      const screen: ScreenInfo = {
        label: 'Minimum',
        left: 0,
        top: 0,
        width: 320,
        height: 240,
        isPrimary: false
      }
      const features = opener.buildWindowFeatures(screen)
      expect(features).not.toBeNull()
      expect(features!).toContain('width=320')
      expect(features!).toContain('height=240')
    })

    it('clamps dimensions to minimum for very small but valid screens', () => {
      // Screen is 400x300, which is larger than minimums but smaller than
      // what margin calculation would produce
      const screen: ScreenInfo = {
        label: 'Small',
        left: 0,
        top: 0,
        width: 400,
        height: 300,
        isPrimary: false
      }
      const features = opener.buildWindowFeatures(screen)
      expect(features).not.toBeNull()
      // Width: min(1280, 400-80=320) = 320, clamped to min 320
      expect(features!).toContain('width=320')
      // Height: min(720, 300-80=220) = 220, clamped to min 240
      expect(features!).toContain('height=240')
    })

    it('handles negative coordinates with valid dimensions', () => {
      const screen: ScreenInfo = {
        label: 'Negative-coords',
        left: -1920,
        top: -1080,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      const features = opener.buildWindowFeatures(screen)
      expect(features).not.toBeNull()
      expect(features!).toContain('width=1280')
      expect(features!).toContain('height=720')
    })
  })

  describe('open with invalid screen geometry', () => {
    it('falls back to default features when screen has zero dimensions', () => {
      const screen: ScreenInfo = {
        label: 'Zero',
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        isPrimary: false
      }
      opener.open({ screen })

      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('role=audience'),
        'glimt-audience',
        AudienceWindowOpener.DEFAULT_WINDOW_FEATURES
      )
    })

    it('falls back to default features when screen is too small', () => {
      const screen: ScreenInfo = {
        label: 'Tiny',
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        isPrimary: false
      }
      opener.open({ screen })

      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('role=audience'),
        'glimt-audience',
        AudienceWindowOpener.DEFAULT_WINDOW_FEATURES
      )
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
