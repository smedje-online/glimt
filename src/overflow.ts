/**
 * Slide Overflow Detection (0.2.6).
 *
 * Detects when rendered slide content exceeds the usable slide boundaries.
 * Design principle: Detect, don't fix.
 *
 * Strategy:
 * - Create an offscreen measurement surface at the fixed logical slide
 *   dimensions (1280x720px) with the same CSS styling as displayed slides.
 * - Wait for images to finish loading before measuring.
 * - Use getBoundingClientRect() on all descendants to detect content that
 *   extends beyond the usable content area (after padding).
 * - Report overflow amounts in CSS pixels.
 *
 * Known limitations:
 * - Does not detect overflow caused by CSS animations or transitions that
 *   change element dimensions after measurement.
 * - Does not detect overflow from dynamically injected content (e.g.,
 *   web components that render asynchronously).
 * - Relies on the browser's layout engine; results may differ across browsers
 *   for the same CSS (e.g., sub-pixel rounding differences).
 * - jsdom does not perform real layout; tests must mock geometry explicitly.
 */

// ---------------------------------------------------------------------------
// Constants — match the logical slide dimensions used by presenter-view.css
// and the responsive sizing of the audience view.
// ---------------------------------------------------------------------------

/** Logical slide width in CSS pixels (16:9 aspect ratio). */
export const SLIDE_WIDTH = 1280

/** Logical slide height in CSS pixels (16:9 aspect ratio). */
export const SLIDE_HEIGHT = 720

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Direction(s) in which overflow was detected. */
export type OverflowDirection = 'horizontal' | 'vertical' | 'both'

/** Structured result from measuring a single slide. */
export interface OverflowResult {
    /** Whether any overflow was detected. */
    hasOverflow: boolean
    /** Direction of overflow, omitted when hasOverflow is false. */
    direction?: OverflowDirection
    /** Approximate horizontal overflow in CSS pixels (0 when none). */
    horizontalOverflow: number
    /** Approximate vertical overflow in CSS pixels (0 when none). */
    verticalOverflow: number
    /**
     * True when the measurement could not be completed reliably.
     * For example, an image timed out or a DOM error occurred.
     * When incomplete is true, hasOverflow and overflow amounts are meaningless.
     */
    incomplete?: boolean
}


// ---------------------------------------------------------------------------
// OverflowReporter — thin abstraction over console output
// ---------------------------------------------------------------------------

/**
 * Reports overflow warnings. Decouples the detector from console output
 * so that tests can verify behavior without capturing console.warn.
 */
export interface OverflowReporter {
    report(slideIndex: number, result: OverflowResult): void
}

// ---------------------------------------------------------------------------
// OverflowResultStore — observable store for overflow results (0.2.8)
// ---------------------------------------------------------------------------

/**
 * A callback invoked when overflow results for a slide are stored or updated.
 */
export type OverflowResultCallback = (slideIndex: number, result: OverflowResult) => void

/**
 * Minimal observable store that holds the latest overflow result per slide index.
 * Implements OverflowReporter so it can be used directly as a reporter, and
 * provides a subscription API for UI components (e.g., PresenterView) to
 * observe results without polling.
 *
 * Distinguishes between three outcomes:
 * - A slide that has been checked and has no overflow (stored result with hasOverflow=false).
 * - A slide that has been checked and has overflow (stored result with hasOverflow=true).
 * - A slide whose measurement failed or was incomplete (stored result with incomplete=true).
 * - A slide that has not yet been checked (no stored result).
 */
export class OverflowResultStore implements OverflowReporter {
    private readonly results = new Map<number, OverflowResult>()
    private readonly subscribers = new Set<OverflowResultCallback>()

    /**
     * Store or update the overflow result for a slide.
     * Notifies all subscribers when a result is stored or replaced.
     */
    report(slideIndex: number, result: OverflowResult): void {
        this.results.set(slideIndex, result)
        for (const cb of this.subscribers) {
            cb(slideIndex, result)
        }
    }

    /**
     * Get the latest overflow result for a slide, or undefined if the slide
     * has not yet been checked.
     */
    getResult(slideIndex: number): OverflowResult | undefined {
        return this.results.get(slideIndex)
    }

    /**
     * Check whether a result has been stored for a slide index.
     * Returns true for both overflow and no-overflow results.
     */
    hasResult(slideIndex: number): boolean {
        return this.results.has(slideIndex)
    }

