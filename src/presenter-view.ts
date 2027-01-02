/**
 * Presenter View — functional integration (0.2.4b).
 *
 * Connects the Presenter View layout to PresentationRuntime and rendered slide content.
 * Displays current/next slide previews, live clock, speaker notes placeholder,
 * and presentation progress.
 */

import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import { renderPublicSlide, type SlideRenderer } from './renderer'
import type { OverflowResultStore } from './overflow'
import { SLIDE_WIDTH, SLIDE_HEIGHT } from './overflow'
import { PresenterToolbar } from './presenter-toolbar'
import { SlideOverview } from './slide-overview'
import { KeyboardShortcutsHelp } from './keyboard-shortcuts-help'
import { StartPresentationDialog } from './start-presentation-dialog'
import type { PlacementSelection } from './start-presentation-dialog'

// ---------------------------------------------------------------------------
// Pure calculation functions (testable without DOM)
// ---------------------------------------------------------------------------

/**
 * Calculate the progress percentage for a given active slide index.
 * Returns 0 for empty presentations.
 */
export function calculateProgress(activeIndex: number, totalSlides: number): number {
    if (totalSlides === 0) return 0
    const currentSlide = activeIndex + 1
    return (currentSlide / totalSlides) * 100
}

/**
 * Format the slide counter text using one-based numbering.
 */
export function formatSlideCounter(activeIndex: number, totalSlides: number): string {
    const currentSlide = activeIndex + 1
    return `${currentSlide} / ${totalSlides}`
}

// ---------------------------------------------------------------------------
// Clock
// ---------------------------------------------------------------------------

function formatTime(date: Date): string {
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
}

function startClock(element: HTMLElement, intervalMs: number = 1000): () => void {
    element.textContent = formatTime(new Date())
    const id = setInterval(() => {
        element.textContent = formatTime(new Date())
    }, intervalMs)
    return () => clearInterval(id)
}

// ---------------------------------------------------------------------------
// PresenterView
// ---------------------------------------------------------------------------

export class PresenterView {
    private readonly root: HTMLElement
    private readonly currentPreview: HTMLElement
    private readonly nextPreview: HTMLElement
    private readonly progressFill: HTMLElement
    private readonly progressText: HTMLElement
    private readonly overflowSummary: HTMLElement
    private readonly toolbar: PresenterToolbar
    private readonly slides: PublicSlide[]
    private readonly renderer: SlideRenderer
    private readonly runtime: PresentationRuntime
    private readonly overflowResultStore: OverflowResultStore | null
    private readonly clearClock: () => void
    private readonly unsubscribeRuntime: () => void
    private readonly unsubscribeVisibility: () => void
    private unsubscribeOverflow: (() => void) | undefined
    private resizeObserver: ResizeObserver | null = null
    private pendingScaleFrame: number | null = null
    private disposed = false
    private lastPreviewSlideIndex = -1
    private lastNextPreviewIndex = -2

    // Slide Overview — lazily created, disposed on close
    private overview: SlideOverview | null = null

    // Keyboard Shortcuts Help — lazily created, disposed on close
    private helpDialog: KeyboardShortcutsHelp | null = null

    // Start Presentation Dialog — lazily created, disposed on close
    private startPresentationDialog: StartPresentationDialog | null = null

    // Audience View — callbacks provided by PresentationModeCoordinator
    private readonly onOpenAudience: (selection?: PlacementSelection) => void
    private readonly onCloseAudience: () => void
    private readonly audienceAllowed: boolean
    private popupToastTimeout: number | null = null
    private audienceViewOpen = false

