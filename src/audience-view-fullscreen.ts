/**
 * Audience View Fullscreen Control (v0.3D.2B).
 *
 * A small, accessible centered-bottom overlay inside Audience View that
 * requests fullscreen on the presentation element.
 *
 * Responsibilities:
 * - Render a centered bottom toolbar with an Enter Fullscreen button.
 * - Auto-hide the toolbar after idle (mouse stops moving).
 * - Show the toolbar on mouse movement.
 * - Hide the toolbar while fullscreen is active.
 * - Show the toolbar again when fullscreen is exited.
 * - Handle fullscreen errors gracefully.
 * - Keep the slide counter visible and unobstructed.
 *
 * Does NOT:
 * - Add presenter navigation controls to Audience View.
 * - Interfere with presentation rendering, slide scaling or synchronization.
 * - Confuse browser F11 fullscreen with Fullscreen API state.
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Idle timeout in milliseconds before auto-hiding the toolbar */
const IDLE_TIMEOUT_MS = 3000

// ---------------------------------------------------------------------------
// AudienceViewFullscreen
// ---------------------------------------------------------------------------

export class AudienceViewFullscreen {
  private readonly presentationElement: HTMLElement
  private readonly toolbar: HTMLElement
  private readonly fullscreenBtn: HTMLButtonElement
  private disposed = false
  private fullscreenChangeHandler: (() => void) | null = null
  private mouseMoveHandler: (() => void) | null = null
  private mouseLeaveHandler: (() => void) | null = null
  private idleTimer: ReturnType<typeof setTimeout> | null = null

  constructor(presentationElement: HTMLElement) {
    this.presentationElement = presentationElement

    this.toolbar = this.buildToolbar()
    this.fullscreenBtn = this.toolbar.querySelector<HTMLButtonElement>('.av-fullscreen-btn')!
    document.body.appendChild(this.toolbar)

    // Wire up click handler
    this.fullscreenBtn.addEventListener('click', () => {
      this.requestFullscreen()
    })

    // Listen for fullscreen changes
    this.fullscreenChangeHandler = () => {
      this.onFullscreenChange()
    }
    document.addEventListener('fullscreenchange', this.fullscreenChangeHandler)

    // Mouse movement detection on the document body
    this.mouseMoveHandler = () => {
      this.onMouseMove()
    }
    document.body.addEventListener('mousemove', this.mouseMoveHandler)

    // Hide the toolbar promptly when the pointer leaves the presentation area
    this.mouseLeaveHandler = () => {
      this.onMouseLeave()
    }
    presentationElement.addEventListener('mouseleave', this.mouseLeaveHandler)

    // Initial state — toolbar hidden
    this.hideToolbar()
  }

  private buildToolbar(): HTMLElement {
    const toolbar = document.createElement('div')
    toolbar.className = 'av-fullscreen-toolbar'
    toolbar.setAttribute('role', 'toolbar')
    toolbar.setAttribute('aria-label', 'Presentation controls')

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'av-fullscreen-btn'
    btn.setAttribute('aria-label', 'Enter fullscreen')
    btn.title = 'Enter fullscreen'

    // Fullscreen expand icon
    btn.innerHTML = `
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 3 21 3 21 9"/>
        <polyline points="9 21 3 21 3 15"/>
        <line x1="14" y1="4" x2="20" y2="10"/>
        <line x1="10" y1="20" x2="4" y2="14"/>
      </svg>
    `

    toolbar.appendChild(btn)
    return toolbar
  }

  private onMouseMove(): void {
    if (this.disposed) return
    // If fullscreen is active, don't show toolbar
    if (document.fullscreenElement) return

    this.showToolbar()
    this.resetIdleTimer()
  }

  private onMouseLeave(): void {
    if (this.disposed) return
    // Don't hide if the toolbar or a descendant has keyboard focus
    if (this.toolbar.contains(document.activeElement)) return
    // Clear the idle timer and hide promptly
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
    this.hideToolbar()
  }

  private showToolbar(): void {
    if (this.disposed) return
    this.toolbar.classList.add('av-visible')
    this.toolbar.classList.remove('av-hidden')
    this.fullscreenBtn.classList.remove('av-fullscreen-active')
    this.fullscreenBtn.removeAttribute('aria-hidden')
  }

  private hideToolbar(): void {
    if (this.disposed) return
    // Don't hide if the toolbar or a descendant has keyboard focus
    if (this.toolbar.contains(document.activeElement)) return
    this.toolbar.classList.remove('av-visible')
    this.toolbar.classList.add('av-hidden')
  }

  private resetIdleTimer(): void {
    if (this.disposed) return
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null
      if (!this.disposed) {
        this.hideToolbar()
      }
    }, IDLE_TIMEOUT_MS)
  }

  private onFullscreenChange(): void {
    if (this.disposed) return

    if (document.fullscreenElement) {
      // Fullscreen is active — hide the toolbar
      this.hideToolbar()
    } else {
      // Fullscreen exited — toolbar becomes available again on mouse move
      // Don't auto-show; wait for user interaction
    }
  }

  private requestFullscreen(): void {
    if (this.disposed) return

    // Use the presentation element for fullscreen
    const target = this.presentationElement ?? document.getElementById('presentation')
    if (!target) return

    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {
        // Fullscreen request was rejected — show a non-disruptive error
        this.showFullscreenError()
      })
    } else {
      this.showFullscreenError()
    }
  }

  private showFullscreenError(): void {
    if (this.disposed) return

    // Remove existing error if present
    this.hideFullscreenError()

    const error = document.createElement('div')
    error.className = 'av-fullscreen-error'
    error.setAttribute('role', 'alert')
    error.textContent = 'Fullscreen not available — try pressing F11 in your browser.'

    document.body.appendChild(error)

    // Auto-remove after animation
    setTimeout(() => {
      this.hideFullscreenError()
    }, 3200)
  }

  private hideFullscreenError(): void {
    if (this.disposed) return
    const existing = document.querySelector('.av-fullscreen-error')
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing)
    }
  }

  /**
   * Dispose the fullscreen control, removing listeners and DOM elements.
   */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true

    // Clear idle timer
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }

    // Remove fullscreen change listener
    if (this.fullscreenChangeHandler) {
      document.removeEventListener('fullscreenchange', this.fullscreenChangeHandler)
      this.fullscreenChangeHandler = null
    }

    // Remove mouse move listener
    if (this.mouseMoveHandler) {
      document.body.removeEventListener('mousemove', this.mouseMoveHandler)
      this.mouseMoveHandler = null
    }

    // Remove mouse leave listener
    if (this.mouseLeaveHandler) {
      this.presentationElement.removeEventListener('mouseleave', this.mouseLeaveHandler)
      this.mouseLeaveHandler = null
    }

    // Remove toolbar from DOM
    if (this.toolbar.parentNode) {
      this.toolbar.parentNode.removeChild(this.toolbar)
    }

    // Hide any pending error
    this.hideFullscreenError()
  }
}