    /**
     * Subscribe to overflow result updates. Returns an unsubscribe function.
     * Subscribers are notified when report() is called.
     */
    subscribe(callback: OverflowResultCallback): () => void {
        this.subscribers.add(callback)
        return () => {
            this.subscribers.delete(callback)
        }
    }

    /**
     * Count how many slides have been checked and have overflow.
     * Does not count incomplete results.
     */
    getOverflowCount(): number {
        let count = 0
        for (const result of this.results.values()) {
            if (result.hasOverflow && !result.incomplete) count++
        }
        return count
    }

    /**
     * Count how many slides had incomplete or failed measurements.
     */
    getIncompleteCount(): number {
        let count = 0
        for (const result of this.results.values()) {
            if (result.incomplete) count++
        }
        return count
    }

    /**
     * Total number of slides that have been checked (regardless of overflow status).
     * Includes incomplete results.
     */
    getTotalChecked(): number {
        return this.results.size
    }

    /**
     * Check whether some slides have not yet been checked.
     * @param totalSlides - Total number of slides in the presentation.
     */
    hasPendingResults(totalSlides: number): boolean {
        return this.results.size < totalSlides
    }

    /**
     * Clear all stored results. Useful when slides are re-rendered.
     */
    clear(): void {
        this.results.clear()
    }

    /**
     * Dispose the store, clearing results and subscribers.
     */
    dispose(): void {
        this.results.clear()
        this.subscribers.clear()
    }
}

// ---------------------------------------------------------------------------
// MultiReporter — forwards results to multiple reporters
// ---------------------------------------------------------------------------

/**
 * Forwards overflow results to multiple OverflowReporter instances.
 * Used to report to both the console and the result store simultaneously.
 */
export class MultiReporter implements OverflowReporter {
    private readonly reporters: OverflowReporter[]

    constructor(...reporters: OverflowReporter[]) {
        this.reporters = reporters
    }

    report(slideIndex: number, result: OverflowResult): void {
        for (const reporter of this.reporters) {
            reporter.report(slideIndex, result)
        }
    }
}

/**
 * Default reporter that writes to console.warn, with deduplication.
 */
export class ConsoleOverflowReporter implements OverflowReporter {
    private readonly seen = new Set<string>()

    report(slideIndex: number, result: OverflowResult): void {
        // Report incomplete measurements as a distinct warning
        if (result.incomplete) {
            const key = `${slideIndex}:incomplete`
            if (this.seen.has(key)) return
            this.seen.add(key)
            const slideNumber = slideIndex + 1
            console.warn(`[Glimt] Slide ${slideNumber}: overflow measurement incomplete`)
            return
        }

        if (!result.hasOverflow) return

        const key = this.buildKey(slideIndex, result)
        if (this.seen.has(key)) return
        this.seen.add(key)

        const slideNumber = slideIndex + 1
        const px = (result.horizontalOverflow > 0 && result.verticalOverflow > 0)
            ? `~${Math.round(result.horizontalOverflow)}px horizontal, ~${Math.round(result.verticalOverflow)}px vertical`
            : result.horizontalOverflow > 0
                ? `~${Math.round(result.horizontalOverflow)}px`
                : `~${Math.round(result.verticalOverflow)}px`

        const direction = result.direction ?? 'unknown'
        console.warn(`[Glimt] Slide ${slideNumber}: ${direction} overflow (${px})`)
    }

    /**
     * Clear the deduplication cache. Useful when slides are re-rendered
     * with materially different content.
     */
    clear(): void {
        this.seen.clear()
    }

    private buildKey(slideIndex: number, result: OverflowResult): string {
        return `${slideIndex}:${result.direction}:${Math.round(result.horizontalOverflow)}:${Math.round(result.verticalOverflow)}`
    }
}

// ---------------------------------------------------------------------------
// Measurement helpers
// ---------------------------------------------------------------------------

/**
 * Create an offscreen measurement surface styled identically to a real slide.
 * The element is attached to the document so the browser performs layout,
 * but it is invisible and positioned outside the viewport.
 */