    constructor(
        container: HTMLElement,
        runtime: PresentationRuntime,
        slides: PublicSlide[],
        renderer: SlideRenderer,
        overflowResultStore: OverflowResultStore | null,
        onOpenAudience: (selection?: PlacementSelection) => void,
        onCloseAudience: () => void,
        audienceAllowed = true
    ) {
        this.runtime = runtime
        this.slides = slides
        this.renderer = renderer
        this.overflowResultStore = overflowResultStore ?? null
        this.onOpenAudience = onOpenAudience
        this.onCloseAudience = onCloseAudience
        this.audienceAllowed = audienceAllowed

        this.root = this.buildLayout()
        container.appendChild(this.root)

        // Cache DOM references
        this.currentPreview = this.root.querySelector<HTMLElement>('.pv-current-preview')!
        this.nextPreview = this.root.querySelector<HTMLElement>('.pv-next-preview')!
        this.progressFill = this.root.querySelector<HTMLElement>('.pv-progress-fill')!
        this.progressText = this.root.querySelector<HTMLElement>('.pv-progress-text')!
        this.overflowSummary = this.root.querySelector<HTMLElement>('.pv-overflow-summary')!

        // Create the toolbar — it appends itself to the right column
        const rightColumn = this.root.querySelector<HTMLElement>('.pv-column-right')!
        this.toolbar = new PresenterToolbar(rightColumn, runtime)

        // Wire up the Help button in the header
        const headerHelpBtn = this.root.querySelector<HTMLButtonElement>('#pv-header-help')!
        if (headerHelpBtn) {
            headerHelpBtn.addEventListener('click', () => {
                this.toggleHelp()
            })
        }

        // Wire up the Overview button in the toolbar
        const toolbarOverviewBtn = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-overview')!
        if (toolbarOverviewBtn) {
            toolbarOverviewBtn.disabled = false
            toolbarOverviewBtn.classList.remove('pv-toolbar-btn-disabled')
            toolbarOverviewBtn.setAttribute('aria-label', 'Slide overview')
            toolbarOverviewBtn.removeAttribute('title')
            toolbarOverviewBtn.title = 'Slide overview'
            toolbarOverviewBtn.addEventListener('click', () => {
                this.toggleOverview()
            })
        }

        // Wire up the Open/Close Audience View button in the toolbar
        const toolbarAudienceBtn = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
        if (toolbarAudienceBtn) {
            toolbarAudienceBtn.disabled = false
            toolbarAudienceBtn.classList.remove('pv-toolbar-btn-disabled')
            toolbarAudienceBtn.addEventListener('click', () => {
                if (this.audienceViewOpen) {
                    // Close the managed Audience View
                    this.onCloseAudience()
                } else {
                    // Open the Start Presentation dialog
                    this.openStartPresentationDialog()
                }
            })
        }


        // Start clock
        const clockEl = this.root.querySelector<HTMLElement>('#presenter-clock')!
        this.clearClock = startClock(clockEl)

        // Subscribe to runtime changes
        this.unsubscribeRuntime = runtime.subscribe(() => {
            this.updateFromRuntime()
        })

        // Subscribe to visibility changes (hide/show slides)
        this.unsubscribeVisibility = runtime.subscribeVisibility(() => {
            this.updateFromVisibility()
        })

        // Subscribe to overflow result updates
        if (this.overflowResultStore) {
            this.unsubscribeOverflow = this.overflowResultStore.subscribe(() => {
                this.updateOverflowWarnings()
                this.updateOverflowSummary()
            })
        }

        // Watch for preview panel size changes and rescale
        this.resizeObserver = new ResizeObserver(() => {
            this.rescalePreviews()
        })
        this.resizeObserver.observe(this.currentPreview)
        this.resizeObserver.observe(this.nextPreview)

        // Initial render
        this.updateFromRuntime()
    }

    // -----------------------------------------------------------------------
    // State updates
    // -----------------------------------------------------------------------

    private updateFromRuntime(): void {
        if (this.disposed) return

        const activeIndex = this.runtime.activeIndex
        const totalSlides = this.runtime.totalSlides

        // Fragment progress changes must not rebuild complete-content previews.
        if (activeIndex !== this.lastPreviewSlideIndex) {
            this.renderSlidePreview(this.currentPreview, activeIndex)
            this.lastPreviewSlideIndex = activeIndex
        }
        const nextIndex = this.runtime.getNextDestination() ?? -1
        if (nextIndex !== this.lastNextPreviewIndex) {
            this.renderNextSlidePreview(this.nextPreview)
            this.lastNextPreviewIndex = nextIndex
        }

        // Update progress
        this.updateProgress(activeIndex, totalSlides)

        // Update overflow warnings
        this.updateOverflowWarnings()
        this.updateOverflowSummary()
    }

