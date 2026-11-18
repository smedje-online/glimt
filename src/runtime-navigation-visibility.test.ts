/**
 * Tests for navigation behavior with hidden slides.
 */
import { describe, expect, it, vi } from 'vitest'
import { PresentationRuntime } from './runtime'

describe('Navigation with hidden slides', () => {
    it('next() skips hidden slides', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(2)

        // Start at slide 0, next should skip 1 and 2, land on 3
        runtime.next()
        expect(runtime.activeIndex).toBe(3)
    })

    it('previous() skips hidden slides', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)
        runtime.hideSlide(3)
        runtime.hideSlide(2)

        // From slide 4, previous should skip 3 and 2, land on 1
        runtime.previous()
        expect(runtime.activeIndex).toBe(1)
    })

    it('goTo() rejects hidden slides', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)

        runtime.goTo(2)
        expect(runtime.activeIndex).toBe(0) // Should stay at 0
    })

    it('next() from hidden active slide finds next visible slide forward', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        runtime.hideSlide(2)
        runtime.hideSlide(3)

        // Active slide 2 is hidden; next should find 4
        runtime.next()
        expect(runtime.activeIndex).toBe(4)
    })

    it('next() from hidden active slide at end stays put — no backward search', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)
        runtime.hideSlide(4)
        runtime.hideSlide(3)

        // Active slide 4 is hidden; no forward, stays at 4 (no backward fallback)
        runtime.next()
        expect(runtime.activeIndex).toBe(4)
    })

    it('previous() from hidden active slide finds previous visible slide backward', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3)
        runtime.hideSlide(3)
        runtime.hideSlide(2)

        // Active slide 3 is hidden; previous should find 1
        runtime.previous()
        expect(runtime.activeIndex).toBe(1)
    })

    it('previous() from hidden active slide at start stays put — no forward search', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(0)
        runtime.hideSlide(1)

        // Active is 0 (hidden), previous has nothing backward
        // Stays at 0 (no forward fallback)
        runtime.previous()
        expect(runtime.activeIndex).toBe(0)
    })

    it('next() stays at position when at end and current is visible', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)

        runtime.next()
        expect(runtime.activeIndex).toBe(4) // No change
    })

    it('previous() stays at position when at start and current is visible', () => {
        const runtime = new PresentationRuntime(5)

        runtime.previous()
        expect(runtime.activeIndex).toBe(0) // No change
    })

    it('next() skips all remaining hidden slides and stays put', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3)
        runtime.hideSlide(4)

        runtime.next()
        expect(runtime.activeIndex).toBe(3) // No visible slide forward
    })

    it('previous() from hidden slide at start stays put — no forward search', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(2)

        // Active is 0 (hidden), previous has nothing backward
        // Stays at 0 (no forward fallback)
        runtime.previous()
        expect(runtime.activeIndex).toBe(0)
    })

    it('navigation fires slide change listener', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        const listener = vi.fn()
        runtime.subscribe(listener)

        runtime.next()
        expect(listener).toHaveBeenCalledWith(2)
    })

    it('goTo() same visible slide is a no-op', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        const listener = vi.fn()
        runtime.subscribe(listener)

        runtime.goTo(2)
        expect(listener).not.toHaveBeenCalled()
    })

    it('consecutive next() calls skip hidden slides each time', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(3)

        runtime.next() // 0 -> 2
        expect(runtime.activeIndex).toBe(2)

        runtime.next() // 2 -> 4 (skips 3)
        expect(runtime.activeIndex).toBe(4)
    })

    it('consecutive previous() calls skip hidden slides each time', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(3)
        runtime.goTo(4)

        runtime.previous() // 4 -> 2 (skips 3)
        expect(runtime.activeIndex).toBe(2)

        runtime.previous() // 2 -> 0 (skips 1)
        expect(runtime.activeIndex).toBe(0)
    })

    it('showing a hidden slide makes it navigable again', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)

        runtime.goTo(2)
        expect(runtime.activeIndex).toBe(0) // Rejected

        runtime.showSlide(2)
        runtime.goTo(2)
        expect(runtime.activeIndex).toBe(2)
    })
})
