/**
 * Slide Overview (0.3B.1).
 *
 * Displays all slides as 16:9 thumbnails in a scrollable grid overlay within
 * Presenter View. Allows the presenter to visually browse and navigate to any slide.
 *
 * Responsibilities:
 * - Render all slides as recognizable 16:9 thumbnails.
 * - Show each slide's original number.
 * - Clearly distinguish the currently active slide.
 * - Support keyboard navigation (arrows, Enter, Escape, Page Up/Down, O to close).
 * - Support click navigation.
 * - Manage focus when opening and closing (remember and restore).
 * - Keep selection state local — do not change the active slide until confirmed.
 * - Notify owner via onClose() on all close paths.
 *
 * Does NOT:
 * - Create a separate Markdown renderer.
 * - Create a second source of truth for the active slide.
 * - Depend on Markdown parsing.
 */

import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import { renderPublicSlide, type SlideRenderer } from './renderer'
import type { OverflowResultStore } from './overflow'
import { SLIDE_WIDTH, SLIDE_HEIGHT } from './overflow'
import { SHORTCUT_REGISTRY, matchesShortcut } from './keyboard-shortcuts'

// ---------------------------------------------------------------------------
// SlideOverview
// ---------------------------------------------------------------------------

export class SlideOverview {
    private readonly root: HTMLElement
    private readonly grid: HTMLElement
    private readonly runtime: PresentationRuntime
    private readonly slides: PublicSlide[]
    private readonly renderer: SlideRenderer
    private readonly onClose: () => void
    private readonly onNavigate: (index: number) => void
    private readonly overflowResultStore: OverflowResultStore | null

    // Selection state — local to the overview, independent of runtime
    private selectedIndex: number
    private disposed = false
    private pendingScaleFrame: number | null = null

    // Cached thumbnail elements for selection updates
    private thumbnailEls: HTMLElement[] = []

    // Keyboard handler reference for cleanup
    private keydownHandler: ((e: KeyboardEvent) => void) | null = null

    // Runtime subscription for active-slide highlight updates
    private unsubscribeRuntime: (() => void) | null = null

    // Runtime subscription for visibility changes
    private unsubscribeVisibility: (() => void) | null = null

    // Overflow subscription for overflow badge updates
    private unsubscribeOverflow: (() => void) | null = null

    // Previously focused element — restored when closing
    private previouslyFocused: HTMLElement | null = null

    // ResizeObserver for responsive thumbnail re-scaling
    private resizeObserver: ResizeObserver | null = null

    // Focus trapping for modal dialog behavior
    private focusableEls: HTMLElement[] = []

    constructor(
        container: HTMLElement,
        runtime: PresentationRuntime,
        slides: PublicSlide[],
        renderer: SlideRenderer,
        onClose: () => void,
        onNavigate: (index: number) => void,
        overflowResultStore?: OverflowResultStore | null
    ) {
        this.runtime = runtime
        this.slides = slides
        this.renderer = renderer
        this.onClose = onClose
        this.onNavigate = onNavigate
        this.overflowResultStore = overflowResultStore ?? null
        this.selectedIndex = runtime.activeIndex

        // Remember currently focused element for restoration on close
        this.previouslyFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null

        this.root = this.buildOverlay()
        this.grid = this.root.querySelector<HTMLElement>('.so-grid')!
        container.appendChild(this.root)

        // Build thumbnails
        this.buildThumbnails()

        // Set initial selection to the active slide
        this.updateSelection()

        // Highlight active slide
        this.updateActiveHighlight()

        // Subscribe to runtime changes for live active-slide highlight
        this.unsubscribeRuntime = runtime.subscribe(() => {
            this.updateActiveHighlight()
        })

        // Subscribe to visibility changes for hidden-slide indicators
        this.unsubscribeVisibility = runtime.subscribeVisibility(() => {
            this.updateHiddenIndicators()
        })

        // Initial hidden indicators
        this.updateHiddenIndicators()

        // Initial overflow indicators
        if (this.overflowResultStore) {
            this.updateOverflowIndicators()
            this.unsubscribeOverflow = this.overflowResultStore.subscribe(() => {
                this.updateOverflowIndicators()
            })
        }

        // Scale thumbnails to fit their containers
        this.scheduleScaleThumbnails()

        // Scroll active slide into view
        this.scrollToSelected()

        // Attach keyboard handler
        this.attachKeyboardHandler()

        // Set up ResizeObserver for responsive re-scaling
        this.setupResizeObserver()

        // Collect focusable elements for focus trapping
        this.collectFocusableElements()

        // Manage focus — move focus to the selected thumbnail button on open
        const initialThumb = this.thumbnailEls[this.selectedIndex]
        if (initialThumb) {
            const btn = this.getThumbnailButton(initialThumb)
            if ((btn as HTMLButtonElement).disabled) {
                initialThumb.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')?.focus()
            } else if (typeof btn.focus === 'function') {
                btn.focus()
            }
        }
    }

