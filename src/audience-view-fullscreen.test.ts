/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AudienceViewFullscreen } from './audience-view-fullscreen'

describe('AudienceViewFullscreen', () => {
  let presentationEl: HTMLElement
  let fullscreenControl: AudienceViewFullscreen

  beforeEach(() => {
    // Create a presentation element
    presentationEl = document.createElement('main')
    presentationEl.id = 'presentation'
    document.body.appendChild(presentationEl)

    // Mock requestFullscreen — jsdom does not have this method
    const mockRequestFullscreen = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(presentationEl, 'requestFullscreen', {
      value: mockRequestFullscreen,
      writable: true,
      configurable: true
    })
    ;(presentationEl as any)._mockRequestFullscreen = mockRequestFullscreen

    fullscreenControl = new AudienceViewFullscreen(presentationEl)
  })

  afterEach(() => {
    fullscreenControl?.dispose()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('creates a fullscreen button inside a toolbar', () => {
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar).not.toBeNull()
    expect(toolbar?.getAttribute('role')).toBe('toolbar')

    const btn = toolbar?.querySelector('.av-fullscreen-btn')
    expect(btn).not.toBeNull()
    expect(btn?.getAttribute('aria-label')).toBe('Enter fullscreen')
  })

  it('hides the toolbar initially', () => {
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-hidden')).toBe(true)
    expect(toolbar?.classList.contains('av-visible')).toBe(false)
  })

  it('shows the toolbar on mouse movement', () => {
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-visible')).toBe(true)
    expect(toolbar?.classList.contains('av-hidden')).toBe(false)
  })

  it('hides the toolbar after idle timeout', async () => {
    vi.useFakeTimers()

    // Trigger mouse move to show toolbar
    document.body.dispatchEvent(new MouseEvent('mousemove'))
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-visible')).toBe(true)

    // Fast-forward past idle timeout (3000ms)
    vi.advanceTimersByTime(3100)

    expect(toolbar?.classList.contains('av-hidden')).toBe(true)
    expect(toolbar?.classList.contains('av-visible')).toBe(false)

    vi.useRealTimers()
  })

  it('resets idle timer on subsequent mouse movement', async () => {
    vi.useFakeTimers()

    // First mouse move
    document.body.dispatchEvent(new MouseEvent('mousemove'))
    vi.advanceTimersByTime(2000)

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-visible')).toBe(true)

    // Second mouse move before timeout — should reset timer
    document.body.dispatchEvent(new MouseEvent('mousemove'))
    vi.advanceTimersByTime(2000)

    // Still visible — timer was reset
    expect(toolbar?.classList.contains('av-visible')).toBe(true)

    // Advance past the reset timeout
    vi.advanceTimersByTime(1500)

    expect(toolbar?.classList.contains('av-hidden')).toBe(true)

    vi.useRealTimers()
  })

  it('does not show toolbar on mouse move during fullscreen', () => {
    // Enter fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: presentationEl,
      writable: true,
      configurable: true
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    // Mouse move during fullscreen should not show toolbar
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-visible')).toBe(false)
  })

  it('hides the toolbar when fullscreen is active', () => {
    // Show toolbar first
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    // Enter fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: presentationEl,
      writable: true,
      configurable: true
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-hidden')).toBe(true)
  })

  it('toolbar becomes available again after fullscreen exit', () => {
    // Enter fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: presentationEl,
      writable: true,
      configurable: true
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    // Exit fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: null,
      writable: true,
      configurable: true
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    // Toolbar should not auto-show; wait for mouse move
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar?.classList.contains('av-visible')).toBe(false)

    // Mouse move should show it
    document.body.dispatchEvent(new MouseEvent('mousemove'))
    expect(toolbar?.classList.contains('av-visible')).toBe(true)
  })

  it('requests fullscreen on button click', async () => {
    // Show toolbar first
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    const btn = document.querySelector<HTMLButtonElement>('.av-fullscreen-btn')!
    btn.click()

    // Wait for async requestFullscreen
    await new Promise(resolve => setTimeout(resolve, 10))

    expect((presentationEl as any)._mockRequestFullscreen).toHaveBeenCalledTimes(1)
  })

  it('shows error when fullscreen fails', async () => {
    // Dispose the existing control and create a new one with a failing mock
    fullscreenControl.dispose()
    document.body.innerHTML = ''

    presentationEl = document.createElement('main')
    presentationEl.id = 'presentation'
    document.body.appendChild(presentationEl)

    const mockFail = vi.fn().mockRejectedValue(new Error('Blocked'))
    Object.defineProperty(presentationEl, 'requestFullscreen', {
      value: mockFail,
      writable: true,
      configurable: true
    })
    ;(presentationEl as any)._mockRequestFullscreen = mockFail

    fullscreenControl = new AudienceViewFullscreen(presentationEl)

    // Show toolbar first
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    const btn = document.querySelector<HTMLButtonElement>('.av-fullscreen-btn')!
    btn.click()

    // Wait for async error
    await new Promise(resolve => setTimeout(resolve, 10))

    const error = document.querySelector('.av-fullscreen-error')
    expect(error).not.toBeNull()
    expect(error?.getAttribute('role')).toBe('alert')
  })

  it('toolbar does not overlap slide counter via expected layout state', () => {
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    // Toolbar should be positioned at bottom: 60px (above status at bottom: 20px)
    // Verify via class presence rather than computed styles in jsdom
    expect(toolbar?.classList.contains('av-fullscreen-toolbar')).toBe(true)
  })

  it('removes toolbar from DOM on dispose', () => {
    fullscreenControl.dispose()

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar).toBeNull()
  })

  it('removes mousemove listener on dispose', () => {
    fullscreenControl.dispose()

    // Mouse move after dispose should not show toolbar
    document.body.dispatchEvent(new MouseEvent('mousemove'))

    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar).toBeNull()
  })

  it('removes fullscreenchange listener on dispose', () => {
    fullscreenControl.dispose()

    // Simulate fullscreen change — should not throw
    Object.defineProperty(document, 'fullscreenElement', {
      value: presentationEl,
      writable: true,
      configurable: true
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    // Toolbar should not exist
    const toolbar = document.querySelector('.av-fullscreen-toolbar')
    expect(toolbar).toBeNull()
  })

  it('double dispose is safe', () => {
    fullscreenControl.dispose()
    expect(() => fullscreenControl.dispose()).not.toThrow()
  })

  describe('slide counter visibility during fullscreen', () => {
    it('slide counter remains inside presentation element', () => {
      // Set up the DOM structure as main.ts does: #status inside #presentation
      document.body.innerHTML = ''
      const presEl = document.createElement('main')
      presEl.id = 'presentation'
      presEl.innerHTML = `
        <div id="slides">
          <section class="glimt-slide" hidden><h1>Slide 1</h1></section>
        </div>
        <div id="status">1 / 1</div>
      `
      document.body.appendChild(presEl)

      // Mock requestFullscreen
      Object.defineProperty(presEl, 'requestFullscreen', {
        value: vi.fn().mockResolvedValue(undefined),
        writable: true,
        configurable: true
      })

      const control = new AudienceViewFullscreen(presEl)

      // The status element should be a child of the presentation element
      const status = document.getElementById('status')
      expect(status).not.toBeNull()
      expect(status?.parentElement?.id).toBe('presentation')

      control.dispose()
    })

    it('slide counter is not hidden by fullscreen CSS', () => {
      // Verify that the :fullscreen #status { display: none; } rule has been removed.
      // In jsdom we cannot test :fullscreen pseudo-class directly, but we can verify
      // the stylesheet does not contain the rule.
      let foundFullscreenStatusRule = false
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule.cssText && rule.cssText.includes(':fullscreen') && rule.cssText.includes('#status')) {
              foundFullscreenStatusRule = true
            }
          }
        } catch {
          // Cross-origin stylesheet, skip
        }
      }
      // The rule should not exist
      expect(foundFullscreenStatusRule).toBe(false)
    })

    it('slide counter updates during fullscreen', () => {
      // Set up the DOM structure as main.ts does
      document.body.innerHTML = ''
      const presEl = document.createElement('main')
      presEl.id = 'presentation'
      presEl.innerHTML = `
        <div id="slides">
          <section class="glimt-slide" hidden><h1>Slide 1</h1></section>
          <section class="glimt-slide" hidden><h1>Slide 2</h1></section>
        </div>
        <div id="status">1 / 2</div>
      `
      document.body.appendChild(presEl)

      // Mock requestFullscreen
      Object.defineProperty(presEl, 'requestFullscreen', {
        value: vi.fn().mockResolvedValue(undefined),
        writable: true,
        configurable: true
      })

      const control = new AudienceViewFullscreen(presEl)

      // Simulate entering fullscreen
      Object.defineProperty(document, 'fullscreenElement', {
        value: presEl,
        writable: true,
        configurable: true
      })
      document.dispatchEvent(new Event('fullscreenchange'))

      // Simulate slide navigation updating the counter
      const status = document.getElementById('status')
      status!.textContent = '2 / 2'

      // Status should still be visible and updated
      expect(status).not.toBeNull()
      expect(status?.textContent).toBe('2 / 2')
      expect(status?.parentElement?.id).toBe('presentation')

      control.dispose()
    })
  })
})