    // -----------------------------------------------------------------------
    // Visibility updates
    // -----------------------------------------------------------------------

    private updateFromVisibility(): void {
        if (this.disposed) return

        const activeIndex = this.runtime.activeIndex

        // Update hidden indicator on current preview
        this.updateHiddenIndicator(this.currentPreview, activeIndex)
        // Update next slide preview — it may need to skip hidden slides
        this.renderNextSlidePreview(this.nextPreview)
        this.lastNextPreviewIndex = this.runtime.getNextDestination() ?? -1
        this.updateOverflowWarnings()
    }

    // -----------------------------------------------------------------------
    // Overflow warnings
    // -----------------------------------------------------------------------

    /**
     * Update overflow warning indicators for current and next slide previews.
     * Called on navigation and when overflow results arrive asynchronously.
     */
    private updateOverflowWarnings(): void {
        if (this.disposed || !this.overflowResultStore) return

        const activeIndex = this.runtime.activeIndex
        const nextIdx = this.runtime.getNextDestination() ?? -1

        this.updateOverflowWarningForPreview(this.currentPreview, activeIndex)
        this.updateOverflowWarningForPreview(this.nextPreview, nextIdx)
    }

    /**
     * Update the overflow warning indicator for a single preview panel.
     */
    private updateOverflowWarningForPreview(preview: HTMLElement, slideIndex: number): void {
        // Remove any existing warning
        const existing = preview.querySelector('.pv-overflow-warning')
        if (existing) {
            existing.remove()
        }

        // If no next slide, nothing to show
        if (slideIndex < 0) return

        const result = this.overflowResultStore!.getResult(slideIndex)

        // If the slide hasn't been checked yet, do not show a warning
        if (result === undefined) return

        // If measurement was incomplete, show an incomplete indicator
        if (result.incomplete) {
            const warning = document.createElement('div')
            warning.className = 'pv-overflow-warning pv-overflow-incomplete'
            warning.textContent = '⚠ Could not check'
            warning.setAttribute('role', 'alert')
            warning.setAttribute('aria-label', 'Slide overflow could not be checked')
            preview.appendChild(warning)
            return
        }

        // If no overflow, no warning needed
        if (!result.hasOverflow) return

        // Build warning indicator
        const warning = document.createElement('div')
        warning.className = 'pv-overflow-warning'

        const direction = result.direction ?? 'unknown'
        let text: string
        if (direction === 'both') {
            text = `⚠ Overflow: ~${Math.round(result.horizontalOverflow)}px H, ~${Math.round(result.verticalOverflow)}px V`
        } else if (direction === 'horizontal') {
            text = `⚠ Overflow: ~${Math.round(result.horizontalOverflow)}px H`
        } else {
            text = `⚠ Overflow: ~${Math.round(result.verticalOverflow)}px V`
        }

        warning.textContent = text
        warning.setAttribute('role', 'alert')
        warning.setAttribute('aria-label', `Slide has ${direction} overflow`)
        preview.appendChild(warning)
    }

    /**
     * Update the global overflow summary indicator in the header.
     * Shows a count of all slides with overflow, slides that could not be checked,
     * or a pending status while measurements are in progress.
     */
    private updateOverflowSummary(): void {
        if (this.disposed || !this.overflowResultStore) return

        const totalSlides = this.slides.length
        const checked = this.overflowResultStore.getTotalChecked()
        const overflowCount = this.overflowResultStore.getOverflowCount()
        const incompleteCount = this.overflowResultStore.getIncompleteCount()
        const hasPending = this.overflowResultStore.hasPendingResults(totalSlides)

        // Hide if no slides
        if (totalSlides === 0) {
            this.overflowSummary.style.display = 'none'
            return
        }

        // Show pending status if no slides have been checked yet
        if (checked === 0) {
            this.overflowSummary.textContent = 'Checking slides…'
            this.overflowSummary.style.display = 'block'
            this.overflowSummary.classList.remove('pv-overflow-badge')
            return
        }

        // If all slides checked and no overflow and no incomplete, hide the summary
        if (!hasPending && overflowCount === 0 && incompleteCount === 0) {
            this.overflowSummary.style.display = 'none'
            this.overflowSummary.classList.remove('pv-overflow-badge')
            return
        }

        // Build summary text from available information
        let parts: string[] = []

        if (overflowCount > 0) {
            const word = overflowCount === 1 ? 'slide' : 'slides'
            parts.push(`${overflowCount} ${word} with overflow`)
        }

        if (incompleteCount > 0) {
            const word = incompleteCount === 1 ? 'slide' : 'slides'
            parts.push(`${incompleteCount} ${word} incomplete`)
        }

        // No overflow yet, but still checking — show pending status without a warning
        if (parts.length === 0 && hasPending) {
            this.overflowSummary.textContent = 'Checking slides…'
            this.overflowSummary.style.display = 'block'
            this.overflowSummary.classList.remove('pv-overflow-badge')
            return
        }

        let text = parts.join(', ')

        // Add pending indicator if checking is still in progress
        if (hasPending) {
            text += ' …'
        }

        this.overflowSummary.textContent = text
        this.overflowSummary.style.display = 'block'
        this.overflowSummary.classList.add('pv-overflow-badge')
    }

