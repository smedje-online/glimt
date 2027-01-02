/**
 * Presentation Mode coordinator (0.2.4d).
 *
 * Manages switching between Presenter View and full-screen Presentation Mode
 * within a single Presenter window. Reuses the existing AudienceView for
 * Presentation Mode display.
 *
 * Responsibilities:
 * - Toggle between presenter and presentation display modes.
 * - Manage keyboard shortcuts (F to toggle, Escape to return).
 * - Request and exit fullscreen in Presentation Mode.
 * - Ensure only one local view is mounted at a time.
 * - Keep the authoritative runtime and PresenterSync alive during switches.
 * - Handle fullscreenchange events (e.g., user exits fullscreen via browser).
 *
 * Does NOT:
 * - Create a second runtime.
 * - Create additional BroadcastChannel connections.
 * - Move view-switching responsibility into PresentationRuntime.
 */

import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import { renderPublicSlide, type SlideRenderer } from './renderer'
import { PresenterView } from './presenter-view'
import { AudienceView } from './audience-view'
import { AudienceWindowOpener } from './audience-window-opener'
import type { PlacementSelection } from './start-presentation-dialog'
import type { FragmentPlan } from './fragment-resolution'
import { ConsoleOverflowReporter, MultiReporter, OverflowChecker, OverflowResultStore } from './overflow'
import { SHORTCUT_REGISTRY, matchesShortcut } from './keyboard-shortcuts'

// ---------------------------------------------------------------------------
// Display mode type
// ---------------------------------------------------------------------------

export type DisplayMode = 'presenter' | 'presentation'

// ---------------------------------------------------------------------------
// PresentationModeCoordinator
// ---------------------------------------------------------------------------

export class PresentationModeCoordinator {
    private readonly container: HTMLElement
    private readonly runtime: PresentationRuntime
    private readonly slides: PublicSlide[]
    private readonly renderer: SlideRenderer
    private readonly slidesHtml: string
    private readonly fragmentSlidesHtml: string
    private readonly fragmentPlans: readonly FragmentPlan[]
    private readonly hasActiveFragmentPlayback: boolean

    private currentMode: DisplayMode = 'presenter'
    private presenterView: PresenterView | null = null
    private audienceView: AudienceView | null = null
    private keydownHandler: ((e: KeyboardEvent) => void) | null = null
    private fullscreenChangeHandler: (() => void) | null = null
    private overflowChecker: OverflowChecker | null = null
    private overflowResultStore: OverflowResultStore | null = null
    private audienceOpener: AudienceWindowOpener
    private disposed = false
    // Monotonically increasing sequence number for fullscreen operations.
    // Each mode transition increments it; stale async fullscreen callbacks
    // compare their captured sequence number and become no-ops if it changed.
    private fullscreenSeq = 0

    constructor(
        container: HTMLElement,
        runtime: PresentationRuntime,
        slides: PublicSlide[],
        renderer: SlideRenderer,
        slidesHtml: string,
        fragmentPlans: readonly FragmentPlan[] = [],
        fragmentSlidesHtml = slidesHtml
    ) {
        this.container = container
        this.runtime = runtime
        this.slides = slides
        this.renderer = renderer
        this.slidesHtml = slidesHtml
        this.fragmentSlidesHtml = fragmentSlidesHtml
        this.fragmentPlans = fragmentPlans
        this.hasActiveFragmentPlayback = fragmentPlans.some(plan => plan.groups.length > 0)

        // Initialize overflow result store and wire it with the console reporter
        this.overflowResultStore = new OverflowResultStore()
        const consoleReporter = new ConsoleOverflowReporter()
        const multiReporter = new MultiReporter(consoleReporter, this.overflowResultStore)
        this.overflowChecker = new OverflowChecker(multiReporter)

        // Create Audience Window Opener — owned by the coordinator so it
        // survives PresenterView dispose/recreate during mode transitions.
        this.audienceOpener = new AudienceWindowOpener({
            onPopupBlocked: () => {
                // If PresenterView exists, let it show the toast
                this.presenterView?.showPopupBlockToast()
            },
            onStateChange: (isOpen) => {
                // Notify the presenter view that the audience window state changed
                this.presenterView?.onAudienceWindowStateChange(isOpen)
            }
        })

        // Start in Presenter Mode
        this.mountPresenterView()
        this.attachKeyboardListener()
        this.attachFullscreenChangeListener()

        // Check all slides for overflow after initial render
        this.checkAllSlidesOverflow()
    }