function createMeasurementSurface(): HTMLDivElement {
    const el = document.createElement('div')
    el.className = 'glimt-slide'
    el.style.cssText = [
        `width: ${SLIDE_WIDTH}px`,
        `height: ${SLIDE_HEIGHT}px`,
        'padding: 5%',
        'font-size: 36px',
        'line-height: 1.35',
        'box-sizing: border-box',
        'position: absolute',
        'opacity: 0',
        'pointer-events: none',
        'left: -9999px',
        'top: -9999px',
        'background: white',
        'color: #202a35',
        'font-family: system-ui, sans-serif',
        'margin: 0',
    ].join(';') + ';'
    // Force visibility on the surface itself so descendants inherit 'visible'.
    // `opacity: 0` makes it invisible without affecting layout or visibility inheritance.
    el.style.visibility = 'visible'

    // Mirror slide typography
    const style = document.createElement('style')
    style.textContent = `
      .glimt-slide h1 { font-size: 2em; margin: 0 0 0.6em; }
      .glimt-slide h2 { font-size: 1.5em; margin: 0 0 0.6em; }
      .glimt-slide p { margin: 0 0 0.8em; }
      .glimt-slide pre { font-size: 0.65em; overflow: auto; }
      .glimt-slide img { max-width: 100%; max-height: 65%; object-fit: contain; }
    `
    el.appendChild(style)

    return el
}

/**
 * Maximum time (ms) to wait for a single image to load or decode.
 * Prevents a missing or broken image from blocking overflow detection indefinitely.
 */
const IMAGE_LOAD_TIMEOUT_MS = 5000

/** Result of waiting for a single image to load. */
interface ImageLoadResult {
    /** True if the image timed out before loading completed. */
    timedOut: boolean
    /** True if the image failed to load or decode (e.g., broken source, decode error). */
    failed: boolean
}

/**
 * Wait for all images within an element to finish loading, with a per-image timeout.
 * Returns a promise that resolves with information about which images timed out.
 */
function waitForImages(container: HTMLElement): Promise<ImageLoadResult[]> {
    const images = container.querySelectorAll('img')
    if (images.length === 0) {
        return Promise.resolve([])
    }

    const promises: Promise<ImageLoadResult>[] = []

    for (const img of images) {
        // If the image is already complete (cached or never had a src), skip
        if (img.complete && img.naturalWidth > 0) {
            continue
        }

        // If the image has no src, skip
        if (!img.src) {
            continue
        }

        // Build a promise that resolves when the image loads, errors, or times out
        const imagePromise = new Promise<ImageLoadResult>(resolve => {
            let resolved = false

            // Handlers for fallback path (browsers without decode())
            const onLoad = () => {
                if (!resolved) {
                    resolved = true
                    clearTimeout(timer)
                    img.removeEventListener('load', onLoad)
                    img.removeEventListener('error', onError)
                    resolve({ timedOut: false, failed: false })
                }
            }
            const onError = () => {
                if (!resolved) {
                    resolved = true
                    clearTimeout(timer)
                    img.removeEventListener('load', onLoad)
                    img.removeEventListener('error', onError)
                    resolve({ timedOut: false, failed: true })
                }
            }

            const markResolved = (result: ImageLoadResult) => {
                if (!resolved) {
                    resolved = true
                    clearTimeout(timer)
                    img.removeEventListener('load', onLoad)
                    img.removeEventListener('error', onError)
                    resolve(result)
                }
            }

            // Timeout guard — prevents indefinite waiting
            const timer = setTimeout(
                () => markResolved({ timedOut: true, failed: false }),
                IMAGE_LOAD_TIMEOUT_MS
            )

            // Prefer decode() API for a more reliable signal
            if (typeof img.decode === 'function') {
                img.decode()
                    .then(
                        () => markResolved({ timedOut: false, failed: false }),
                        () => markResolved({ timedOut: false, failed: true })
                    )
                    .finally(() => clearTimeout(timer))
            } else {
                // Fallback for browsers without decode()
                if (img.complete) {
                    clearTimeout(timer)
                    // Check if the image actually loaded or is broken
                    const isBroken = img.naturalWidth === 0 && img.src !== ''
                    markResolved({ timedOut: false, failed: isBroken })
                    return
                }
                img.addEventListener('load', onLoad, { once: true })
                img.addEventListener('error', onError, { once: true })
            }
        })

        promises.push(imagePromise)
    }

    return Promise.allSettled(promises).then(results => {
        const loadResults: ImageLoadResult[] = []
        for (const r of results) {
            if (r.status === 'fulfilled') {
                loadResults.push(r.value)
            } else {
                // Should not happen, but treat as non-timeout, non-failed
                loadResults.push({ timedOut: false, failed: false })
            }
        }
        return loadResults
    })
}

/**
 * Measure the usable content area of a slide element (inner dimensions
 * after padding).
 */
