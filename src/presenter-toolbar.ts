/**
 * Presenter Toolbar (0.3).
 *
 * A persistent toolbar at the bottom of Presenter View providing navigation
 * controls and placeholder buttons for future features.
 *
 * Responsibilities:
 * - Display Previous / Next navigation buttons connected to PresentationRuntime.
 * - Disable Previous on the first slide and Next on the last slide.
 * - Show disabled placeholder buttons for Overview and Fullscreen (future iterations).
 * - Show a secondary-actions menu button (⋯) that is disabled when no actions exist.
 *
 * Does NOT:
 * - Introduce a separate navigation state.
 * - Depend on Markdown parsing or HTML rendering.
 * - Implement Overview, Fullscreen, or secondary actions in this iteration.
 */

import { PresentationRuntime } from './runtime'

// ---------------------------------------------------------------------------
// PresenterToolbar
// ---------------------------------------------------------------------------

export class PresenterToolbar {
    private readonly root: HTMLElement
    private readonly btnPrevious: HTMLButtonElement
    private readonly btnNext: HTMLButtonElement
    private readonly runtime: PresentationRuntime
    private readonly unsubscribeRuntime: () => void
    private disposed = false

    constructor(
        container: HTMLElement,
        runtime: PresentationRuntime
    ) {
        this.runtime = runtime

        this.root = this.buildToolbar()
        container.appendChild(this.root)

        // Cache DOM references
        this.btnPrevious = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        this.btnNext = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        // Wire up navigation buttons
        this.btnPrevious.addEventListener('click', () => {
            this.runtime.previous()
        })
        this.btnNext.addEventListener('click', () => {
            this.runtime.next()
        })

        // Subscribe to runtime changes
        this.unsubscribeRuntime = runtime.subscribe(() => {
            this.updateFromRuntime()
        })

        // Initial state
        this.updateFromRuntime()
    }

    // -----------------------------------------------------------------------
    // State updates
    // -----------------------------------------------------------------------

    private updateFromRuntime(): void {
        if (this.disposed) return

        const activeIndex = this.runtime.activeIndex
        const totalSlides = this.runtime.totalSlides

        // Disable Previous on first slide
        if (activeIndex === 0) {
            this.btnPrevious.disabled = true
            this.btnPrevious.setAttribute('aria-disabled', 'true')
        } else {
            this.btnPrevious.disabled = false
            this.btnPrevious.removeAttribute('aria-disabled')
        }

        // Disable Next on last slide
        if (activeIndex >= totalSlides - 1) {
            this.btnNext.disabled = true
            this.btnNext.setAttribute('aria-disabled', 'true')
        } else {
            this.btnNext.disabled = false
            this.btnNext.removeAttribute('aria-disabled')
        }
    }

    // -----------------------------------------------------------------------
    // Layout construction
    // -----------------------------------------------------------------------

    private buildToolbar(): HTMLElement {
        const toolbar = document.createElement('nav')
        toolbar.id = 'presenter-toolbar'
        toolbar.setAttribute('role', 'toolbar')
        toolbar.setAttribute('aria-label', 'Presentation controls')

        toolbar.innerHTML = `
          <button type="button" id="pv-toolbar-prev" class="pv-toolbar-btn pv-toolbar-btn-nav" aria-label="Previous slide" title="Previous slide">
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>

          <button type="button" id="pv-toolbar-next" class="pv-toolbar-btn pv-toolbar-btn-nav" aria-label="Next slide" title="Next slide">
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
          </button>

          <span class="pv-toolbar-separator" aria-hidden="true"></span>

          <button type="button" id="pv-toolbar-overview" class="pv-toolbar-btn pv-toolbar-btn-disabled" aria-label="Slide overview (coming soon)" title="Slide overview — coming soon" disabled>
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </button>

          <button type="button" id="pv-toolbar-fullscreen" class="pv-toolbar-btn pv-toolbar-btn-disabled" aria-label="Toggle fullscreen (coming soon)" title="Fullscreen — coming soon" disabled>
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          </button>

          <button type="button" id="pv-toolbar-more" class="pv-toolbar-btn pv-toolbar-btn-disabled" aria-label="More options" title="More options" disabled>
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
          </button>
        `

        return toolbar
    }

    // -----------------------------------------------------------------------
    // Cleanup
    // -----------------------------------------------------------------------

    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        this.unsubscribeRuntime()
        if (this.root.parentNode) {
            this.root.parentNode.removeChild(this.root)
        }
    }
}