    // -----------------------------------------------------------------------
    // Public API
    // -----------------------------------------------------------------------

    /**
     * Update the active slide highlight when the runtime changes externally.
     * Does NOT change the keyboard selection — keeps selection and active slide
     * conceptually distinct as required.
     */
    updateActiveHighlight(): void {
        if (this.disposed) return
        const activeIndex = this.runtime.activeIndex

        for (let i = 0; i < this.thumbnailEls.length; i++) {
            const el = this.thumbnailEls[i]
            if (i === activeIndex) {
                el.classList.add('so-thumbnail-active')
            } else {
                el.classList.remove('so-thumbnail-active')
            }
        }
    }

    /**
     * Update hidden-slide indicators on thumbnails.
     */
    updateHiddenIndicators(): void {
        if (this.disposed) return

        for (let i = 0; i < this.thumbnailEls.length; i++) {
            const el = this.thumbnailEls[i]
            const explicitlyHidden = this.runtime.isSlideHidden(i)
            const effectivelyHidden = this.runtime.isSlideEffectivelyHidden(i)
            const inheritedHidden = this.runtime.isSlideHiddenByAncestor(i)
            const reference = this.runtime.referenceFor(i) ?? String(i + 1)
            el.classList.toggle('so-thumbnail-hidden', effectivelyHidden)
            el.classList.toggle('so-thumbnail-explicit-hidden', explicitlyHidden)
            el.classList.toggle('so-thumbnail-inherited-hidden', inheritedHidden)
            el.dataset.explicitHidden = String(explicitlyHidden)
            el.dataset.inheritedHidden = String(inheritedHidden)
            const state = el.querySelector<HTMLElement>('.so-thumbnail-visibility-state')
            if (state) {
                state.textContent = explicitlyHidden && inheritedHidden
                    ? 'Hidden + inherited'
                    : explicitlyHidden
                        ? 'Hidden'
                        : inheritedHidden
                            ? 'Hidden by parent'
                            : ''
                state.title = state.textContent
                state.style.display = state.textContent ? '' : 'none'
            }

            // Disable navigation to effectively hidden slides
            const btn = this.getThumbnailButton(el) as HTMLButtonElement
            if (effectivelyHidden) {
                btn.disabled = true
                btn.setAttribute('aria-disabled', 'true')
            } else {
                btn.disabled = false
                btn.removeAttribute('aria-disabled')
            }

            // Visibility toggles edit the slide's explicit flag, independently of ancestors.
            const visBtn = el.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')
            if (visBtn) {
                if (explicitlyHidden) {
                    visBtn.setAttribute('aria-label', `Show slide ${i + 1} (${reference})`)
                    visBtn.title = `Show slide ${i + 1} (${reference})`
                    visBtn.innerHTML = `
                        <svg class="so-visibility-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    `
                } else {
                    visBtn.setAttribute('aria-label', `Hide slide ${i + 1} (${reference})`)
                    visBtn.title = inheritedHidden
                        ? `Hide slide ${i + 1} (${reference}) explicitly; hidden by ancestor`
                        : `Hide slide ${i + 1} (${reference})`
                    visBtn.innerHTML = `
                        <svg class="so-visibility-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    `
                }
                visBtn.disabled = false
                visBtn.removeAttribute('aria-disabled')
            }
        }

        // Refresh the focusable elements cache so Tab/Shift+Tab navigation
        // reflects the current enabled/disabled state of controls.
        this.collectFocusableElements()
    }