    private renderSlidePreview(container: HTMLElement, index: number): void {
        if (index < 0 || index >= this.slides.length) {
            container.innerHTML = ''
            return
        }

        const slide = this.slides[index]
        const html = renderPublicSlide(this.renderer, slide)

        // Wrap rendered content in a scalable container.
        // The inner slide is rendered at a fixed logical size (1280x720) matching
        // the aspect ratio used by the audience view, then scaled to fit the preview.
        container.innerHTML = ''
        const wrapper = document.createElement('div')
        wrapper.className = 'pv-slide-wrapper'
        wrapper.innerHTML = `<div class="pv-slide-content">${html}</div>`
        container.appendChild(wrapper)

        // Update hidden indicator for this slide
        this.updateHiddenIndicator(container, index)

        // Scale to fit the preview panel — schedule a coalesced rAF
        // that will scale both previews together.
        this.scheduleScalePreviews()
    }

    /**
     * Update the hidden indicator overlay on a preview container.
     * Shows an overlay when the slide is hidden, removes it when visible.
     */
    private updateHiddenIndicator(container: HTMLElement, index: number): void {
        // Remove existing indicator
        const existing = container.querySelector('.pv-hidden-indicator')
        if (existing) {
            existing.remove()
        }

        if (!this.runtime.isSlideEffectivelyHidden(index)) {
            return
        }

        // Add hidden indicator overlay
        const indicator = document.createElement('div')
        indicator.className = 'pv-hidden-indicator'
        indicator.setAttribute('aria-label', `Slide ${this.runtime.referenceFor(index)} is hidden`)
        indicator.innerHTML = `
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            <span>Hidden</span>
        `
        container.appendChild(indicator)
    }

    private renderNextSlidePreview(container: HTMLElement): void {
        const nextIndex = this.runtime.getNextDestination() ?? -1

        if (nextIndex === -1) {
            // End of presentation placeholder
            container.innerHTML = ''
            const placeholder = document.createElement('div')
            placeholder.className = 'pv-end-placeholder'
            placeholder.textContent = 'End of Presentation'
            container.appendChild(placeholder)
            return
        }

        this.renderSlidePreview(container, nextIndex)
    }


    private updateProgress(activeIndex: number, totalSlides: number): void {
        const progress = calculateProgress(activeIndex, totalSlides)
        const counter = formatSlideCounter(activeIndex, totalSlides)

        this.progressFill.style.width = `${progress}%`
        this.progressText.textContent = counter
        const currentSlide = activeIndex + 1
        this.progressText.setAttribute('aria-label', `Slide ${currentSlide} of ${totalSlides}`)
    }

    /**
     * Schedule a single coalesced layout update that rescales both preview panels together.
     * Repeated calls cancel the pending frame and schedule a new one, ensuring only one
     * rAF callback fires.
     */
    private scheduleScalePreviews(): void {
        // Cancel any pending frame to coalesce repeated calls into one
        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }

