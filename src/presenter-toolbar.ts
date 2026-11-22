/**
 * Presenter Toolbar (0.3).
 *
 * A persistent toolbar at the bottom of Presenter View providing navigation
 * controls and placeholder buttons for future features.
 *
 * Responsibilities:
 * - Display Previous / Next navigation buttons connected to PresentationRuntime.
 * - Disable Previous/Next when no visible slide exists in the requested direction.
 * - Show disabled placeholder button for Overview (future iterations).
 * - Show an enabled Open Audience View button.
 * - Show a secondary-actions menu button (⋯) that is disabled when no actions exist.
 *
 * Does NOT:
 * - Introduce a separate navigation state.
 * - Depend on Markdown parsing or HTML rendering.
 * - Implement Overview or secondary actions in this iteration.
 */

import { PresentationRuntime } from './runtime'

// ---------------------------------------------------------------------------
// PresenterToolbar
// ---------------------------------------------------------------------------

export class PresenterToolbar {
    private readonly root: HTMLElement
    private readonly btnPrevious: HTMLButtonElement
    private readonly btnNext: HTMLButtonElement
    private readonly btnVisibility: HTMLButtonElement
    private readonly runtime: PresentationRuntime
    private readonly unsubscribeRuntime: () => void
    private readonly unsubscribeVisibility: () => void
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
        this.btnVisibility = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!

        // Wire up navigation buttons
        this.btnPrevious.addEventListener('click', () => {
            this.runtime.previous()
        })
        this.btnNext.addEventListener('click', () => {
            this.runtime.next()
        })

        // Wire up visibility toggle button
        this.btnVisibility.addEventListener('click', () => {
            this.toggleCurrentSlideVisibility()
        })

        // Subscribe to runtime changes — updates button states on navigation
        this.unsubscribeRuntime = runtime.subscribe(() => {
            this.updateFromRuntime()
        })

        // Subscribe to visibility changes — button states may change when slides are hidden/shown
        this.unsubscribeVisibility = runtime.subscribeVisibility(() => {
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

        // Disable Previous when no visible slide exists backward
        if (!this.runtime.canGoPrevious()) {
            this.btnPrevious.disabled = true
            this.btnPrevious.setAttribute('aria-disabled', 'true')
        } else {
            this.btnPrevious.disabled = false
            this.btnPrevious.removeAttribute('aria-disabled')
        }

        // Disable Next when no visible slide exists forward
        if (!this.runtime.canGoNext()) {
            this.btnNext.disabled = true
            this.btnNext.setAttribute('aria-disabled', 'true')
        } else {
            this.btnNext.disabled = false
            this.btnNext.removeAttribute('aria-disabled')
        }

        // Update visibility toggle button
        this.updateVisibilityButton()
    }

    /**
     * Toggle visibility of the currently active slide.
     */
    private toggleCurrentSlideVisibility(): void {
        if (this.disposed) return

        const activeIndex = this.runtime.activeIndex
        if (this.runtime.isSlideHidden(activeIndex)) {
            this.runtime.showSlide(activeIndex)
        } else {
            this.runtime.hideSlide(activeIndex)
        }
        // updateVisibilityButton is called via the visibility listener
    }

    /**
     * Update the visibility toggle button icon, label, and disabled state.
     */
    private updateVisibilityButton(): void {
        if (this.disposed) return

        const activeIndex = this.runtime.activeIndex
        const isHidden = this.runtime.isSlideHidden(activeIndex)

        if (isHidden) {
            // Hidden slide — show eye icon (action: show)
            this.btnVisibility.setAttribute('aria-label', 'Show slide')
            this.btnVisibility.title = 'Show slide'
            this.btnVisibility.innerHTML = `
                <svg class="pv-toolbar-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            `
            this.btnVisibility.disabled = false
            this.btnVisibility.removeAttribute('aria-disabled')
        } else {
            // Visible slide — show eye-off icon (action: hide)
            this.btnVisibility.setAttribute('aria-label', 'Hide slide')
            this.btnVisibility.title = 'Hide slide'
            this.btnVisibility.innerHTML = `
                <svg class="pv-toolbar-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            `

            // Disable if this is the last visible slide
            const visibleCount = this.runtime.totalSlides - this.runtime.hiddenIndices.length
            if (visibleCount <= 1) {
                this.btnVisibility.disabled = true
                this.btnVisibility.setAttribute('aria-disabled', 'true')
                this.btnVisibility.title = 'Cannot hide last visible slide'
            } else {
                this.btnVisibility.disabled = false
                this.btnVisibility.removeAttribute('aria-disabled')
            }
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

          <button type="button" id="pv-toolbar-visibility" class="pv-toolbar-btn" aria-label="Hide slide" title="Hide slide">
            <svg class="pv-toolbar-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          </button>

          <span class="pv-toolbar-separator" aria-hidden="true"></span>

          <button type="button" id="pv-toolbar-overview" class="pv-toolbar-btn pv-toolbar-btn-disabled" aria-label="Slide overview (coming soon)" title="Slide overview — coming soon" disabled>
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </button>

          <button type="button" id="pv-toolbar-open-audience" class="pv-toolbar-btn pv-toolbar-btn-disabled" aria-label="Open Audience View" title="Open Audience View" disabled>
            <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56zM12 17v4m-4 0h8"/></svg>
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
        this.unsubscribeVisibility()
        if (this.root.parentNode) {
            this.root.parentNode.removeChild(this.root)
        }
    }
}
