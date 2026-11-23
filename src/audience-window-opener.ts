// ---------------------------------------------------------------------------
// Audience Window Opener
// ---------------------------------------------------------------------------
// Opens and reuses a browser window for the Audience View.
// Constructs the correct URL, handles window reuse, and reports popup-block
// failures via a callback.
//
// v0.3D.2B: Supports screen-targeted opening with specific geometry.
// ---------------------------------------------------------------------------

import type { ScreenInfo } from './screen-discovery'

export interface AudienceWindowOpenerOptions {
  onPopupBlocked?: () => void
  /** Called when the managed window's open/closed state changes */
  onStateChange?: (isOpen: boolean) => void
}

/**
 * Options for opening the Audience View with screen-specific placement.
 */
export interface AudienceOpenOptions {
  /** Target screen for placement (optional — if absent, use default placement) */
  screen?: ScreenInfo
}

export class AudienceWindowOpener {
  private window: Window | null = null
  private onPopupBlocked?: () => void
  private onStateChange?: (isOpen: boolean) => void
  private pollTimer: number | null = null

  constructor(options?: AudienceWindowOpenerOptions) {
    this.onPopupBlocked = options?.onPopupBlocked
    this.onStateChange = options?.onStateChange
  }

  /**
   * Construct the Audience View URL from the current page URL.
   * Sets role=audience while preserving other query parameters.
   */
  buildAudienceUrl(): string {
    const url = new URL(window.location.href)
    url.searchParams.set('role', 'audience')
    return url.toString()
  }

  /**
   * Default feature string for the Audience View popup window.
   * Requests a separate browser window with sensible initial dimensions
   * suitable for a secondary monitor. Browser settings may override this
   * and open a tab instead.
   */
  static readonly DEFAULT_WINDOW_FEATURES = 'popup=yes,width=1280,height=720'

  /**
   * Name for the Audience View window, used for reuse and focus.
   */
  static readonly WINDOW_NAME = 'glimt-audience'

  /**
   * Open or reuse the Audience View window.
   * If the window is already open, focus it.
   * If the window is closed or never opened, open a new one.
   * If window.open() returns null (popup blocked), call onPopupBlocked.
   *
   * @returns true if the window is now open (newly opened or reused), false otherwise.
   *
   * @param options Optional screen placement info. If provided, positions
   *                the window on the specified screen.
   *
   * IMPORTANT: This method must be called synchronously from a user gesture
   * (e.g., click handler) to avoid being blocked by popup blockers.
   * Do not await async operations before calling window.open().
   */
  open(options?: AudienceOpenOptions): boolean {
    // Reuse existing window if still open
    if (this.window && !this.window.closed) {
      this.window.focus()
      return true
    }

    const url = this.buildAudienceUrl()
    let features = this.buildWindowFeatures(options?.screen)

    // If screen geometry is unusable, fall back to default placement
    if (features === null) {
      features = AudienceWindowOpener.DEFAULT_WINDOW_FEATURES
    }

    try {
      const opened = window.open(
        url,
        AudienceWindowOpener.WINDOW_NAME,
        features
      )
      if (!opened) {
        // Popup blocked by browser
        this.onPopupBlocked?.()
        return false
      }
      this.window = opened
      // Start polling for external closure now that a window is open
      this.startPolling()
      // Notify listeners that the window is now open
      this.onStateChange?.(true)
      return true
    } catch {
      // window.open() threw — treat as popup blocked
      this.onPopupBlocked?.()
      return false
    }
  }

  /**
   * Minimum usable popup window dimensions.
   */
  static readonly MIN_WIDTH = 320
  static readonly MIN_HEIGHT = 240

  /**
   * Build the window features string for window.open().
   * If a target screen is provided, position the window on that screen
   * with dimensions that fit within the screen's geometry.
   * 
   * Returns null if the screen geometry is too small for a usable popup,
   * signaling the caller to fall back to manual placement.
   */
  buildWindowFeatures(screen?: ScreenInfo): string | null {
    if (!screen) {
      return AudienceWindowOpener.DEFAULT_WINDOW_FEATURES
    }

    // Validate screen geometry — reject non-finite or negative dimensions
    if (!isFinite(screen.left) || !isFinite(screen.top) ||
        !isFinite(screen.width) || !isFinite(screen.height) ||
        screen.width <= 0 || screen.height <= 0) {
      return null
    }

    // Calculate window dimensions that fit within the screen,
    // leaving some margin for browser chrome and taskbars.
    const margin = 40
    let width = Math.min(1280, screen.width - margin * 2)
    let height = Math.min(720, screen.height - margin * 2)

    // Ensure minimum usable dimensions
    width = Math.max(AudienceWindowOpener.MIN_WIDTH, width)
    height = Math.max(AudienceWindowOpener.MIN_HEIGHT, height)

    // If the screen is too small even for minimum dimensions, fall back to manual placement
    if (width > screen.width || height > screen.height) {
      return null
    }

    // Center the window on the target screen
    const left = screen.left + Math.round((screen.width - width) / 2)
    const top = screen.top + Math.round((screen.height - height) / 2)

    return `popup=yes,left=${left},top=${top},width=${width},height=${height}`
  }

  /**
   * Return whether the managed window is currently open.
   */
  isOpen(): boolean {
    return this.window !== null && !this.window.closed
  }

  /**
   * Close only the managed Audience View window.
   * No-op if no managed window is open.
   * Clears the reference and notifies state-change listeners only if
   * the window is actually closed after calling window.close().
   */
  closeManagedWindow(): void {
    if (!this.window || this.window.closed) return

    try {
      this.window.close()
    } catch {
      // Ignore errors from close()
    }

    // Verify the window is actually closed before clearing the reference.
    // Some browsers refuse to close windows not opened by script.
    if (this.window.closed) {
      this.stopPolling()
      this.clearWindowReference(/* notify */ true)
    }
    // If the window is still open, retain the reference and keep polling.
  }

  /**
   * Start polling for external window closure.
   * Checks every 500 ms whether the managed window has been closed
   * by the user (e.g., via browser window controls).
   * Called internally when a window is successfully opened.
   */
  startPolling(): void {
    this.stopPolling()
    this.pollTimer = window.setInterval(() => {
      if (this.window && this.window.closed) {
        this.stopPolling()
        this.clearWindowReference(/* notify */ true)
      }
    }, 500)
  }

  /**
   * Stop the external-closure polling timer.
   */
  stopPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  /**
   * Clear the stored window reference.
   * @param notify If true, fire onStateChange(false) when a window reference existed.
   */
  private clearWindowReference(notify: boolean = false): void {
    const hadWindow = this.window !== null
    this.window = null
    if (notify && hadWindow && this.onStateChange) {
      this.onStateChange(false)
    }
  }

  /**
   * Clear the stored window reference.
   */
  dispose() {
    this.stopPolling()
    this.clearWindowReference(/* notify */ false)
  }
}