    // -----------------------------------------------------------------------
    // Thumbnail rendering
    // -----------------------------------------------------------------------

    private buildThumbnails(): void {
        for (let i = 0; i < this.slides.length; i++) {
            const slide = this.slides[i]
            const thumbnail = this.createThumbnail(slide, i)
            this.grid.appendChild(thumbnail)
            this.thumbnailEls.push(thumbnail)
        }
    }

    private createThumbnail(slide: PublicSlide, index: number): HTMLElement {
        // List item wrapper — provides semantic list structure and 16:9 aspect ratio
        const listItem = document.createElement('li')
        listItem.className = 'so-thumbnail'
        listItem.dataset.slideIndex = String(index)
        listItem.dataset.slideReference = slide.reference
        listItem.dataset.slideDepth = String(slide.depth)

        // Button inside the list item — provides native keyboard activation
        // and accessible semantics for click/Enter/Space navigation
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'so-thumbnail-btn'
        button.setAttribute('aria-label', `Go to slide ${index + 1} (${slide.reference})`)

        // Rendered slide content — scaled to fit the thumbnail
        const content = document.createElement('div')
        content.className = 'so-thumbnail-content'
        const html = renderPublicSlide(this.renderer, slide)
        content.innerHTML = html
        button.appendChild(content)

        // Click handler — navigate to this slide
        button.addEventListener('click', (e) => {
            e.preventDefault()
            this.navigateAndClose(index)
        })

        listItem.appendChild(button)

        // Footer area below the thumbnail preview — flex layout with slide number
        // on the left, overflow badge in the middle, and visibility toggle button on the right.
        const footer = document.createElement('div')
        footer.className = 'so-thumbnail-footer'

        // Slide number badge — left side of footer
        const badge = document.createElement('span')
        badge.className = 'so-thumbnail-badge'
        badge.textContent = slide.reference
        footer.appendChild(badge)

        const visibilityState = document.createElement('span')
        visibilityState.className = 'so-thumbnail-visibility-state'
        visibilityState.style.display = 'none'
        footer.appendChild(visibilityState)

        // Overflow indicator — middle of footer, hidden by default
        const overflowBadge = document.createElement('span')
        overflowBadge.className = 'so-thumbnail-overflow-badge'
        overflowBadge.style.display = 'none'
        overflowBadge.setAttribute('aria-label', 'Slide has content overflow')
        overflowBadge.textContent = 'Overflow'
        footer.appendChild(overflowBadge)

        // Visibility toggle button — eye/eye-off icon, right side of footer
        const visibilityBtn = document.createElement('button')
        visibilityBtn.type = 'button'
        visibilityBtn.className = 'so-thumbnail-visibility-btn'
        visibilityBtn.setAttribute('aria-label', `Hide slide ${index + 1} (${slide.reference})`)
        visibilityBtn.title = `Hide slide ${index + 1} (${slide.reference})`
        visibilityBtn.innerHTML = `
            <svg class="so-visibility-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
        `
        visibilityBtn.addEventListener('click', (e) => {
            e.stopPropagation()
            this.toggleVisibility(index)
        })
        footer.appendChild(visibilityBtn)

        listItem.appendChild(footer)

        return listItem
    }

    /**
     * Update overflow indicators on thumbnails.
     */
    updateOverflowIndicators(): void {
        if (this.disposed || !this.overflowResultStore) return

        for (let i = 0; i < this.thumbnailEls.length; i++) {
            const el = this.thumbnailEls[i]
            const overflowBadge = el.querySelector<HTMLElement>('.so-thumbnail-overflow-badge')
            if (!overflowBadge) continue

            const result = this.overflowResultStore.getResult(i)

            // Show badge only if the slide has been checked and has overflow
            if (result && result.hasOverflow && !result.incomplete) {
                overflowBadge.style.display = ''
                const direction = result.direction ?? 'unknown'
                overflowBadge.setAttribute('aria-label', `Slide has ${direction} overflow`)
                overflowBadge.title = `${direction} overflow`
            } else {
                overflowBadge.style.display = 'none'
            }
        }
    }

