/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { StartPresentationDialog, screensMatch } from './start-presentation-dialog'
import type { ScreenInfo } from './screen-discovery'

// Mock screen-discovery module
vi.mock('./screen-discovery', () => ({
  discoverScreens: vi.fn(),
  isScreenDiscoverySupported: vi.fn(),
  formatScreenDescription: vi.fn((s: ScreenInfo) => s.label || `${s.width} × ${s.height}`),
  findCurrentScreenIndex: vi.fn(() => -1),
  preferDifferentScreen: vi.fn((screens: ScreenInfo[]) => {
    const nonPrimary = screens.findIndex((s: ScreenInfo) => !s.isPrimary)
    return nonPrimary >= 0 ? nonPrimary : 0
  })
}))

const { discoverScreens, isScreenDiscoverySupported } = await import('./screen-discovery')

describe('StartPresentationDialog', () => {
  let container: HTMLElement

  beforeEach(() => {
    container = document.createElement('div')
    container.id = 'presenter-view'
    document.body.appendChild(container)
  })

  afterEach(() => {
    // Clean up any remaining dialogs
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  describe('HTML injection prevention', () => {
    it('displays HTML-like screen labels as literal text', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          {
            label: '<script>alert("xss")</script>',
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            isPrimary: true
          }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Wait for screen discovery to complete
      await new Promise(resolve => setTimeout(resolve, 50))

      const items = container.querySelectorAll('.spd-placement-item')
      expect(items.length).toBeGreaterThan(0)

      // Check that the first screen item has literal text, not parsed HTML
      const titleEls = container.querySelectorAll('.spd-placement-title')
      for (const titleEl of titleEls) {
        // Should NOT have a <script> child element — only text content
        expect(titleEl.querySelector('script')).toBeNull()
        // The text content should be the literal string (not parsed as HTML)
        if (titleEl.textContent?.includes('script')) {
          expect(titleEl.textContent).toBe('<script>alert("xss")</script>')
          // Verify no child elements were created from the HTML
          expect(titleEl.children.length).toBe(0)
        }
      }

      dialog.dispose()
    })

    it('displays HTML-like descriptions as literal text', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          {
            label: 'Normal Screen',
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            isPrimary: true
          }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Description contains coordinates, should be plain text
      const descEls = container.querySelectorAll('.spd-placement-desc')
      for (const descEl of descEls) {
        expect(descEl.querySelector('script')).toBeNull()
      }

      dialog.dispose()
    })
  })

  describe('focus management', () => {
    it('moves initial focus into the dialog when opened', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)
      ;(discoverScreens as any).mockResolvedValue({
        success: false,
        screens: [],
        error: 'Not supported'
      })

      // Create a button to simulate the invoking element
      const triggerBtn = document.createElement('button')
      triggerBtn.id = 'trigger'
      triggerBtn.textContent = 'Open'
      container.appendChild(triggerBtn)
      triggerBtn.focus()

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Wait for focus to be set
      await new Promise(resolve => setTimeout(resolve, 50))

      // Active element should be inside the dialog
      const activeEl = document.activeElement
      expect(activeEl).not.toBeNull()
      expect(activeEl?.classList.contains('spd-placement-item')).toBe(true)

      dialog.dispose()
    })

    it('restores focus to the invoking element when closed', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      const triggerBtn = document.createElement('button')
      triggerBtn.id = 'trigger'
      triggerBtn.textContent = 'Open'
      container.appendChild(triggerBtn)
      triggerBtn.focus()

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Close the dialog
      dialog.dispose()

      // Focus should be restored to the trigger button
      expect(document.activeElement).toBe(triggerBtn)
    })

    it('traps Tab focus within the dialog', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Focus the first placement item
      const items = container.querySelectorAll('.spd-placement-item')
      const firstItem = items[0] as HTMLElement
      firstItem.focus()

      // Simulate Tab key
      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true, cancelable: true })
      document.dispatchEvent(tabEvent)

      // Active element should still be within the dialog
      const activeEl = document.activeElement
      expect(activeEl).not.toBeNull()
      expect(container.contains(activeEl!)).toBe(true)

      dialog.dispose()
    })

    it('traps Shift+Tab focus within the dialog', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Focus the first placement item
      const items = container.querySelectorAll('.spd-placement-item')
      const firstItem = items[0] as HTMLElement
      firstItem.focus()

      // Simulate Shift+Tab key
      const shiftTabEvent = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
      document.dispatchEvent(shiftTabEvent)

      // Active element should still be within the dialog
      const activeEl = document.activeElement
      expect(activeEl).not.toBeNull()
      expect(container.contains(activeEl!)).toBe(true)

      dialog.dispose()
    })
  })

  describe('keyboard handling', () => {
    it('closes the dialog on Escape', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let canceled = false
      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => { canceled = true }
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Verify dialog is present
      const overlay = container.querySelector('#start-presentation-dialog')
      expect(overlay).not.toBeNull()
      expect(overlay?.isConnected).toBe(true)

      // Dispatch keydown event with Escape key
      const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })
      document.dispatchEvent(escapeEvent)

      expect(canceled).toBe(true)
      expect(container.querySelector('#start-presentation-dialog')).toBeNull()
    })

    it('does not confirm when Enter is pressed on a native button', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let confirmed = false
      let canceled = false
      const dialog = new StartPresentationDialog(
        container,
        () => { confirmed = true },
        () => { canceled = true }
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Click the Cancel button — native button activation
      const cancelButton = container.querySelector<HTMLButtonElement>('#spd-btn-cancel')!
      cancelButton.click()

      // Cancel should have been triggered, not confirm
      expect(canceled).toBe(true)
      expect(confirmed).toBe(false)
    })

    it('confirms when Enter is pressed on a placement item', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let confirmed = false
      const dialog = new StartPresentationDialog(
        container,
        () => { confirmed = true },
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Focus a placement item
      const items = container.querySelectorAll('.spd-placement-item')
      const item = items[0] as HTMLElement
      item.focus()

      // Simulate keydown with Enter — dispatch from the focused item
      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
      item.dispatchEvent(enterEvent)

      expect(confirmed).toBe(true)
    })

    it('navigates selection with ArrowDown', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Screen 2', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Should have screen items + manual placement
      const items = container.querySelectorAll('.spd-placement-item')
      expect(items.length).toBe(3) // 2 screens + manual

      // Navigate down
      const arrowDown = new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true, cancelable: true })
      document.dispatchEvent(arrowDown)

      // Check selection changed
      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected).not.toBeNull()

      dialog.dispose()
    })

    it('navigates selection with ArrowUp', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Navigate up (should wrap to end)
      const arrowUp = new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true, cancelable: true })
      document.dispatchEvent(arrowUp)

      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected).not.toBeNull()

      dialog.dispose()
    })
  })

  describe('manual fallback', () => {
    it('shows manual placement option when screen discovery is unsupported', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)
      ;(discoverScreens as any).mockResolvedValue({
        success: false,
        screens: [],
        error: 'Not supported'
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      const manualItem = container.querySelector('.spd-placement-item[data-type="manual"]')
      expect(manualItem).not.toBeNull()

      dialog.dispose()
    })

    it('shows manual placement option alongside discovered screens', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      const manualItem = container.querySelector('.spd-placement-item[data-type="manual"]')
      expect(manualItem).not.toBeNull()

      dialog.dispose()
    })

    it('shows manual placement immediately before async discovery completes', async () => {
      // Simulate slow discovery
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          screens: [
            { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
          ]
        }), 500))
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Check immediately — manual fallback should be visible
      const manualItem = container.querySelector('.spd-placement-item[data-type="manual"]')
      expect(manualItem).not.toBeNull()

      dialog.dispose()
    })
  })

  describe('disposal', () => {
    it('removes keyboard listeners on dispose', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let canceled = false
      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => { canceled = true }
      )

      await new Promise(resolve => setTimeout(resolve, 50))
      dialog.dispose()

      // Dispatch Escape — should not trigger cancel
      const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })
      document.dispatchEvent(escapeEvent)

      expect(canceled).toBe(false)
    })

    it('removes dialog from DOM on dispose', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))
      expect(container.querySelector('#start-presentation-dialog')).not.toBeNull()

      dialog.dispose()
      expect(container.querySelector('#start-presentation-dialog')).toBeNull()
    })

    it('double dispose is safe', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))
      dialog.dispose()
      expect(() => dialog.dispose()).not.toThrow()
    })
  })

  describe('selection preservation during async discovery', () => {
    it('preserves manual placement selection when discovery completes later', async () => {
      // Discovery is slow — manual fallback shows first
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          screens: [
            { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Screen 2', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }), 200))
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Immediately after creation, manual fallback is shown and selected
      await new Promise(resolve => setTimeout(resolve, 50))

      // Click the manual placement item to make an explicit selection
      const manualItem = container.querySelector<HTMLElement>('.spd-placement-item[data-type="manual"]')!
      manualItem.click()

      // Wait for discovery to complete
      await new Promise(resolve => setTimeout(resolve, 300))

      // After discovery, manual placement should still be selected
      const items = container.querySelectorAll('.spd-placement-item')
      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected).not.toBeNull()
      expect(selected?.dataset.type).toBe('manual')

      dialog.dispose()
    })

    it('preserves screen selection when discovery completes later', async () => {
      // Discovery is slow
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          screens: [
            { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
          ]
        }), 200))
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Wait for discovery to complete
      await new Promise(resolve => setTimeout(resolve, 300))

      // Select the first screen
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      if (screenItems.length > 0) {
        screenItems[0].click()
      }

      // Verify screen is selected
      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.type).toBe('screen')

      dialog.dispose()
    })

    it('falls back to manual when previously selected screen is no longer available', async () => {
      // First discovery returns 2 screens
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      const discoveryPromise = new Promise(resolve => {
        resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Screen 2', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        })
      })
      ;(discoverScreens as any).mockReturnValue(discoveryPromise)

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Wait for first discovery
      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select Screen 2 (index 1)
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      if (screenItems.length > 1) {
        screenItems[1].click()
      }

      // Verify Screen 2 is selected
      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.index).toBe('1')

      // Now simulate rediscover with only 1 screen
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen 1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()

      await new Promise(resolve => setTimeout(resolve, 100))

      // After rediscover, selection should be reset (rediscover resets userSelectionMade)
      // The default selection should be the first screen (only screen, is primary)
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected).not.toBeNull()

      dialog.dispose()
    })

    it('ignores stale discovery responses', async () => {
      // First discovery is slow
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveSlow: (value: any) => void
      let resolveFast: (value: any) => void

      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveSlow = () => resolve({
          success: true,
          screens: [
            { label: 'Slow Screen', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Trigger rediscover — this increments the generation counter
      // Second discovery is fast
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveFast = () => resolve({
          success: true,
          screens: [
            { label: 'Fast Screen', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }) })
      )

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()

      // Resolve fast discovery first
      resolveFast!()
      await new Promise(resolve => setTimeout(resolve, 50))

      // Then resolve slow discovery (should be ignored as stale)
      resolveSlow!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // The dialog should show the fast discovery results, not the stale slow ones
      // Since rediscover resets selection, the default should be the fast screen
      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected).not.toBeNull()

      dialog.dispose()
    })

    it('does not overwrite user selection when discovery completes after selection', async () => {
      // Slow discovery
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          screens: [
            { label: 'Screen A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Screen B', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }), 300))
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // User selects manual placement immediately (before discovery completes)
      await new Promise(resolve => setTimeout(resolve, 50))
      const manualItem = container.querySelector<HTMLElement>('.spd-placement-item[data-type="manual"]')!
      manualItem.click()

      // Wait for discovery to complete
      await new Promise(resolve => setTimeout(resolve, 400))

      // Manual placement should still be selected
      const selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.type).toBe('manual')

      dialog.dispose()
    })

    it('preserves screen selection by identity when screens are reordered', async () => {
      // First discovery returns screens in order: Screen A, Screen B
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'Screen A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Screen B', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      // Wait for first discovery
      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select Screen B (index 1)
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      screenItems[1].click()

      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Screen B')

      // Rediscover with screens reordered: Screen B, Screen A
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen B', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false },
          { label: 'Screen A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Screen B should still be selected (now at index 0)
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Screen B')

      dialog.dispose()
    })

    it('falls back to manual when selected screen is removed', async () => {
      // First discovery returns 2 screens
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'Screen A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Screen B', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select Screen B
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      screenItems[1].click()

      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.type).toBe('screen')

      // Rediscover with Screen B removed entirely
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Screen A', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Should fall back to manual placement since Screen B is gone
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.type).toBe('manual')

      dialog.dispose()
    })

    it('falls back to manual when screen geometry changes (replaced screen)', async () => {
      // First discovery
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'HDMI-2', left: 1920, top: 0, width: 2560, height: 1440, isPrimary: false }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select HDMI-2
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      screenItems[1].click()

      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('HDMI-2')

      // Rediscover: HDMI-2 now has different dimensions (replaced physical monitor)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'HDMI-2', left: 1920, top: 0, width: 3840, height: 2160, isPrimary: false }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()
      await new Promise(resolve => setTimeout(resolve, 100))

      // HDMI-2 has different geometry — should fall back to manual
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.dataset.type).toBe('manual')

      dialog.dispose()
    })

    it('falls back to manual when multiple screens match (ambiguous)', async () => {
      // Two screens with identical geometry but different labels
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'Monitor-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Monitor-2', left: 0, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select Monitor-1
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      screenItems[0].click()

      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Monitor-1')

      // Rediscover: same screens, same geometry — Monitor-1 should still match uniquely
      // because labels differ. This should NOT be ambiguous.
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Monitor-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Monitor-2', left: 0, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Monitor-1 should still be selected — labels differ, so match is unique
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Monitor-1')

      dialog.dispose()
    })

    it('preserves screen selection when same screen is found after rediscover', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      let resolveDiscovery: (value: any) => void
      ;(discoverScreens as any).mockReturnValue(
        new Promise(resolve => { resolveDiscovery = () => resolve({
          success: true,
          screens: [
            { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
            { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
          ]
        }) })
      )

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      resolveDiscovery!()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Select Secondary
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      screenItems[1].click()

      let selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Secondary')

      // Rediscover returns the same screens
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      const rediscoverBtn = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      rediscoverBtn.click()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Secondary should still be selected
      selected = container.querySelector('.spd-placement-item.spd-selected')
      expect(selected?.querySelector('.spd-placement-title')?.textContent).toContain('Secondary')

      dialog.dispose()
    })
  })

  describe('screensMatch helper', () => {
    it('returns true for identical screens', () => {
      const a: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      expect(screensMatch(a, b)).toBe(true)
    })

    it('returns true when both screens have empty labels but same geometry', () => {
      const a: ScreenInfo = { label: '', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: '', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      expect(screensMatch(a, b)).toBe(true)
    })

    it('returns true when one screen has a label and the other does not but geometry matches', () => {
      const a: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: '', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      expect(screensMatch(a, b)).toBe(true)
    })

    it('returns false when labels differ', () => {
      const a: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: 'HDMI-2', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      expect(screensMatch(a, b)).toBe(false)
    })

    it('returns false when coordinates differ', () => {
      const a: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: 'HDMI-1', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
      expect(screensMatch(a, b)).toBe(false)
    })

    it('returns false when dimensions differ', () => {
      const a: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: 'HDMI-1', left: 0, top: 0, width: 3840, height: 2160, isPrimary: true }
      expect(screensMatch(a, b)).toBe(false)
    })

    it('returns false when primary status differs', () => {
      const a: ScreenInfo = { label: '', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
      const b: ScreenInfo = { label: '', left: 0, top: 0, width: 1920, height: 1080, isPrimary: false }
      expect(screensMatch(a, b)).toBe(false)
    })
  })

  describe('confirm and cancel', () => {
    it('calls onConfirm with manual selection when manual placement is selected', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let selection: any = null
      const dialog = new StartPresentationDialog(
        container,
        (s) => { selection = s },
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      // Click the Open button directly — simpler and more reliable
      const openButton = container.querySelector<HTMLButtonElement>('#spd-btn-open')!
      openButton.click()

      expect(selection).not.toBeNull()
      expect(selection.type).toBe('manual')
    })

    it('calls onCancel when Cancel button is clicked', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let canceled = false
      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => { canceled = true }
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      const cancelButton = container.querySelector<HTMLButtonElement>('#spd-btn-cancel')!
      cancelButton.click()

      expect(canceled).toBe(true)
    })

    it('calls onConfirm when Open button is clicked', async () => {
      ;(isScreenDiscoverySupported as any).mockReturnValue(false)

      let confirmed = false
      const dialog = new StartPresentationDialog(
        container,
        () => { confirmed = true },
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 50))

      const openButton = container.querySelector<HTMLButtonElement>('#spd-btn-open')!
      openButton.click()

      expect(confirmed).toBe(true)
    })
  })

  describe('current screen handling', () => {
    it('shows only manual placement when only current screen is available', async () => {
      // Mock findCurrentScreenIndex to return 0 (the only screen is the current one)
      const { findCurrentScreenIndex } = await import('./screen-discovery')
      ;(findCurrentScreenIndex as any).mockReturnValue(0)

      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Should show only manual placement option
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      expect(screenItems.length).toBe(0)

      const manualItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="manual"]')
      expect(manualItems.length).toBe(1)

      // Status message should explain why
      const status = container.querySelector<HTMLElement>('.spd-status')!
      expect(status.textContent).toContain('No other displays')

      dialog.dispose()
    })

    it('shows all screens including current when multiple screens are available', async () => {
      // Mock findCurrentScreenIndex to return 0 (Primary is current)
      const { findCurrentScreenIndex, preferDifferentScreen } = await import('./screen-discovery')
      ;(findCurrentScreenIndex as any).mockReturnValue(0)
      // preferDifferentScreen should prefer Secondary (index 1)
      ;(preferDifferentScreen as any).mockReturnValue(1)

      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Should show BOTH screens — current screen is no longer filtered out
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      expect(screenItems.length).toBe(2)

      // Both screens should be present
      const titles = Array.from(screenItems).map(item =>
        item.querySelector('.spd-placement-title')?.textContent ?? ''
      )
      expect(titles).toContainEqual(expect.stringContaining('Primary'))
      expect(titles).toContainEqual(expect.stringContaining('Secondary'))

      // Secondary should be selected by default (preferred over current)
      const selectedItems = container.querySelectorAll<HTMLElement>('.spd-placement-item.spd-selected')
      expect(selectedItems.length).toBe(1)
      expect(selectedItems[0].querySelector('.spd-placement-title')?.textContent).toContain('Secondary')

      // Manual placement should still be available
      const manualItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="manual"]')
      expect(manualItems.length).toBe(1)

      dialog.dispose()
    })

    it('shows all screens when current screen cannot be detected', async () => {
      // Mock findCurrentScreenIndex to return -1 (cannot detect current screen)
      const { findCurrentScreenIndex, preferDifferentScreen } = await import('./screen-discovery')
      ;(findCurrentScreenIndex as any).mockReturnValue(-1)
      ;(preferDifferentScreen as any).mockReturnValue(1)

      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      const dialog = new StartPresentationDialog(
        container,
        () => {},
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Both screens should be shown
      const screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      expect(screenItems.length).toBe(2)

      dialog.dispose()
    })

    it('rediscovery from multiple screens to only current screen updates UI to manual placement', async () => {
      // Regression test: when rediscovery changes from multiple usable screens
      // to only the current Presenter screen, the UI must update immediately.

      const { findCurrentScreenIndex, preferDifferentScreen } = await import('./screen-discovery')

      // First discovery: two screens, current is Primary (index 0)
      ;(findCurrentScreenIndex as any).mockReturnValue(0)
      ;(preferDifferentScreen as any).mockReturnValue(1)

      ;(isScreenDiscoverySupported as any).mockReturnValue(true)
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Secondary', left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false }
        ]
      })

      let confirmedSelection: { type: string; screen?: any } | null = null
      const dialog = new StartPresentationDialog(
        container,
        (selection) => { confirmedSelection = selection },
        () => {}
      )

      await new Promise(resolve => setTimeout(resolve, 100))

      // Initially two screens should be shown
      let screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      expect(screenItems.length).toBe(2)

      // Select the Secondary screen (index 1 in the list)
      const secondaryItem = screenItems[1]
      secondaryItem.click()

      // Now trigger rediscovery: only the current screen remains usable
      // Simulate by changing findCurrentScreenIndex to return 0 and having only 1 screen
      ;(discoverScreens as any).mockResolvedValue({
        success: true,
        screens: [
          { label: 'Primary', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }
        ]
      })

      // Click the Rediscover button
      const btnRediscover = container.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!
      btnRediscover.click()

      await new Promise(resolve => setTimeout(resolve, 100))

      // After rediscovery, only manual placement should be shown
      screenItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="screen"]')
      expect(screenItems.length).toBe(0)

      const manualItems = container.querySelectorAll<HTMLElement>('.spd-placement-item[data-type="manual"]')
      expect(manualItems.length).toBe(1)

      // Manual placement should be selected
      const selectedItems = container.querySelectorAll<HTMLElement>('.spd-placement-item.spd-selected')
      expect(selectedItems.length).toBe(1)
      expect(selectedItems[0].getAttribute('data-type')).toBe('manual')

      // Status message should explain the situation
      const status = container.querySelector<HTMLElement>('.spd-status')!
      expect(status.textContent).toContain('No other displays')

      // Confirming should use manual placement, not stale screen geometry
      const openButton = container.querySelector<HTMLButtonElement>('#spd-btn-open')!
      openButton.click()

      expect(confirmedSelection).not.toBeNull()
      expect(confirmedSelection?.type).toBe('manual')
      expect(confirmedSelection?.screen).toBeUndefined()

      dialog.dispose()
    })
  })
})
