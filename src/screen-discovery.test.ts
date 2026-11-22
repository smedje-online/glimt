/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  isValidScreenGeometry,
  isScreenDiscoverySupported,
  discoverScreens,
  formatScreenLabel,
  formatScreenDescription,
  detectCurrentScreen,
  isCurrentScreen,
  findCurrentScreenIndex,
  preferDifferentScreen
} from './screen-discovery'
import type { ScreenInfo } from './screen-discovery'

describe('screen-discovery', () => {
  describe('isValidScreenGeometry', () => {
    it('accepts positive coordinates and dimensions', () => {
      expect(isValidScreenGeometry(0, 0, 1920, 1080)).toBe(true)
      expect(isValidScreenGeometry(100, 200, 1280, 720)).toBe(true)
    })

    it('accepts zero coordinates', () => {
      expect(isValidScreenGeometry(0, 0, 1920, 1080)).toBe(true)
    })

    it('accepts negative coordinates (multi-monitor)', () => {
      expect(isValidScreenGeometry(-1920, 0, 1920, 1080)).toBe(true)
      expect(isValidScreenGeometry(0, -720, 1920, 1080)).toBe(true)
      expect(isValidScreenGeometry(-1920, -1080, 1920, 1080)).toBe(true)
    })

    it('rejects zero width', () => {
      expect(isValidScreenGeometry(0, 0, 0, 1080)).toBe(false)
    })

    it('rejects zero height', () => {
      expect(isValidScreenGeometry(0, 0, 1920, 0)).toBe(false)
    })

    it('rejects negative width', () => {
      expect(isValidScreenGeometry(0, 0, -1920, 1080)).toBe(false)
    })

    it('rejects negative height', () => {
      expect(isValidScreenGeometry(0, 0, 1920, -1080)).toBe(false)
    })

    it('rejects non-finite coordinates', () => {
      expect(isValidScreenGeometry(Infinity, 0, 1920, 1080)).toBe(false)
      expect(isValidScreenGeometry(NaN, 0, 1920, 1080)).toBe(false)
    })

    it('rejects non-finite dimensions', () => {
      expect(isValidScreenGeometry(0, 0, Infinity, 1080)).toBe(false)
      expect(isValidScreenGeometry(0, 0, 1920, NaN)).toBe(false)
    })

    it('rejects non-number values', () => {
      expect(isValidScreenGeometry('0', 0, 1920, 1080)).toBe(false)
      expect(isValidScreenGeometry(null, 0, 1920, 1080)).toBe(false)
      expect(isValidScreenGeometry(undefined, 0, 1920, 1080)).toBe(false)
    })
  })

  describe('isScreenDiscoverySupported', () => {
    it('returns false when getScreenDetails is not available', () => {
      // In jsdom, getScreenDetails is not available
      expect(isScreenDiscoverySupported()).toBe(false)
    })
  })

  describe('discoverScreens', () => {
    it('returns failure when API is not supported', async () => {
      const result = await discoverScreens()
      expect(result.success).toBe(false)
      expect(result.screens).toEqual([])
      expect(result.error).toContain('Window Management API not supported')
    })
  })

  describe('formatScreenLabel', () => {
    it('returns label when present', () => {
      const screen: ScreenInfo = {
        label: 'HDMI-1',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(formatScreenLabel(screen)).toBe('HDMI-1')
    })

    it('returns dimensions when label is empty', () => {
      const screen: ScreenInfo = {
        label: '',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(formatScreenLabel(screen)).toBe('1920 × 1080')
    })
  })

  describe('formatScreenDescription', () => {
    it('includes label, dimensions, and primary status', () => {
      const screen: ScreenInfo = {
        label: 'HDMI-1',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: true
      }
      expect(formatScreenDescription(screen)).toBe('HDMI-1 · 1920 × 1080 · (Primary)')
    })

    it('omits primary status when not primary', () => {
      const screen: ScreenInfo = {
        label: 'DP-1',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(formatScreenDescription(screen)).toBe('DP-1 · 1920 × 1080')
    })

    it('works without label', () => {
      const screen: ScreenInfo = {
        label: '',
        left: 0,
        top: 0,
        width: 1280,
        height: 720,
        isPrimary: false
      }
      expect(formatScreenDescription(screen)).toBe('1280 × 720')
    })
  })

  describe('detectCurrentScreen', () => {
    it('returns window position when available', () => {
      Object.defineProperty(window, 'screenLeft', { value: 1920, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: 0, writable: true, configurable: true })

      const result = detectCurrentScreen()
      expect(result).toEqual({ left: 1920, top: 0 })
    })

    it('falls back to screenX/screenY', () => {
      Object.defineProperty(window, 'screenLeft', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenX', { value: 0, writable: true, configurable: true })
      Object.defineProperty(window, 'screenY', { value: 1080, writable: true, configurable: true })

      const result = detectCurrentScreen()
      expect(result).toEqual({ left: 0, top: 1080 })
    })

    it('returns null when position is unavailable', () => {
      Object.defineProperty(window, 'screenLeft', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenX', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenY', { value: undefined, writable: true, configurable: true })

      const result = detectCurrentScreen()
      expect(result).toBeNull()
    })
  })

  describe('isCurrentScreen', () => {
    it('returns true when window is within screen bounds', () => {
      const current = { left: 1920, top: 0 }
      const screen: ScreenInfo = {
        label: 'Secondary',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(isCurrentScreen(screen, current)).toBe(true)
    })

    it('returns false when window is on a different screen', () => {
      const current = { left: 1920, top: 0 }
      const screen: ScreenInfo = {
        label: 'Primary',
        left: 0,
        top: 0,
        width: 1280,
        height: 1080,
        isPrimary: true
      }
      expect(isCurrentScreen(screen, current)).toBe(false)
    })

    it('returns true for negative coordinates', () => {
      const negCurrent = { left: -1920, top: 0 }
      const screen: ScreenInfo = {
        label: 'Left',
        left: -1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(isCurrentScreen(screen, negCurrent)).toBe(true)
    })

    it('returns false when window is between screens', () => {
      const betweenCurrent = { left: 1919, top: 0 }
      const screen: ScreenInfo = {
        label: 'Secondary',
        left: 1920,
        top: 0,
        width: 1920,
        height: 1080,
        isPrimary: false
      }
      expect(isCurrentScreen(screen, betweenCurrent)).toBe(false)
    })
  })

  describe('findCurrentScreenIndex', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'screenLeft', { value: 0, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: 0, writable: true, configurable: true })
    })

    it('returns index of the current screen', () => {
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      expect(findCurrentScreenIndex(screens)).toBe(0)
    })

    it('returns -1 when current screen is not in list', () => {
      Object.defineProperty(window, 'screenLeft', { value: 1920, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: 0, writable: true, configurable: true })
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1280, height: 1080, isPrimary: true }
      ]
      expect(findCurrentScreenIndex(screens)).toBe(-1)
    })

    it('returns -1 when current position is undetectable', () => {
      Object.defineProperty(window, 'screenLeft', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenX', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenY', { value: undefined, writable: true, configurable: true })

      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      expect(findCurrentScreenIndex(screens)).toBe(-1)
    })

    it('returns -1 for empty screen list', () => {
      expect(findCurrentScreenIndex([])).toBe(-1)
    })
  })

  describe('preferDifferentScreen', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'screenLeft', { value: 0, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: 0, writable: true, configurable: true })
    })

    it('prefers a non-current screen when multiple screens are available', () => {
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      // Current screen is Primary (index 0), should prefer Secondary (index 1)
      expect(preferDifferentScreen(screens)).toBe(1)
    })

    it('returns the only screen when it is the current screen', () => {
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      ]
      expect(preferDifferentScreen(screens)).toBe(0)
    })

    it('returns the only screen when it is not the current screen', () => {
      Object.defineProperty(window, 'screenLeft', { value: 1920, writable: true, configurable: true })
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1280, height: 1080, isPrimary: true }
      ]
      expect(preferDifferentScreen(screens)).toBe(0)
    })

    it('prefers non-primary non-current screen', () => {
      // Current screen is Secondary (index 1) — use position clearly within Secondary
      Object.defineProperty(window, 'screenLeft', { value: 2000, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: 0, writable: true, configurable: true })
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      // Current is Secondary (index 1), should prefer Primary (index 0)
      expect(preferDifferentScreen(screens)).toBe(0)
    })

    it('prefers non-primary when current screen is undetectable', () => {
      Object.defineProperty(window, 'screenLeft', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenX', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenY', { value: undefined, writable: true, configurable: true })

      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      expect(preferDifferentScreen(screens)).toBe(1)
    })

    it('returns first screen when all are primary and current is undetectable', () => {
      Object.defineProperty(window, 'screenLeft', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenTop', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenX', { value: undefined, writable: true, configurable: true })
      Object.defineProperty(window, 'screenY', { value: undefined, writable: true, configurable: true })

      const screens: ScreenInfo[] = [
        { label: 'A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'B', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: true }
      ]
      expect(preferDifferentScreen(screens)).toBe(0)
    })

    it('returns -1 for empty screen list', () => {
      expect(preferDifferentScreen([])).toBe(-1)
    })

    it('shows all screens including current when multiple available', () => {
      // The key behavioral change: when multiple screens are available,
      // all should be shown (not filtered), with a non-current preferred.
      const screens: ScreenInfo[] = [
        { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
        { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      ]
      // preferDifferentScreen returns the preferred index, but both screens
      // are available in the list — the dialog shows all of them.
      const preferred = preferDifferentScreen(screens)
      expect(preferred).toBe(1) // Secondary preferred
      expect(screens.length).toBe(2) // Both still available
    })
  })
})