    // -----------------------------------------------------------------------
    // Selection
    // -----------------------------------------------------------------------

    private updateSelection(): void {
        for (let i = 0; i < this.thumbnailEls.length; i++) {
            const el = this.thumbnailEls[i]
            if (i === this.selectedIndex) {
                el.classList.add('so-thumbnail-selected')
            } else {
                el.classList.remove('so-thumbnail-selected')
            }
        }
    }

    private selectThumbnail(index: number): void {
        if (index < 0 || index >= this.slides.length) return
        this.selectedIndex = index
        this.updateSelection()
        this.scrollToSelected()
        // Focus the button inside the selected thumbnail
        const thumb = this.thumbnailEls[index]
        if (thumb) {
            const btn = this.getThumbnailButton(thumb)
            if ((btn as HTMLButtonElement).disabled) {
                thumb.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')?.focus()
            } else if (typeof btn.focus === 'function') {
                btn.focus()
            }
        }
    }

    private scrollToSelected(): void {
        const selected = this.thumbnailEls[this.selectedIndex]
        if (selected && typeof selected.scrollIntoView === 'function') {
            selected.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
        }
    }

    /**
     * Get the button element inside a thumbnail list item.
     */
    private getThumbnailButton(thumb: HTMLElement): HTMLElement {
        return thumb.querySelector<HTMLElement>('.so-thumbnail-btn')!
    }

    /**
     * Toggle visibility of a slide without navigating or closing the overlay.
     */
    private toggleVisibility(index: number): void {
        if (this.disposed) return

        if (this.runtime.isSlideHidden(index)) {
            this.runtime.showSlide(index)
        } else {
            this.runtime.hideSlide(index)
        }
        // Update indicators (runtime visibility listener will also trigger this)
        this.updateHiddenIndicators()
    }

    // -----------------------------------------------------------------------
    // Navigation
    // -----------------------------------------------------------------------

    /**
     * Navigate to the given slide and close the overlay.
     * Calls onClose() after dispose() so PresenterView clears its reference.
     * Does not navigate to hidden slides.
     */
    private navigateAndClose(index: number): void {
        if (this.disposed) return
        // Do not navigate to hidden slides
        if (this.runtime.isSlideEffectivelyHidden(index)) {
            return
        }
        this.onNavigate(index)
        this.dispose()
        // Notify owner after dispose so PresenterView clears its reference
        this.onClose()
    }

    /**
     * Close the overlay without changing the active slide.
     * Calls onClose() after dispose() so PresenterView clears its reference.
     */
    private closeWithoutNavigation(): void {
        if (this.disposed) return
        this.dispose()
        // Notify owner after dispose so PresenterView clears its reference
        this.onClose()
    }

    // -----------------------------------------------------------------------
    // Keyboard handling
    // -----------------------------------------------------------------------

    private attachKeyboardHandler(): void {
        // Pre-filter overview shortcuts from the registry
        const overviewShortcuts = SHORTCUT_REGISTRY.filter(s => s.context === 'overview')

        this.keydownHandler = (event: KeyboardEvent) => {
            if (this.disposed) return

            // Ignore when typing in an editable input or text field
            const target = event.target
            if (target instanceof HTMLElement) {
                const tagName = target.tagName.toLowerCase()
                if (tagName === 'input' || tagName === 'textarea' || target.isContentEditable) {
                    return
                }
            }

            // Tab / Shift+Tab — trap focus within the overlay
            if (event.key === 'Tab') {
                event.preventDefault()
                this.handleTabFocus(event.shiftKey)
                return
            }

            const total = this.slides.length
            const cols = this.getGridColumns()

            // Match against overview shortcuts from the registry
            for (const shortcut of overviewShortcuts) {
                if (matchesShortcut(event, shortcut)) {
                    // For Enter/Space, check if focus is on a button — let native activation handle it
                    if (shortcut.actionId === 'overview-activate') {
                        const focused = document.activeElement
                        if (focused instanceof HTMLElement) {
                            if (focused.classList.contains('so-thumbnail-visibility-btn')
                                || focused.classList.contains('so-close-btn')
                                || focused.classList.contains('so-thumbnail-btn')
                                || focused.classList.contains('so-show-all-btn')) {
                                // Native button activation — do nothing
                                return
                            }
                        }
                        // Focus is on the grid or elsewhere — navigate to selected slide
                        event.preventDefault()
                        this.navigateAndClose(this.selectedIndex)
                        return
                    }

                    event.preventDefault()
                    this.handleOverviewAction(shortcut.actionId, total, cols)
                    return
                }
            }
        }
        document.addEventListener('keydown', this.keydownHandler)
    }

