// ---------------------------------------------------------------------------
// Audience Window Opener
// ---------------------------------------------------------------------------
// Opens and reuses a browser window for the Audience View.
// Constructs the correct URL, handles window reuse, and reports popup-block
// failures via a callback.
// ---------------------------------------------------------------------------

export interface AudienceWindowOpenerOptions {
  onPopupBlocked?: () => void
}

export class AudienceWindowOpener {
  private window: Window | null = null
  private onPopupBlocked?: () => void

  constructor(options?: AudienceWindowOpenerOptions) {
    this.onPopupBlocked = options?.onPopupBlocked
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
   * Feature string for the Audience View popup window.
   * Requests a separate browser window with sensible initial dimensions
   * suitable for a secondary monitor. Browser settings may override this
   * and open a tab instead.
   */
  static readonly WINDOW_FEATURES = 'popup=yes,width=1280,height=720'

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
   * Requests a separate popup window via the third argument. Browser
   * settings may override this and open a tab instead.
   */
  open() {
    // Reuse existing window if still open
    if (this.window && !this.window.closed) {
      this.window.focus()
      return
    }

    const url = this.buildAudienceUrl()

    try {
      const opened = window.open(
        url,
        AudienceWindowOpener.WINDOW_NAME,
        AudienceWindowOpener.WINDOW_FEATURES
      )
      if (!opened) {
        // Popup blocked by browser
        this.onPopupBlocked?.()
        return
      }
      this.window = opened
    } catch {
      // window.open() threw — treat as popup blocked
      this.onPopupBlocked?.()
    }
  }

  /**
   * Clear the stored window reference.
   */
  dispose() {
    this.window = null
  }
}