        this.pendingScaleFrame = requestAnimationFrame(() => {
            if (this.disposed) return
            this.pendingScaleFrame = null
            this.applyScaleToPreviews()
        })
    }

    /**
     * Apply scaling to both preview panels using offset dimensions (not getBoundingClientRect)
     * so that CSS transforms are not included in the measurement.
     * This makes scaling idempotent: repeated calls with unchanged container dimensions
     * produce the same scale value.
     */
    private applyScaleToPreviews(): void {
        if (this.disposed) return
        this.scalePreviewPanel(this.currentPreview)
        this.scalePreviewPanel(this.nextPreview)
    }

    /**
     * Scale a single preview panel's slide content to fit the panel.
     * Uses the CSS-defined logical slide dimensions (1280x720) rather than
     * offsetWidth/offsetHeight, which can be constrained by the flexbox parent
     * wrapper and produce incorrect scale values.
     */
    private scalePreviewPanel(container: HTMLElement): void {
        const slideEl = container.querySelector<HTMLElement>('.pv-slide-content')
        if (!slideEl) return

        // Use offset dimensions for the container (excludes CSS transforms)
        const containerWidth = container.offsetWidth
        const containerHeight = container.offsetHeight

        if (containerWidth === 0 || containerHeight === 0) return

        // Use the CSS-defined logical slide dimensions instead of measuring
        // the element, whose offsetWidth/offsetHeight can be constrained by
        // the flexbox parent wrapper.
        const scaleX = containerWidth / SLIDE_WIDTH
        const scaleY = containerHeight / SLIDE_HEIGHT
        const scale = Math.min(scaleX, scaleY)

        slideEl.style.transformOrigin = 'center center'
        slideEl.style.transform = `scale(${scale})`
    }

    /**
     * Rescale both preview panels when their size changes (e.g. window resize).
     * Schedules a single coalesced rAF that handles both previews together.
     */
    private rescalePreviews(): void {
        if (this.disposed) return
        const currentWrapper = this.currentPreview.querySelector('.pv-slide-wrapper')
        const nextWrapper = this.nextPreview.querySelector('.pv-slide-wrapper')
        if (currentWrapper || nextWrapper) {
            this.scheduleScalePreviews()
        }
    }

    /**
     * Public method to force a layout recalculation of both preview panels.
     * Used by the PresentationModeCoordinator after returning from fullscreen
     * to ensure slide previews are correctly scaled immediately.
     */
    refreshLayout(): void {
        if (this.disposed) return
        this.rescalePreviews()
    }

    // -----------------------------------------------------------------------
    // Slide Overview
    // -----------------------------------------------------------------------

    /**
     * Toggle the Slide Overview overlay. Opens it if closed, closes it if open.
     */
    toggleOverview(): void {
        if (this.disposed) return
        if (this.overview) {
            this.closeOverview()
        } else {
            this.openOverview()
        }
    }

    /**
     * Open the Slide Overview overlay.
     */
    openOverview(): void {
        if (this.disposed || this.overview) return
        // Close help dialog if open — only one overlay at a time
        if (this.helpDialog) {
            this.closeHelp()
        }

        this.overview = new SlideOverview(
            this.root,
            this.runtime,
            this.slides,
            this.renderer,
            () => {
                // onClose callback
                this.overview = null
            },
            (index: number) => {
                // onNavigate callback — navigate via runtime
                this.runtime.goTo(index)
            },
            this.overflowResultStore
        )
    }

    /**
     * Close the Slide Overview overlay if open.
     */
    closeOverview(): void {
        if (this.overview) {
            this.overview.dispose()
            this.overview = null
        }
    }

    // -----------------------------------------------------------------------
    // Keyboard Shortcuts Help
    // -----------------------------------------------------------------------

    /**
     * Toggle the Keyboard Shortcuts Help dialog. Opens it if closed, closes it if open.
     */
    toggleHelp(): void {
        if (this.disposed) return
        if (this.helpDialog) {
            this.closeHelp()
        } else {
            this.openHelp()
        }
    }

    /**
     * Open the Keyboard Shortcuts Help dialog.
     */
    openHelp(): void {
        if (this.disposed || this.helpDialog) return
        // Close overview if open — only one overlay at a time
        if (this.overview) {
            this.closeOverview()
        }
        this.helpDialog = new KeyboardShortcutsHelp(this.root, () => {
            this.helpDialog = null
        })
    }

    /**
     * Close the Keyboard Shortcuts Help dialog if open.
     */
    closeHelp(): void {
        if (this.helpDialog) {
            this.helpDialog.dispose()
            this.helpDialog = null
        }
    }

    // -----------------------------------------------------------------------
    // Audience View / Start Presentation
    // -----------------------------------------------------------------------

    /**
     * Open the Start Presentation dialog.
     * If the dialog is already open, do nothing.
     * If another overlay (Slide Overview or Help) is open, do nothing —
     * only one modal may be active at a time.
     */
    openStartPresentationDialog(): void {
        if (this.disposed) return
        if (!this.audienceAllowed) {
            this.showFragmentAudienceNotice()
            return
        }

        // If dialog is already open, do nothing
        if (this.startPresentationDialog) return

        // If another overlay is open, do not replace it
        if (this.overview || this.helpDialog) {
            return
        }

        this.startPresentationDialog = new StartPresentationDialog(
            this.root,
            (selection: PlacementSelection) => {
                // onConfirm — dialog is disposed by StartPresentationDialog
                this.startPresentationDialog = null
                // Do not optimistically set audienceViewOpen here.
                // The coordinator will call onAudienceWindowStateChange(true) only
                // if the window actually opened successfully.
                this.onOpenAudience(selection)
            },
            () => {
                // onCancel — dialog is disposed by StartPresentationDialog
                this.startPresentationDialog = null
            }
        )
    }

    /**
     * Called by PresentationModeCoordinator when the audience window's
     * open/closed state changes (e.g., via polling or explicit close).
     */
    onAudienceWindowStateChange(isOpen: boolean): void {
        if (this.disposed) return
        this.audienceViewOpen = isOpen
        this.updateAudienceButton()
    }

    /**
     * Update the Audience View toolbar button to reflect the current state.
     */
    private updateAudienceButton(): void {
        if (this.disposed) return

        const btn = this.root.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
        if (!btn) return

        if (this.audienceViewOpen) {
            // Window is open — show Close icon (monitor-x) and label
            btn.setAttribute('aria-label', 'Close Audience View')
            btn.title = 'Close Audience View'
            btn.innerHTML = `
                <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 12.5l-5-5m0 5l5-5"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4m-4 0h8"/></svg>
            `
        } else {
            // Window is closed — show Open icon (monitor-play) and label
            btn.setAttribute('aria-label', 'Open Audience View')
            btn.title = 'Open Audience View'
            btn.innerHTML = `
                <svg class="pv-toolbar-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56zM12 17v4m-4 0h8"/></svg>
            `
        }
    }

    /**
     * Close the Start Presentation dialog if open.
     */
    closeStartPresentationDialog(): void {
        if (this.startPresentationDialog) {
            this.startPresentationDialog.dispose()
            this.startPresentationDialog = null
        }
    }

    /**
     * Show a transient toast notification when the browser blocks the popup.
     * Called by PresentationModeCoordinator when popup is blocked.
     */
    showPopupBlockToast(): void {
        if (this.disposed) return

        // Remove existing toast if present
        this.hidePopupBlockToast()

        const toast = document.createElement('div')
        toast.className = 'pv-popup-block-toast'
        toast.setAttribute('role', 'alert')
        toast.innerHTML = `
          <span>Audience View was blocked by your browser. Please allow popups for this site.</span>
          <button type="button" class="pv-popup-block-close" aria-label="Dismiss">&times;</button>
        `

        const closeBtn = toast.querySelector<HTMLButtonElement>('.pv-popup-block-close')!
        closeBtn.addEventListener('click', () => {
            this.hidePopupBlockToast()
        })

        this.root.appendChild(toast)

        // Auto-dismiss after 5 seconds
        this.popupToastTimeout = window.setTimeout(() => {
            this.hidePopupBlockToast()
        }, 5000)
    }

    showFragmentAudienceNotice(): void {
        if (this.disposed) return
        this.hidePopupBlockToast()

        const toast = document.createElement('div')
        toast.className = 'pv-popup-block-toast'
        toast.setAttribute('role', 'status')
        const message = document.createElement('span')
        message.textContent = 'Audience View is unavailable during fragment playback. Use local Presentation Mode (F).'
        const closeButton = document.createElement('button')
        closeButton.type = 'button'
        closeButton.className = 'pv-popup-block-close'
        closeButton.setAttribute('aria-label', 'Dismiss')
        closeButton.textContent = '×'
        closeButton.addEventListener('click', () => this.hidePopupBlockToast())
        toast.append(message, closeButton)
        this.root.appendChild(toast)

        this.popupToastTimeout = window.setTimeout(() => this.hidePopupBlockToast(), 5000)
    }

    private hidePopupBlockToast(): void {
        if (this.popupToastTimeout !== null) {
            clearTimeout(this.popupToastTimeout)
            this.popupToastTimeout = null
        }
        const existing = this.root.querySelector('.pv-popup-block-toast')
        if (existing) {
            existing.remove()
        }
    }

    // -----------------------------------------------------------------------
    // Layout construction
    // -----------------------------------------------------------------------

    private buildLayout(): HTMLElement {
        const wrapper = document.createElement('div')
        wrapper.id = 'presenter-view'

        wrapper.innerHTML = `
          <header class="pv-header">
            <div class="pv-header-left">
              <div class="pv-brand">Glimt</div>
              <div class="pv-overflow-summary" style="display:none"></div>
            </div>
            <div class="pv-controls">
              <button type="button" id="pv-header-help" class="pv-control pv-control-help" aria-label="Keyboard shortcuts help" title="Keyboard shortcuts help">?</button>
            </div>
          </header>

          <div class="pv-columns">
            <!-- Left column (2/3 width): Current Slide + Speaker Notes -->
            <div class="pv-column-left">
              <div class="pv-preview">
                <div class="pv-preview-label">Current Slide</div>
                <div class="pv-preview-content pv-current-preview"></div>
              </div>
              <div class="pv-notes-panel">
                <div class="pv-notes-label">Speaker Notes</div>
                <div class="pv-notes-content">
                  <p>These are placeholder speaker notes for the current slide.</p>
                  <p>Use this space to add reminders, key points, or talking notes that only the presenter can see.</p>
                  <p>The notes panel supports vertical scrolling for longer content and prioritizes readability at a distance.</p>
                  <p>Speaker note extraction from Markdown is not yet implemented — this is a layout prototype.</p>
                  <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.</p>
                  <p>Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident.</p>
                  <p>Sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.</p>
                  <p>Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.</p>
                </div>
              </div>
            </div>

            <!-- Right column (1/3 width): Next Slide + Clock + Toolbar -->
            <div class="pv-column-right">
              <div class="pv-preview">
                <div class="pv-preview-label">Next Slide</div>
                <div class="pv-preview-content pv-next-preview"></div>
              </div>
              <div class="pv-clock-panel">
                <div class="pv-clock-label">Time Management</div>
                <div id="presenter-clock" class="pv-clock" aria-live="polite">--:--</div>
              </div>
            </div>
          </div>

          <footer class="pv-progress">
            <div class="pv-progress-bar">
              <div class="pv-progress-fill" style="width: 0"></div>
            </div>
            <div class="pv-progress-text" aria-label="Slide 0 of 0">0 / 0</div>
          </footer>
        `

        return wrapper
    }

    // -----------------------------------------------------------------------
    // Cleanup
    // -----------------------------------------------------------------------

    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        // Close overview if open
        if (this.overview) {
            this.overview.dispose()
            this.overview = null
        }

        // Close help dialog if open
        if (this.helpDialog) {
            this.helpDialog.dispose()
            this.helpDialog = null
        }

        // Close Start Presentation dialog if open
        if (this.startPresentationDialog) {
            this.startPresentationDialog.dispose()
            this.startPresentationDialog = null
        }

        this.clearClock()
        this.unsubscribeRuntime()
        this.unsubscribeVisibility()
        if (this.unsubscribeOverflow) {
            this.unsubscribeOverflow()
        }
        this.toolbar.dispose()
        if (this.resizeObserver) {
            this.resizeObserver.disconnect()
            this.resizeObserver = null
        }
        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }
        this.hidePopupBlockToast()
        if (this.root.parentNode) {
            this.root.parentNode.removeChild(this.root)
        }
    }
}