    /**
     * Get the current display mode.
     */
    get mode(): DisplayMode {
        return this.currentMode
    }

    /**
     * Check if the managed Audience View window is currently open.
     */
    isAudienceViewOpen(): boolean {
        return this.audienceOpener.isOpen()
    }

    /**
     * Close the managed Audience View window.
     * No-op if no managed window is open.
     */
    closeAudienceView(): void {
        this.audienceOpener.closeManagedWindow()
    }

    /**
     * Toggle the managed Audience View window.
     * If open, closes it. If closed, opens the Start Presentation dialog.
     * This matches the toolbar button behavior exactly.
     */
    toggleAudienceView(): void {
        if (this.hasActiveFragmentPlayback) {
            this.presenterView?.showFragmentAudienceNotice()
            return
        }
        if (this.audienceOpener.isOpen()) {
            this.closeAudienceView()
        } else {
            this.presenterView?.openStartPresentationDialog()
        }
    }

    /**
     * Toggle between Presenter Mode and Presentation Mode.
     */
    toggle(): void {
        if (this.currentMode === 'presenter') {
            this.enterPresentationMode()
        } else {
            this.enterPresenterMode()
        }
    }

    /**
     * Return to Presenter Mode from Presentation Mode.
     * No-op if already in Presenter Mode.
     */
    returnToPresenter(): void {
        if (this.currentMode === 'presentation') {
            this.enterPresenterMode()
        }
    }

    /**
     * Check all slides for overflow.
     */
    private async checkAllSlidesOverflow(): Promise<void> {
        if (this.disposed || !this.overflowChecker) return

        const slidesToCheck = this.slides.map(slide => ({
            html: renderPublicSlide(this.renderer, slide),
            index: slide.index
        }))
        await this.overflowChecker.checkSlides(slidesToCheck)
    }

    /**
     * Clean up all resources.
     */
    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        this.overflowChecker?.dispose()
        this.overflowChecker = null
        this.overflowResultStore?.dispose()
        this.overflowResultStore = null
        this.audienceOpener.stopPolling()
        this.audienceOpener.dispose()

        this.detachKeyboardListener()
        this.detachFullscreenChangeListener()

        // Exit fullscreen only if Glimt owns it — don't interfere with
        // unrelated fullscreen elements (e.g., a video the user is watching).
        // Check before unmounting, since unmounting removes the element from
        // the container and the containment check would fail.
        const fsElement = document.fullscreenElement
        const glimtOwnsFullscreen = fsElement !== null &&
            this.container.contains(fsElement)

        this.unmountCurrentView()

