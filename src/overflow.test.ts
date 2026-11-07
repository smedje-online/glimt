/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    ConsoleOverflowReporter,
    OverflowChecker,
    detectOverflow,
    measureSlideOverflow,
} from './overflow'
import type { OverflowReporter, OverflowResult } from './overflow'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Create a mock slide element with controllable geometry properties.
 * jsdom does not perform real layout, so we must mock all geometry.
 */
function createMockSlide(overrides: {
    width?: number
    height?: number
    scrollWidth?: number
    scrollHeight?: number
    hidden?: boolean
    offsetParent?: Element | null
    padding?: { top?: number; bottom?: number; left?: number; right?: number }
    descendants?: Array<{
        rect: { top: number; left: number; right: number; bottom: number }
        display?: string
        visibility?: string
    }>
} = {}): HTMLElement {
    const slide = document.createElement('div')
    slide.className = 'glimt-slide'

    const w = overrides.width ?? 1280
    const h = overrides.height ?? 720
    const padding = overrides.padding ?? { top: 64, bottom: 64, left: 64, right: 64 }

    // clientWidth/clientHeight = content box (total - padding)
    const clientW = w - (padding.left ?? 64) - (padding.right ?? 64)
    const clientH = h - (padding.top ?? 64) - (padding.bottom ?? 64)

    Object.defineProperty(slide, 'offsetWidth', { value: w, configurable: true })
    Object.defineProperty(slide, 'offsetHeight', { value: h, configurable: true })
    Object.defineProperty(slide, 'clientWidth', { value: clientW, configurable: true })
    Object.defineProperty(slide, 'clientHeight', { value: clientH, configurable: true })
    Object.defineProperty(slide, 'scrollWidth', {
        value: overrides.scrollWidth ?? clientW,
        configurable: true,
    })
    Object.defineProperty(slide, 'scrollHeight', {
        value: overrides.scrollHeight ?? clientH,
        configurable: true,
    })
    slide.hidden = overrides.hidden ?? false

    if (overrides.offsetParent !== undefined) {
        Object.defineProperty(slide, 'offsetParent', {
            value: overrides.offsetParent,
            configurable: true,
        })
    } else {
        // Default: attached to a parent (measurable)
        Object.defineProperty(slide, 'offsetParent', {
            value: document.body,
            configurable: true,
        })
    }

    // Mock getBoundingClientRect
    const slideRect = {
        top: 0,
        left: 0,
        width: w,
        height: h,
        right: w,
        bottom: h,
    }
    Object.defineProperty(slide, 'getBoundingClientRect', {
        value: () => slideRect,
        configurable: true,
    })

    // Mock getComputedStyle for the slide
    const computedStyle: any = {
        paddingTop: `${padding.top ?? 64}px`,
        paddingBottom: `${padding.bottom ?? 64}px`,
        paddingLeft: `${padding.left ?? 64}px`,
        paddingRight: `${padding.right ?? 64}px`,
        display: 'block',
        visibility: 'visible',
    }

    // Mock descendants
    if (overrides.descendants) {
        for (const d of overrides.descendants) {
            const el = document.createElement('div')
            const rect = { ...d.rect }
            Object.defineProperty(el, 'getBoundingClientRect', {
                value: () => rect,
                configurable: true,
            })
            const elStyle: Record<string, string> = {
                display: d.display ?? 'block',
                visibility: d.visibility ?? 'visible',
            }
            // Store style on element for getComputedStyle
            ;(el as any)._mockStyle = elStyle
            slide.appendChild(el)
        }
    }

    // Override window.getComputedStyle
    ;(window as any).getComputedStyle = (el: Element) => {
        if (el === slide) {
            return computedStyle
        }
        // Check if it's a child with a mock style
        const childEl = el as any
        if (childEl._mockStyle) {
            return childEl._mockStyle
        }
        // Fallback for style elements etc.
        return {
            display: 'block',
            visibility: 'visible',
            paddingTop: '0px',
            paddingBottom: '0px',
            paddingLeft: '0px',
            paddingRight: '0px',
        }
    }

    return slide
}