    /**
     * Handle an overview action identified by its action ID from the registry.
     */
    private handleOverviewAction(actionId: string, total: number, cols: number): void {
        switch (actionId) {
            case 'overview-right':
                this.selectThumbnail(Math.min(this.selectedIndex + 1, total - 1))
                break
            case 'overview-left':
                this.selectThumbnail(Math.max(this.selectedIndex - 1, 0))
                break
            case 'overview-down':
                this.selectThumbnail(Math.min(this.selectedIndex + cols, total - 1))
                break
            case 'overview-up':
                this.selectThumbnail(Math.max(this.selectedIndex - cols, 0))
                break
            case 'overview-page-down':
                this.selectThumbnail(Math.min(this.selectedIndex + cols * 3, total - 1))
                break
            case 'overview-page-up':
                this.selectThumbnail(Math.max(this.selectedIndex - cols * 3, 0))
                break
            case 'overview-home':
                this.selectThumbnail(0)
                break
            case 'overview-end':
                this.selectThumbnail(total - 1)
                break
            case 'overview-close':
            case 'overview-close-o':
                this.closeWithoutNavigation()
                break
        }
    }

    private detachKeyboardHandler(): void {
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler)
            this.keydownHandler = null
        }
    }

    /**
     * Calculate the number of columns in the grid based on current grid layout.
     * Used for arrow key navigation to move in a grid pattern.
     */
    private getGridColumns(): number {
        // Read the computed grid-template-columns to determine column count
        const style = window.getComputedStyle(this.grid)
        const templateColumns = style.gridTemplateColumns
        if (!templateColumns) return 3

        // Count the repeat values or explicit columns
        const parts = templateColumns.split(' ').filter(p => p.trim().length > 0)
        return parts.length
    }

    // -----------------------------------------------------------------------
    // Focus trapping — modal dialog behavior
    // -----------------------------------------------------------------------

    /**
     * Collect all focusable elements within the overlay for Tab trapping.
     * Includes close button, thumbnail navigation buttons, and visibility toggle buttons.
     * Disabled controls are excluded.
     */
    private collectFocusableElements(): void {
        this.focusableEls = []
        const closeBtn = this.root.querySelector<HTMLElement>('.so-close-btn')
        if (closeBtn) {
            this.focusableEls.push(closeBtn)
        }
        const showAllBtn = this.root.querySelector<HTMLElement>('.so-show-all-btn')
        if (showAllBtn) {
            this.focusableEls.push(showAllBtn)
        }
        for (const thumb of this.thumbnailEls) {
            const btn = this.getThumbnailButton(thumb) as HTMLButtonElement
            if (typeof btn.focus === 'function' && !btn.disabled) {
                this.focusableEls.push(btn)
            }
            // Include visibility toggle buttons in focus trap
            const visBtn = thumb.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')
            if (visBtn && !visBtn.disabled) {
                this.focusableEls.push(visBtn)
            }
        }
    }

    /**
     * Handle Tab/Shift+Tab to trap focus within the overlay.
     */
    private handleTabFocus(shiftKey: boolean): void {
        if (this.focusableEls.length === 0) return

        const current = document.activeElement
        let currentIndex = this.focusableEls.indexOf(current as HTMLElement)
        if (currentIndex === -1) {
            currentIndex = 0
        }

        let nextIndex: number
        if (shiftKey) {
            // Shift+Tab: move backwards
            nextIndex = (currentIndex - 1 + this.focusableEls.length) % this.focusableEls.length
        } else {
            // Tab: move forwards
            nextIndex = (currentIndex + 1) % this.focusableEls.length
        }

        this.focusableEls[nextIndex].focus()
    }

    // -----------------------------------------------------------------------
    // Layout construction
    // -----------------------------------------------------------------------

    private buildOverlay(): HTMLElement {
        const overlay = document.createElement('div')
        overlay.id = 'slide-overview'
        overlay.className = 'so-overlay'
        overlay.setAttribute('role', 'dialog')
        overlay.setAttribute('aria-label', 'Slide overview')

        overlay.innerHTML = `
          <div class="so-header">
            <h2 class="so-title">Slide Overview</h2>
            <button type="button" class="so-show-all-btn" aria-label="Show all slides" title="Show all slides">Show All</button>
            <button type="button" class="so-close-btn" aria-label="Close overview" title="Close overview">
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <ul class="so-grid" tabindex="0"></ul>
        `

        // Close button handler
        const closeBtn = overlay.querySelector<HTMLElement>('.so-close-btn')!
        closeBtn.addEventListener('click', () => {
            this.closeWithoutNavigation()
        })

        const showAllBtn = overlay.querySelector<HTMLButtonElement>('.so-show-all-btn')!
        showAllBtn.addEventListener('click', () => {
            this.runtime.showAllSlides()
        })

        return overlay
    }

    // -----------------------------------------------------------------------
    // Thumbnail scaling — responsive, based on available dimensions
    // -----------------------------------------------------------------------

    /**
     * Schedule a single coalesced layout update that scales all thumbnails.
     */
    private scheduleScaleThumbnails(): void {
        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }

        this.pendingScaleFrame = requestAnimationFrame(() => {
            if (this.disposed) return
            this.pendingScaleFrame = null
            this.applyScaleToThumbnails()
        })
    }

    /**
     * Set up a ResizeObserver to re-scale thumbnails when the grid container
     * dimensions change (e.g., window resize).
     * Gracefully skips if ResizeObserver is unavailable (e.g., jsdom).
     */
    private setupResizeObserver(): void {
        if (typeof ResizeObserver === 'undefined') return
        this.resizeObserver = new ResizeObserver(() => {
            if (!this.disposed) {
                this.scheduleScaleThumbnails()
            }
        })
        this.resizeObserver.observe(this.grid)
    }

    /**
     * Scale each thumbnail's slide content to fit its container.
     * Uses the same approach as PresenterView: compares container offset dimensions
     * against the logical slide dimensions (1280x720) and applies a uniform scale.
     */
    private applyScaleToThumbnails(): void {
        if (this.disposed) return

        for (const thumbnail of this.thumbnailEls) {
            const content = thumbnail.querySelector<HTMLElement>('.so-thumbnail-content')
            if (!content) continue

            // Measure the button (the 16:9 preview area), not the <li> which also
            // contains the badge below. The button's aspect-ratio: 16/9 ensures
            // the measured dimensions match the content's aspect ratio.
            const button = this.getThumbnailButton(thumbnail)
            const containerWidth = button.offsetWidth
            const containerHeight = button.offsetHeight

            if (containerWidth === 0 || containerHeight === 0) continue

            const scaleX = containerWidth / SLIDE_WIDTH
            const scaleY = containerHeight / SLIDE_HEIGHT
            const scale = Math.min(scaleX, scaleY)

            content.style.transformOrigin = 'top left'
            content.style.transform = `scale(${scale})`
        }
    }

    // -----------------------------------------------------------------------
    // Cleanup
    // -----------------------------------------------------------------------

    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        this.detachKeyboardHandler()

        if (this.unsubscribeRuntime) {
            this.unsubscribeRuntime()
            this.unsubscribeRuntime = null
        }

        if (this.unsubscribeVisibility) {
            this.unsubscribeVisibility()
            this.unsubscribeVisibility = null
        }

        if (this.unsubscribeOverflow) {
            this.unsubscribeOverflow()
            this.unsubscribeOverflow = null
        }

        if (this.resizeObserver) {
            this.resizeObserver.disconnect()
            this.resizeObserver = null
        }

        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }

        // Restore focus to the previously focused element
        if (this.previouslyFocused && typeof this.previouslyFocused.focus === 'function') {
            this.previouslyFocused.focus()
            this.previouslyFocused = null
        }

        if (this.root.parentNode) {
            this.root.parentNode.removeChild(this.root)
        }
    }
}