function getUsableArea(slide: HTMLElement): { width: number; height: number } {
    const rect = slide.getBoundingClientRect()
    const computed = window.getComputedStyle(slide)

    const paddingTop = parseFloat(computed.paddingTop) || 0
    const paddingBottom = parseFloat(computed.paddingBottom) || 0
    const paddingLeft = parseFloat(computed.paddingLeft) || 0
    const paddingRight = parseFloat(computed.paddingRight) || 0

    return {
        width: rect.width - paddingLeft - paddingRight,
        height: rect.height - paddingTop - paddingBottom,
    }
}

/**
 * Find the maximum extent of all descendants relative to the slide's
 * content box origin. Returns the farthest right and bottom edges.
 */
function getDescendantExtents(slide: HTMLElement): { right: number; bottom: number } {
    const slideRect = slide.getBoundingClientRect()
    const computed = window.getComputedStyle(slide)

    const paddingLeft = parseFloat(computed.paddingLeft) || 0
    const paddingTop = parseFloat(computed.paddingTop) || 0

    // Content box origin relative to the viewport
    const contentOriginX = slideRect.left + paddingLeft
    const contentOriginY = slideRect.top + paddingTop

    let maxRight = 0
    let maxBottom = 0

    // Walk all descendants and check their bounding rectangles
    const allElements = slide.querySelectorAll('*')
    for (const el of allElements) {
        // Skip elements that are not rendered
        const style = window.getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden') {
            continue
        }

        const rect = el.getBoundingClientRect()

        // Calculate extent relative to content box origin
        const relativeRight = rect.right - contentOriginX
        const relativeBottom = rect.bottom - contentOriginY

        if (relativeRight > maxRight) {
            maxRight = relativeRight
        }
        if (relativeBottom > maxBottom) {
            maxBottom = relativeBottom
        }
    }

    return { right: maxRight, bottom: maxBottom }
}

// ---------------------------------------------------------------------------
// Core detection function
// ---------------------------------------------------------------------------

/**
 * Detect overflow for a given rendered slide element.
 * The element must be visible and have non-zero dimensions.
 *
 * @param slide - The rendered slide element to measure.
 * @param slideIndex - Zero-based slide index (for reporting).
 * @returns OverflowResult describing any detected overflow.
 */
export function detectOverflow(
    slide: HTMLElement,
    _slideIndex: number
): OverflowResult {
    // Guard: hidden or zero-dimension slides cannot be measured
    if (slide.hidden || slide.offsetParent === null) {
        return {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }
    }

    const width = slide.offsetWidth
    const height = slide.offsetHeight

    if (width === 0 || height === 0) {
        return {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }
    }

    const usable = getUsableArea(slide)
    const extents = getDescendantExtents(slide)

    const hOverflow = Math.max(0, extents.right - usable.width)
    const vOverflow = Math.max(0, extents.bottom - usable.height)

    // Also check scrollWidth/scrollHeight as a secondary signal
    // (catches overflow from text wrapping that getBoundingClientRect may miss)
    // scrollWidth/scrollHeight reflect the content box size, so compare against
    // the inner dimensions (offsetWidth/offsetHeight with box-sizing: border-box
    // already accounts for padding in the element's total size).
    const innerWidth = slide.clientWidth
    const innerHeight = slide.clientHeight
    const scrollHOverflow = Math.max(0, slide.scrollWidth - innerWidth)
    const scrollVOverflow = Math.max(0, slide.scrollHeight - innerHeight)

    const finalH = Math.max(hOverflow, scrollHOverflow)
    const finalV = Math.max(vOverflow, scrollVOverflow)

    // Round to avoid sub-pixel noise
    const roundedH = Math.round(finalH * 100) / 100
    const roundedV = Math.round(finalV * 100) / 100

    // Treat very small overflow (< 1px) as no overflow (sub-pixel rounding)
    const hasH = roundedH >= 1
    const hasV = roundedV >= 1

    if (!hasH && !hasV) {
        return {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }
    }

    const direction: OverflowDirection = hasH && hasV
        ? 'both'
        : hasH
            ? 'horizontal'
            : 'vertical'

    return {
        hasOverflow: true,
        direction,
        horizontalOverflow: hasH ? roundedH : 0,
        verticalOverflow: hasV ? roundedV : 0,
    }
}

// ---------------------------------------------------------------------------
// Async measurement with image loading
// ---------------------------------------------------------------------------

/**
 * Measure a slide's overflow asynchronously, waiting for images to load
 * before measuring. Uses an offscreen measurement surface so the slide
 * does not need to be visible in the document.
 *
 * @param html - The rendered HTML content of the slide.
 * @param slideIndex - Zero-based slide index.
 * @returns Promise resolving to the overflow result.
 */