        if (glimtOwnsFullscreen) {
            document.exitFullscreen().catch(() => {
                // Ignore errors during cleanup
            })
        }
    }

    // -----------------------------------------------------------------------
    // View mounting and unmounting
    // -----------------------------------------------------------------------

    private mountPresenterView(): void {
        // Clear container
        this.container.innerHTML = ''

        this.presenterView = new PresenterView(
            this.container,
            this.runtime,
            this.slides,
            this.renderer,
            this.overflowResultStore,
            (selection?: PlacementSelection) => {
                if (this.hasActiveFragmentPlayback) {
                    this.presenterView?.showFragmentAudienceNotice()
                    return
                }
                // onOpenAudience callback — delegates to the coordinator's opener
                // If the audience window is already open, reuse it.
                // Otherwise, open with the selected screen placement.
                const success = this.audienceOpener.open(selection?.type === 'screen' ? { screen: selection.screen } : undefined)
                // Only notify PresenterView of open state if the window actually opened.
                // On failure, onStateChange(false) is not fired; the button stays in Open state.
                if (success) {
                    this.presenterView?.onAudienceWindowStateChange(true)
                }
            },
            () => {
                // onCloseAudience callback — close the managed window
                this.closeAudienceView()
            },
            !this.hasActiveFragmentPlayback
        )

        // Sync audience view state from the opener, which survives mode transitions.
        // This ensures the toolbar button reflects the correct state after F → Presenter Mode.
        if (this.audienceOpener.isOpen()) {
            this.presenterView.onAudienceWindowStateChange(true)
        }
    }

    private mountPresentationView(): void {
        // Clear container and build presentation DOM
        this.container.innerHTML = `
      <main id="presentation">
        <div id="slides">
          ${this.hasActiveFragmentPlayback ? this.fragmentSlidesHtml : this.slidesHtml}
        </div>
      </main>
      <div id="status"></div>
    `

        const slideContainer =
            document.querySelector<HTMLElement>('#slides')!
        const statusElement =
            document.querySelector<HTMLElement>('#status')!

        this.audienceView = new AudienceView(
            this.runtime,
            slideContainer,
            statusElement,
            this.fragmentPlans
        )
    }

    private unmountCurrentView(): void {
        if (this.presenterView) {
            this.presenterView.dispose()
            this.presenterView = null
        }
        if (this.audienceView) {
            this.audienceView.dispose()
            this.audienceView = null
        }
        this.container.innerHTML = ''
    }

    // -----------------------------------------------------------------------
    // Mode transitions
    // -----------------------------------------------------------------------

    private enterPresentationMode(): void {
        if (this.disposed) return

        // Increment sequence so any stale async fullscreen operation from a
        // previous transition becomes a no-op.
        this.fullscreenSeq++

        // Unmount presenter view
        if (this.presenterView) {
            this.presenterView.dispose()
            this.presenterView = null
        }

        // Mount presentation view
        this.mountPresentationView()
        this.currentMode = 'presentation'

        // Request fullscreen (async — rejection is handled gracefully)
        this.requestFullscreen()
    }

    private enterPresenterMode(): void {
        if (this.disposed) return

        // Increment sequence so any stale async fullscreen operation becomes
        // a no-op.
        this.fullscreenSeq++

        // Exit fullscreen if Glimt owns it — check if the fullscreen element
        // is a descendant of our container (i.e., Glimt requested fullscreen)
        const fsElement = document.fullscreenElement
        const glimtOwnsFullscreen = fsElement !== null &&
            this.container.contains(fsElement)

        if (glimtOwnsFullscreen) {
            document.exitFullscreen().catch(() => {
                // Ignore errors during mode switch
            })
        }

        // Unmount presentation view
        if (this.audienceView) {
            this.audienceView.dispose()
            this.audienceView = null
        }

        // Mount presenter view
        this.mountPresenterView()
        this.currentMode = 'presenter'

        // Force layout recalculation so slide previews are correctly scaled
        // immediately after returning from fullscreen, without requiring
        // additional slide navigation.
        if (this.presenterView) {
            this.presenterView.refreshLayout()
        }
    }

    // -----------------------------------------------------------------------
    // Fullscreen
    // ---------------------------------------------------------------------------

    private requestFullscreen(): void {
        if (this.disposed) return

        // Capture the current sequence number for stale-checking
        const seq = this.fullscreenSeq

        // Capture the element being put into fullscreen so the .finally()
        // callback can identify it even after it has been removed from the DOM.
        const element = document.getElementById('presentation') ?? this.container

        if (element.requestFullscreen) {
            element.requestFullscreen().catch(() => {
                // Fullscreen request was rejected (e.g., not triggered by
                // user gesture). Presentation Mode still works without fullscreen.
            }).finally(() => {
                // If the sequence changed while the request was pending,
                // another mode transition occurred. The browser may now be in
                // fullscreen while the app has returned to Presenter Mode.
                // Reconcile by exiting fullscreen if the fullscreen element
                // is the one we requested (even if it was removed from the DOM).
                if (seq !== this.fullscreenSeq) {
                    if (this.currentMode !== 'presentation' &&
                        document.fullscreenElement === element) {
                        document.exitFullscreen().catch(() => {
                            // Ignore errors during reconciliation
                        })
                    }
                }
            })
        }
    }

    private attachFullscreenChangeListener(): void {
        this.fullscreenChangeHandler = () => {
            if (this.disposed) return

            // If the user exits fullscreen via the browser while in
            // Presentation Mode, switch back to Presenter Mode.
            // The transition guard in enterPresenterMode prevents reentrant calls.
            if (this.currentMode === 'presentation' && !document.fullscreenElement) {
                this.enterPresenterMode()
            }
        }
        document.addEventListener('fullscreenchange', this.fullscreenChangeHandler)
    }

    private detachFullscreenChangeListener(): void {
        if (this.fullscreenChangeHandler) {
            document.removeEventListener('fullscreenchange', this.fullscreenChangeHandler)
            this.fullscreenChangeHandler = null
        }
    }

    // -----------------------------------------------------------------------
    // Keyboard handling
    // -----------------------------------------------------------------------

    private attachKeyboardListener(): void {
        this.keydownHandler = (event: KeyboardEvent) => {
            if (this.disposed) return

            // Ignore shortcuts when typing in an editable input or text field
            const target = event.target
            if (target instanceof HTMLElement) {
                const tagName = target.tagName.toLowerCase()
                if (tagName === 'input' || tagName === 'textarea' || target.isContentEditable) {
                    return
                }
                const interactive = target.closest('button, a, select, [role="button"]')
                if (interactive) {
                    const tagName = interactive.tagName.toLowerCase()
                    const nativeActivation = (tagName === 'button' || interactive.getAttribute('role') === 'button')
                        ? event.key === 'Enter' || event.key === ' '
                        : tagName === 'a'
                            ? event.key === 'Enter'
                            : tagName === 'select'
                                ? [' ', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
                                : false
                    if (nativeActivation) return
                }
            }

            // If any overlay/dialog is open, let it handle keyboard input.
            // Only one modal may be active at a time — do not allow P to
            // replace an existing overlay.
            const overviewOpen = document.getElementById('slide-overview') !== null
            const helpOpen = document.getElementById('keyboard-shortcuts-help') !== null
            const startPresentationOpen = document.getElementById('start-presentation-dialog') !== null

            if (overviewOpen || helpOpen || startPresentationOpen) {
                return
            }

            // Registry-driven shortcut matching
            for (const shortcut of SHORTCUT_REGISTRY) {
                // Filter by context — skip shortcuts that don't apply to the current mode
                if (shortcut.context !== 'both' && shortcut.context !== this.currentMode) continue
                if (matchesShortcut(event, shortcut)) {
                    event.preventDefault()
                    this.handleAction(shortcut.actionId)
                    break
                }
            }
        }
        document.addEventListener('keydown', this.keydownHandler)
    }

    /**
     * Handle a shortcut action identified by its stable actionId.
     * Maps registry actions to existing behavior.
     */
    private handleAction(actionId: string): void {
        switch (actionId) {
            case 'navigate-next':
                this.runtime.next()
                break

            case 'navigate-previous':
                this.runtime.previous()
                break

            case 'navigate-first':
                this.runtime.goToFirstSection()
                break

            case 'navigate-last':
                this.runtime.goToLastSection()
                break

            case 'navigate-next-section':
                this.runtime.nextSection()
                break

            case 'navigate-previous-section':
                this.runtime.previousSection()
                break

            case 'toggle-mode':
                this.toggle()
                break

            case 'toggle-overview':
                if (this.currentMode === 'presenter' && this.presenterView) {
                    this.presenterView.toggleOverview()
                }
                break

            case 'return-to-presenter':
                if (this.currentMode === 'presentation') {
                    this.enterPresenterMode()
                }
                break

            case 'open-audience':
                if (this.currentMode === 'presenter') {
                    // Toggle: close if open, open Start Presentation dialog if closed.
                    // Routes through the same logic as the toolbar button.
                    this.toggleAudienceView()
                }
                break
        }
    }


    private detachKeyboardListener(): void {
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler)
            this.keydownHandler = null
        }
    }
}