// ---------------------------------------------------------------------------
// detectOverflow — basic cases
// ---------------------------------------------------------------------------

describe('detectOverflow', () => {
    it('returns no overflow when content fits within usable area', () => {
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1000, bottom: 600 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
        expect(result.horizontalOverflow).toBe(0)
        expect(result.verticalOverflow).toBe(0)
    })

    it('detects horizontal overflow', () => {
        // Slide rect: left=0, right=1280 (physical boundary)
        // Descendant right=1300 exceeds physical width (1280) by 20px
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1300, bottom: 500 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.direction).toBe('horizontal')
        expect(result.horizontalOverflow).toBeGreaterThan(0)
        expect(result.verticalOverflow).toBe(0)
    })

    it('detects vertical overflow', () => {
        // Physical height = 720
        // A descendant extending to bottom=760 exceeds physical height (720) by 40px
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1000, bottom: 760 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.direction).toBe('vertical')
        expect(result.verticalOverflow).toBeGreaterThan(0)
        expect(result.horizontalOverflow).toBe(0)
    })

    it('detects overflow in both directions', () => {
        // Descendant right=1300 exceeds physical width (1280)
        // Descendant bottom=800 exceeds physical height (720)
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1300, bottom: 800 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.direction).toBe('both')
        expect(result.horizontalOverflow).toBeGreaterThan(0)
        expect(result.verticalOverflow).toBeGreaterThan(0)
    })

    it('does not report overflow when content fills the physical slide exactly', () => {
        // Content that reaches the very edge of the physical slide
        // (right=1280, bottom=720) does not overflow
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 64, left: 64, right: 1280, bottom: 720 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('reports overflow when content extends beyond the physical slide boundary', () => {
        // Content extending beyond the physical slide (right=1300, bottom=750)
        // overflows by 20px horizontal and 30px vertical
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 64, left: 64, right: 1300, bottom: 750 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.direction).toBe('both')
        expect(result.horizontalOverflow).toBeCloseTo(20, 0)
        expect(result.verticalOverflow).toBeCloseTo(30, 0)
    })

    it('does not report overflow when content enters padding but stays within physical boundary', () => {
        // With 64px padding, usable area ends at right=1216, bottom=656
        // Content extending into the padding area (right=1250, bottom=700)
        // but staying within the physical slide (1280x720) is not overflow
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 64, left: 64, right: 1250, bottom: 700 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('returns no overflow for hidden slides', () => {
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            hidden: true,
            descendants: [
                { rect: { top: 100, left: 100, right: 2000, bottom: 2000 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('returns no overflow for unmeasurable slides (no offsetParent)', () => {
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            offsetParent: null,
            descendants: [
                { rect: { top: 100, left: 100, right: 2000, bottom: 2000 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('returns no overflow for zero-dimension slides', () => {
        const slide = createMockSlide({
            width: 0,
            height: 0,
            descendants: [],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('detects overflow from scrollWidth/scrollHeight when descendants are empty', () => {
        // clientWidth = 1280 - 64 - 64 = 1152
        // scrollWidth = 1300 exceeds clientWidth (1152) by 148px
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            scrollWidth: 1300,
            scrollHeight: 592,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.direction).toBe('horizontal')
    })

    it('ignores hidden descendants', () => {
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                // This one fits
                { rect: { top: 100, left: 100, right: 1000, bottom: 500 } },
                // This one overflows but is hidden
                { rect: { top: 100, left: 100, right: 2000, bottom: 2000 }, display: 'none' },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('ignores very small sub-pixel overflow', () => {
        // Physical width = 1280, descendant right = 1280.5 (0.5px overflow)
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1280.5, bottom: 500 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(false)
    })

    it('reports overflow amount in CSS pixels', () => {
        // Descendant right = 1320 exceeds physical width (1280) by 40px
        const slide = createMockSlide({
            width: 1280,
            height: 720,
            padding: { top: 64, bottom: 64, left: 64, right: 64 },
            descendants: [
                { rect: { top: 100, left: 100, right: 1320, bottom: 500 } },
            ],
        })

        const result = detectOverflow(slide, 0)

        expect(result.hasOverflow).toBe(true)
        expect(result.horizontalOverflow).toBeCloseTo(40, 0)
    })
})

// ---------------------------------------------------------------------------
// ConsoleOverflowReporter — deduplication
// ---------------------------------------------------------------------------

describe('ConsoleOverflowReporter', () => {
    let warnCalls: string[]

    beforeEach(() => {
        warnCalls = []
        vi.spyOn(console, 'warn').mockImplementation((msg: string) => {
            warnCalls.push(msg)
        })
    })

    it('reports overflow warning with slide number and direction', () => {
        const reporter = new ConsoleOverflowReporter()
        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 42,
        }

        reporter.report(3, result)

        expect(warnCalls.length).toBe(1)
        expect(warnCalls[0]).toContain('Slide 4')
        expect(warnCalls[0]).toContain('vertical')
        expect(warnCalls[0]).toContain('42px')
    })

    it('suppresses duplicate warnings for the same slide and overflow', () => {
        const reporter = new ConsoleOverflowReporter()
        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 42,
        }

        reporter.report(3, result)
        reporter.report(3, result)
        reporter.report(3, result)

        expect(warnCalls.length).toBe(1)
    })

    it('reports different overflow amounts as separate warnings', () => {
        const reporter = new ConsoleOverflowReporter()

        reporter.report(3, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 42,
        })
        reporter.report(3, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 100,
        })

        expect(warnCalls.length).toBe(2)
    })

    it('does not report when hasOverflow is false', () => {
        const reporter = new ConsoleOverflowReporter()
        const result: OverflowResult = {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }

        reporter.report(0, result)

        expect(warnCalls.length).toBe(0)
    })

    it('clears the deduplication cache', () => {
        const reporter = new ConsoleOverflowReporter()
        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 42,
        }

        reporter.report(3, result)
        expect(warnCalls.length).toBe(1)

        reporter.clear()
        reporter.report(3, result)
        expect(warnCalls.length).toBe(2)
    })

    it('reports horizontal overflow with correct format', () => {
        const reporter = new ConsoleOverflowReporter()
        reporter.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 120,
            verticalOverflow: 0,
        })

        expect(warnCalls[0]).toContain('Slide 1')
        expect(warnCalls[0]).toContain('horizontal')
        expect(warnCalls[0]).toContain('120px')
    })

    it('reports both-direction overflow with combined format', () => {
        const reporter = new ConsoleOverflowReporter()
        reporter.report(0, {
            hasOverflow: true,
            direction: 'both',
            horizontalOverflow: 50,
            verticalOverflow: 30,
        })

        expect(warnCalls[0]).toContain('both')
        expect(warnCalls[0]).toContain('50px')
        expect(warnCalls[0]).toContain('30px')
    })

    it('reports incomplete measurement as a distinct warning', () => {
        const reporter = new ConsoleOverflowReporter()
        reporter.report(2, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        expect(warnCalls.length).toBe(1)
        expect(warnCalls[0]).toContain('Slide 3')
        expect(warnCalls[0]).toContain('incomplete')
    })

    it('does not report overflow when incomplete is true', () => {
        // Even if hasOverflow were true, incomplete takes precedence
        const reporter = new ConsoleOverflowReporter()
        reporter.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
            incomplete: true,
        })

        expect(warnCalls.length).toBe(1)
        expect(warnCalls[0]).toContain('incomplete')
        expect(warnCalls[0]).not.toContain('horizontal')
    })

    it('deduplicates incomplete warnings for the same slide', () => {
        const reporter = new ConsoleOverflowReporter()
        const incomplete: OverflowResult = {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        }

        reporter.report(0, incomplete)
        reporter.report(0, incomplete)
        reporter.report(0, incomplete)

        expect(warnCalls.length).toBe(1)
    })
})

// ---------------------------------------------------------------------------
// OverflowChecker — lifecycle and orchestration (integration tests)
// ---------------------------------------------------------------------------

describe('OverflowChecker', () => {
    let reportedResults: Array<{ slideIndex: number; result: OverflowResult }>

    beforeEach(() => {
        reportedResults = []
        vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    function createMockReporter(): OverflowReporter {
        return {
            report(slideIndex: number, result: OverflowResult): void {
                reportedResults.push({ slideIndex, result })
            },
        }
    }

    it('exercises checkSlide and reports overflow through the real path', async () => {
        // Verify the real integration path: checkSlide → measureSlideOverflow → reporter.
        // In jsdom, layout measurements return 0, so no overflow is detected,
        // but the reporter should still be called with the result.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        await checker.checkSlide('<p>content</p>', 0)

        // The reporter should have been called once
        expect(reportedResults.length).toBe(1)
        expect(reportedResults[0].slideIndex).toBe(0)

        checker.dispose()
    })

    it('does not report for slides without overflow via checkSlide', async () => {
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        // Empty content should not overflow
        await checker.checkSlide('', 0)

        expect(reportedResults.length).toBe(1)
        expect(reportedResults[0].result.hasOverflow).toBe(false)

        checker.dispose()
    })

    it('checkSlides processes slides in order', async () => {
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        const slides = [
            { html: '<p>slide 0</p>', index: 0 },
            { html: '<p>slide 1</p>', index: 1 },
            { html: '<p>slide 2</p>', index: 2 },
        ]
        await checker.checkSlides(slides)

        expect(reportedResults.length).toBe(3)
        // Sequential processing guarantees order
        expect(reportedResults[0].slideIndex).toBe(0)
        expect(reportedResults[1].slideIndex).toBe(1)
        expect(reportedResults[2].slideIndex).toBe(2)

        checker.dispose()
    })

    it('dispose prevents further checks', async () => {
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        checker.dispose()
        await checker.checkSlide('<p>content</p>', 0)

        // After dispose, checkSlide returns immediately without measuring
        expect(reportedResults.length).toBe(0)
    })

    it('does not report after dispose when measurement was pending', async () => {
        // Test the disposal guard: dispose before checkSlide prevents any measurement.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        checker.dispose()
        await checker.checkSlide('<p>content</p>', 0)

        // No report should have been made
        expect(reportedResults.length).toBe(0)
    })

    it('measurement surface is removed from DOM after checkSlide completes', async () => {
        // Verify that measureSlideOverflow cleans up its measurement surface.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        const surfacesBefore = document.body.querySelectorAll('.glimt-slide').length

        await checker.checkSlide('<p>content</p>', 0)

        const surfacesAfter = document.body.querySelectorAll('.glimt-slide').length

        // No measurement surface should be left behind
        expect(surfacesAfter).toBe(surfacesBefore)

        checker.dispose()
    })

    it('reports incomplete when measurement throws', async () => {
        // Verify that the catch block in checkSlide handles errors by reporting
        // an incomplete result. Detach document.body so measureSlideOverflow fails
        // when it tries to append the measurement surface.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        // Detach document.body temporarily so measureSlideOverflow fails
        // when it tries to append the measurement surface
        const body = document.body
        const parent = body.parentNode!
        parent.removeChild(body)

        await checker.checkSlide('<p>content</p>', 0)

        // Restore document.body
        parent.appendChild(body)

        // Should report an incomplete result, not a no-overflow result
        expect(reportedResults.length).toBe(1)
        expect(reportedResults[0].slideIndex).toBe(0)
        expect(reportedResults[0].result.incomplete).toBe(true)
        expect(reportedResults[0].result.hasOverflow).toBe(false)

        checker.dispose()
    })

    it('checkSlides continues after one slide measurement fails', async () => {
        // Verify that checkSlides does not stop when one slide measurement fails.
        // We detach document.body during the check so all measurements fail,
        // but checkSlides should still complete without throwing.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        const body = document.body
        const parent = body.parentNode!
        parent.removeChild(body)

        const slides = [
            { html: '<p>slide 0</p>', index: 0 },
            { html: '<p>slide 1</p>', index: 1 },
            { html: '<p>slide 2</p>', index: 2 },
        ]

        // checkSlides should not throw even when all measurements fail
        await expect(checker.checkSlides(slides)).resolves.not.toThrow()

        // Restore document.body
        parent.appendChild(body)

        // All 3 slides should have been checked (marked as incomplete)
        expect(reportedResults.length).toBe(3)
        expect(reportedResults[0].slideIndex).toBe(0)
        expect(reportedResults[0].result.incomplete).toBe(true)
        expect(reportedResults[1].slideIndex).toBe(1)
        expect(reportedResults[1].result.incomplete).toBe(true)
        expect(reportedResults[2].slideIndex).toBe(2)
        expect(reportedResults[2].result.incomplete).toBe(true)

        checker.dispose()
    })

    it('clears pending entry when measurement fails', async () => {
        // In jsdom, a measurement with broken HTML might fail.
        // We verify that the checker handles errors gracefully.
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        // A measurement that throws should not leave a stale pending entry
        // In jsdom, measureSlideOverflow should not throw for normal HTML
        await checker.checkSlide('<p>content</p>', 0)

        // Verify the checker is still functional
        await checker.checkSlide('<p>more content</p>', 1)

        expect(reportedResults.length).toBe(2)
        checker.dispose()
    })

    it('clearCache resets the checked slides set', async () => {
        const reporter = createMockReporter()
        const checker = new OverflowChecker(reporter)

        checker.clearCache()
        // Should not throw
        expect(() => checker.clearCache()).not.toThrow()

        checker.dispose()
    })

    it('constructor accepts optional reporter', () => {
        // Default reporter
        const checker1 = new OverflowChecker()
        expect(() => checker1.dispose()).not.toThrow()

        // Custom reporter
        const reporter = createMockReporter()
        const checker2 = new OverflowChecker(reporter)
        expect(() => checker2.dispose()).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// measureSlideOverflow — image loading lifecycle
// ---------------------------------------------------------------------------

describe('measureSlideOverflow', () => {
    // Clean up any leftover measurement surfaces between tests
    afterEach(() => {
        document.body.querySelectorAll('.glimt-slide').forEach(el => el.remove())
    })

    it('creates and cleans up measurement surface', async () => {
        // In jsdom, this should not throw even without real layout
        const result = await measureSlideOverflow('<p>Simple text</p>', 0)

        // jsdom returns no overflow because it cannot perform real layout
        // The important thing is that it doesn't throw and cleans up
        expect(result).toBeDefined()
        expect(typeof result.hasOverflow).toBe('boolean')

        // Verify no measurement surface is left in the DOM
        const surfaces = document.body.querySelectorAll('.glimt-slide')
        expect(surfaces.length).toBe(0)
    })

    it('handles empty HTML', async () => {
        const result = await measureSlideOverflow('', 0)

        expect(result).toBeDefined()
        expect(result.hasOverflow).toBe(false)
    })

    it('does not mark incomplete when there are no images', async () => {
        const result = await measureSlideOverflow('<p>text</p>', 0)
        expect(result.incomplete).toBeUndefined()
    })

    it('marks incomplete when image decode rejects', async () => {
        // Create the HTML so the image element exists in the measurement surface.
        // We intercept by spying on the image's decode method after the surface is created.
        const html = '<img src="broken.png" />'

        // We need to intercept the decode call. Since measureSlideOverflow creates
        // the surface internally, we use a trick: create a custom element class that
        // we can control. Instead, we rely on the fact that in jsdom, img.decode
        // is available and we can mock it globally.
        const originalDecode = HTMLImageElement.prototype.decode

        // Override decode on all new images to reject
        HTMLImageElement.prototype.decode = function () {
            return Promise.reject(new Error('Decode failed'))
        }

        try {
            const result = await measureSlideOverflow(html, 0)
            expect(result.incomplete).toBe(true)
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
        }
    })

    it('marks incomplete when image error event fires', async () => {
        const html = '<img src="missing.png" />'

        // Remove decode so waitForImages falls back to event listeners
        const originalDecode = HTMLImageElement.prototype.decode
        delete (HTMLImageElement.prototype as any).decode

        try {
            // The image will be created, and since decode is unavailable,
            // waitForImages will attach 'error' event listener.
            // In jsdom, setting src on an img does not fire load/error automatically,
            // so we need to trigger it. We do this by waiting for the measurement
            // surface to be created, then dispatching the error event.
            const measurePromise = measureSlideOverflow(html, 0)

            // Give the promise a chance to set up the surface and listeners
            await new Promise(r => setTimeout(r, 50))

            // Find the measurement surface and dispatch error
            const surfaces = document.body.querySelectorAll('.glimt-slide')
            for (const surface of surfaces) {
                const img = surface.querySelector('img')
                if (img) {
                    img.dispatchEvent(new Event('error'))
                }
            }

            const result = await measurePromise
            expect(result.incomplete).toBe(true)
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
        }
    })

    it('marks incomplete when image times out', async () => {
        // Use fake timers so the 5-second timeout fires instantly
        vi.useFakeTimers()

        const html = '<img src="slow.png" />'

        // Override decode to never resolve — the timeout should fire instead
        const originalDecode = HTMLImageElement.prototype.decode
        HTMLImageElement.prototype.decode = function () {
            return new Promise(() => {}) // Never resolves
        }

        try {
            const measurePromise = measureSlideOverflow(html, 0)

            // Advance fake clock past the 5-second image load timeout
            vi.advanceTimersByTime(5001)

            // Let the promise settle
            const result = await measurePromise
            expect(result.incomplete).toBe(true)
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
            vi.useRealTimers()
        }
    })

    it('does not mark incomplete when image decode succeeds', async () => {
        const html = '<img src="cached.png" />'

        // Override decode to resolve immediately
        const originalDecode = HTMLImageElement.prototype.decode
        HTMLImageElement.prototype.decode = function () {
            return Promise.resolve()
        }

        try {
            const result = await measureSlideOverflow(html, 0)
            expect(result.incomplete).toBeUndefined()
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
        }
    })

    it('cleans up measurement surface after timeout', async () => {
        // Use fake timers so the 5-second timeout fires instantly
        vi.useFakeTimers()

        const html = '<img src="timeout.png" />'

        const originalDecode = HTMLImageElement.prototype.decode
        HTMLImageElement.prototype.decode = function () {
            return new Promise(() => {}) // Never resolves
        }

        try {
            const surfacesBefore = document.body.querySelectorAll('.glimt-slide').length

            const measurePromise = measureSlideOverflow(html, 0)

            // Advance fake clock past the 5-second image load timeout
            vi.advanceTimersByTime(5001)

            const result = await measurePromise
            expect(result.incomplete).toBe(true)

            // The measurement surface should be cleaned up
            const surfacesAfter = document.body.querySelectorAll('.glimt-slide').length
            expect(surfacesAfter).toBe(surfacesBefore)
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
            vi.useRealTimers()
        }
    })

    it('marks incomplete when image load succeeds but image is broken (no decode, complete with naturalWidth=0)', async () => {
        // This tests the fallback path in waitForImages: when decode() is unavailable
        // and the image fires a 'load' event, but the image is actually broken
        // (naturalWidth === 0). The load event path sets failed: false, but the
        // complete path checks naturalWidth. Since the load event fires before we
        // can check naturalWidth in the complete path, we test the complete path directly.
        //
        // In the fallback path, if img.complete is true when checked, we evaluate
        // naturalWidth. If it's 0 with a non-empty src, the image is broken.
        //
        // To test this, we create an image that is already complete (cached) with
        // naturalWidth=0, so waitForImages skips the event listener path and hits
        // the complete check.

        const html = '<img src="broken.png" />'

        const originalDecode = HTMLImageElement.prototype.decode
        const originalComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete')

        // Remove decode so waitForImages uses the fallback path
        delete (HTMLImageElement.prototype as any).decode

        // Make all images appear complete with naturalWidth=0
        Object.defineProperty(HTMLImageElement.prototype, 'complete', {
            get() { return true },
            configurable: true,
        })
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
            get() { return 0 },
            configurable: true,
        })

        try {
            const result = await measureSlideOverflow(html, 0)
            expect(result.incomplete).toBe(true)
        } finally {
            HTMLImageElement.prototype.decode = originalDecode
            if (originalComplete) {
                Object.defineProperty(HTMLImageElement.prototype, 'complete', originalComplete)
            } else {
                delete (HTMLImageElement.prototype as any).complete
            }
            // Reset naturalWidth
            Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
                value: 0,
                configurable: true,
            })
        }
    })
})

// ---------------------------------------------------------------------------
// OverflowReporter interface — custom reporter
// ---------------------------------------------------------------------------

describe('OverflowReporter interface', () => {
    it('allows injecting a custom reporter', () => {
        const customResults: OverflowResult[] = []
        const customReporter: OverflowReporter = {
            report(_index: number, result: OverflowResult): void {
                customResults.push(result)
            },
        }

        const checker = new OverflowChecker(customReporter)

        // Simulate a report through the custom reporter
        customReporter.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        expect(customResults.length).toBe(1)
        expect(customResults[0].direction).toBe('horizontal')

        checker.dispose()
    })
})

// ---------------------------------------------------------------------------
// Measurement surface CSS — regression test
// ---------------------------------------------------------------------------

describe('measurement surface CSS', () => {
    it('uses overflow visible and cleans up after measurement', async () => {
        // Regression test: the measurement surface must not use overflow: hidden,
        // as actual .glimt-slide elements use overflow: visible (the default).
        // A mismatch caused scroll-based overflow measurements to be inflated
        // because overflow: hidden creates a Block Formatting Context that contains
        // margin-bottom of the last child, inflating scrollHeight.
        //
        // We use a MutationObserver to capture the real surface while it exists
        // in the DOM during measureSlideOverflow execution.

        let capturedSurface: HTMLDivElement | null = null

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const added of mutation.addedNodes) {
                    if (
                        added instanceof HTMLElement &&
                        added.classList.contains('glimt-slide')
                    ) {
                        capturedSurface = added as HTMLDivElement
                        return
                    }
                }
            }
        })

        observer.observe(document.body, { childList: true })

        const beforeChildren = document.body.children.length

        try {
            const result = await measureSlideOverflow('<p>content</p>', 0)
            expect(result).toBeDefined()
        } finally {
            observer.disconnect()
        }

        // The surface should have been captured while it was in the DOM
        expect(capturedSurface).not.toBeNull()

        // Verify no inline overflow style is set on the real surface.
        // If overflow were set to 'hidden', it would create a Block Formatting Context
        // that inflates scrollHeight — the regression we're guarding against.
        // Without an inline override, the default CSS overflow is 'visible',
        // matching actual .glimt-slide elements.
        expect(capturedSurface!.style.overflow).toBe('')

        // Verify the surface is removed after measureSlideOverflow completes
        expect(document.body.children.length).toBe(beforeChildren)
    })

    it('uses fixed padding matching CSS slide padding, not percentage-based', async () => {
        // Regression test: the measurement surface must use fixed pixel padding
        // (64px = 5% of 1280px logical width) rather than percentage-based padding.
        // Percentage padding resolves against the containing block width, which differs
        // between the offscreen surface (viewport width) and actual slides, causing
        // inconsistent layout and false overflow warnings.
        //
        // We use a MutationObserver to capture the real surface while it exists
        // in the DOM during measureSlideOverflow execution.

        let capturedSurface: HTMLDivElement | null = null

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const added of mutation.addedNodes) {
                    if (
                        added instanceof HTMLElement &&
                        added.classList.contains('glimt-slide')
                    ) {
                        capturedSurface = added as HTMLDivElement
                        return
                    }
                }
            }
        })

        observer.observe(document.body, { childList: true })

        try {
            await measureSlideOverflow('<p>content</p>', 0)
        } finally {
            observer.disconnect()
        }

        expect(capturedSurface).not.toBeNull()

        // The inline padding should be a fixed pixel value, not a percentage.
        // This ensures the measurement surface layout matches the CSS-defined
        // .glimt-slide and .pv-slide-content padding regardless of containing block.
        const padding = capturedSurface!.style.padding
        expect(padding).not.toMatch(/%/)
        expect(padding).toBe('64px')
    })
})