export async function measureSlideOverflow(
    html: string,
    slideIndex: number
): Promise<OverflowResult> {
    const surface = createMeasurementSurface()
    surface.innerHTML += html

    // Attach to document for layout calculation
    document.body.appendChild(surface)

    try {
        // Wait for images to load
        const imageResults = await waitForImages(surface)
        const anyImageProblem = imageResults.some(r => r.timedOut || r.failed)

        // Measure
        const result = detectOverflow(surface, slideIndex)

        // If any image timed out or failed, mark the result as incomplete
        if (anyImageProblem) {
            return {
                hasOverflow: false,
                horizontalOverflow: 0,
                verticalOverflow: 0,
                incomplete: true,
            }
        }

        return result
    } finally {
        // Clean up — remove from DOM
        if (surface.parentNode) {
            surface.parentNode.removeChild(surface)
        }
    }
}

// ---------------------------------------------------------------------------
// OverflowChecker — orchestrates detection and reporting
// ---------------------------------------------------------------------------

/**
 * Orchestrates overflow detection across multiple slides, with deduplication
 * and lifecycle management.
 */
export class OverflowChecker {
    private readonly reporter: OverflowReporter
    private disposed = false

    /** Tracks which slides have been checked to avoid redundant measurements. */
    private checkedSlides = new Set<number>()

    /** Pending measurement promises, keyed by slide index. */
    private pending = new Map<number, Promise<void>>()

    constructor(reporter?: OverflowReporter) {
        this.reporter = reporter ?? new ConsoleOverflowReporter()
    }

    /**
     * Check a single slide for overflow.
     * If the slide was already checked with the same result, no warning is emitted.
     * If measurement fails (e.g., image timeout, DOM error), the slide is marked
     * as incomplete so the Presenter View can distinguish it from a successful
     * no-overflow check. The failure is logged but does not propagate.
     */
    async checkSlide(html: string, slideIndex: number): Promise<void> {
        if (this.disposed) return

        // If a measurement is already pending for this slide, wait for it
        if (this.pending.has(slideIndex)) {
            await this.pending.get(slideIndex)
            return
        }

        const promise = (async () => {
            try {
                const result = await measureSlideOverflow(html, slideIndex)
                // Guard: do not report if disposed while measurement was pending
                if (!this.disposed) {
                    this.reporter.report(slideIndex, result)
                    this.checkedSlides.add(slideIndex)
                }
            } catch (err) {
                // Measurement failed — report an incomplete result so the slide
                // is not left in a permanent pending state and is distinguishable
                // from a successful no-overflow check.
                if (!this.disposed) {
                    console.warn(
                        `[Glimt] Slide ${slideIndex + 1}: overflow measurement failed`,
                        err
                    )
                    this.reporter.report(slideIndex, {
                        hasOverflow: false,
                        horizontalOverflow: 0,
                        verticalOverflow: 0,
                        incomplete: true,
                    })
                    this.checkedSlides.add(slideIndex)
                }
            } finally {
                // Always clean up pending entry, even on measurement failure
                this.pending.delete(slideIndex)
            }
        })()

        this.pending.set(slideIndex, promise)
        try {
            await promise
        } finally {
            this.pending.delete(slideIndex)
        }
    }

    /**
     * Check multiple slides for overflow.
     * Measurements run sequentially to ensure deterministic reporting order.
     * If one slide measurement fails, the remaining slides are still checked.
     */
    async checkSlides(
        slides: Array<{ html: string; index: number }>
    ): Promise<void> {
        if (this.disposed) return

        // Process sequentially to guarantee reporting order matches slide order.
        // Wrap each checkSlide call so that a failure in one slide does not
        // prevent the remaining slides from being checked.
        for (const slide of slides) {
            if (this.disposed) break
            try {
                await this.checkSlide(slide.html, slide.index)
            } catch {
                // checkSlide catches its own errors, but guard against
                // unexpected exceptions (e.g., disposed during await)
            }
        }
    }

    /**
     * Clear the checked-slides cache. Call this when slides are re-rendered
     * with materially different content.
     */
    clearCache(): void {
        this.checkedSlides.clear()
        if (this.reporter instanceof ConsoleOverflowReporter) {
            this.reporter.clear()
        }
    }

    /**
     * Dispose the checker, cancelling pending operations.
     */
    dispose(): void {
        this.disposed = true
        this.checkedSlides.clear()
        this.pending.clear()
    }
}

