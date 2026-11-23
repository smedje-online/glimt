/**
 * Tests for PresentationRuntime visibility (hide/show slides).
 */
import { describe, expect, it, vi } from 'vitest'
import { PresentationRuntime } from './runtime'

describe('PresentationRuntime visibility', () => {
    it('has no hidden slides initially', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.hiddenIndices).toEqual([])
        for (let i = 0; i < 5; i++) {
            expect(runtime.isSlideHidden(i)).toBe(false)
        }
    })

    it('hides a slide', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.hideSlide(2)).toBe(true)
        expect(runtime.isSlideHidden(2)).toBe(true)
        expect(runtime.hiddenIndices).toEqual([2])
    })

    it('shows a hidden slide', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)
        expect(runtime.isSlideHidden(2)).toBe(true)

        expect(runtime.showSlide(2)).toBe(true)
        expect(runtime.isSlideHidden(2)).toBe(false)
        expect(runtime.hiddenIndices).toEqual([])
    })

    it('hideSlide returns false for already hidden slide', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)
        expect(runtime.hideSlide(2)).toBe(false)
    })

    it('showSlide returns false for already visible slide', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.showSlide(2)).toBe(false)
    })

    it('hideSlide returns false for out-of-range index', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.hideSlide(-1)).toBe(false)
        expect(runtime.hideSlide(5)).toBe(false)
        expect(runtime.hideSlide(99)).toBe(false)
    })

    it('showSlide returns false for out-of-range index', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.showSlide(-1)).toBe(false)
        expect(runtime.showSlide(5)).toBe(false)
    })

    it('cannot hide the last visible slide', () => {
        const runtime = new PresentationRuntime(3)
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        // Slide 2 is the last visible slide — cannot hide it
        expect(runtime.hideSlide(2)).toBe(false)
        expect(runtime.isSlideHidden(2)).toBe(false)
    })

    it('hiding the active slide preserves activeIndex', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3)
        runtime.hideSlide(3)
        expect(runtime.activeIndex).toBe(3)
        expect(runtime.isSlideHidden(3)).toBe(true)
    })

    it('showAllSlides clears all hidden slides', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(0)
        runtime.hideSlide(2)
        runtime.hideSlide(4)
        expect(runtime.hiddenIndices).toEqual([0, 2, 4])

        runtime.showAllSlides()
        expect(runtime.hiddenIndices).toEqual([])
    })

    it('showAllSlides is a no-op when no slides are hidden', () => {
        const runtime = new PresentationRuntime(5)
        const listener = vi.fn()
        runtime.subscribeVisibility(listener)

        runtime.showAllSlides()
        expect(listener).not.toHaveBeenCalled()
    })

    it('hiddenIndices returns sorted array', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(4)
        runtime.hideSlide(1)
        runtime.hideSlide(3)
        expect(runtime.hiddenIndices).toEqual([1, 3, 4])
    })

    it('notifyVisibility fires when a slide is hidden', () => {
        const runtime = new PresentationRuntime(5)
        const listener = vi.fn()
        runtime.subscribeVisibility(listener)

        runtime.hideSlide(2)
        expect(listener).toHaveBeenCalledTimes(1)
    })

    it('notifyVisibility fires when a slide is shown', () => {
        const runtime = new PresentationRuntime(5)
        const listener = vi.fn()
        runtime.subscribeVisibility(listener)

        runtime.hideSlide(2)
        listener.mockClear()

        runtime.showSlide(2)
        expect(listener).toHaveBeenCalledTimes(1)
    })

    it('subscribeVisibility returns unsubscribe function', () => {
        const runtime = new PresentationRuntime(5)
        const listener = vi.fn()
        const unsubscribe = runtime.subscribeVisibility(listener)

        runtime.hideSlide(2)
        expect(listener).toHaveBeenCalledTimes(1)

        unsubscribe()
        runtime.hideSlide(3)
        expect(listener).toHaveBeenCalledTimes(1) // No additional call
    })

    it('hiding rejected slide does not fire visibility listener', () => {
        const runtime = new PresentationRuntime(3)
        const listener = vi.fn()
        runtime.subscribeVisibility(listener)

        // Try to hide out-of-range
        runtime.hideSlide(99)
        expect(listener).not.toHaveBeenCalled()

        // Hide slides 0 and 1, leaving only slide 2 visible
        runtime.hideSlide(0)
        listener.mockClear()
        runtime.hideSlide(1)
        listener.mockClear()

        // Try to hide the last visible slide — should be rejected
        runtime.hideSlide(2)
        expect(listener).not.toHaveBeenCalled()
    })

    // -----------------------------------------------------------------------
    // applyState
    // -----------------------------------------------------------------------

    it('applyState sets visibility and active index atomically', () => {
        const runtime = new PresentationRuntime(5)
        const slideListener = vi.fn()
        const visListener = vi.fn()
        runtime.subscribe(slideListener)
        runtime.subscribeVisibility(visListener)

        runtime.applyState([1, 3], 2)

        expect(runtime.hiddenIndices).toEqual([1, 3])
        expect(runtime.activeIndex).toBe(2)
        expect(slideListener).toHaveBeenCalledWith(2)
        expect(visListener).toHaveBeenCalledTimes(1)
    })

    it('applyState allows active index to be a hidden slide', () => {
        const runtime = new PresentationRuntime(5)

        // Set active slide to 2, which is hidden
        runtime.applyState([2], 2)

        expect(runtime.activeIndex).toBe(2)
        expect(runtime.isSlideHidden(2)).toBe(true)
    })

    it('applyState rejects out-of-range active index', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3)

        runtime.applyState([], -1)
        expect(runtime.activeIndex).toBe(3) // Unchanged

        runtime.applyState([], 99)
        expect(runtime.activeIndex).toBe(3) // Unchanged
    })

    it('applyState filters out-of-range hidden indices', () => {
        const runtime = new PresentationRuntime(5)

        runtime.applyState([1, 99, -1], 0)

        expect(runtime.hiddenIndices).toEqual([1])
    })

    it('applyState ensures at least one slide remains visible', () => {
        const runtime = new PresentationRuntime(3)

        // Try to hide all slides
        runtime.applyState([0, 1, 2], 0)

        // All hidden slides should be cleared
        expect(runtime.hiddenIndices).toEqual([])
    })

    it('applyState does not fire visibility listener when visibility unchanged', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)

        const visListener = vi.fn()
        runtime.subscribeVisibility(visListener)

        // Apply same hidden set, different active index
        runtime.applyState([2], 1)

        expect(visListener).not.toHaveBeenCalled()
    })

    it('applyState fires both listeners when state changes', () => {
        const runtime = new PresentationRuntime(5)
        const slideListener = vi.fn()
        const visListener = vi.fn()
        runtime.subscribe(slideListener)
        runtime.subscribeVisibility(visListener)

        runtime.applyState([0, 1], 3)

        expect(slideListener).toHaveBeenCalledWith(3)
        expect(visListener).toHaveBeenCalledTimes(1)
    })

    it('applyState with empty hidden array shows all slides', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(0)
        runtime.hideSlide(2)

        runtime.applyState([], 1)

        expect(runtime.hiddenIndices).toEqual([])
        expect(runtime.activeIndex).toBe(1)
    })

    // -----------------------------------------------------------------------
    // canGoNext / canGoPrevious
    // -----------------------------------------------------------------------

    it('canGoNext returns true when next slide is visible', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.canGoNext()).toBe(true)
    })

    it('canGoNext returns false at the end of presentation', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)
        expect(runtime.canGoNext()).toBe(false)
    })

    it('canGoNext skips hidden slides and finds visible slide', () => {
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        // Slide 3 is visible
        expect(runtime.canGoNext()).toBe(true)
    })

    it('canGoNext returns false when all forward slides are hidden', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        runtime.hideSlide(3)
        runtime.hideSlide(4)
        expect(runtime.canGoNext()).toBe(false)
    })

    it('canGoPrevious returns false at the start', () => {
        const runtime = new PresentationRuntime(5)
        expect(runtime.canGoPrevious()).toBe(false)
    })

    it('canGoPrevious returns true when previous slide is visible', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        expect(runtime.canGoPrevious()).toBe(true)
    })

    it('canGoPrevious skips hidden slides and finds visible slide', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)
        runtime.hideSlide(3)
        runtime.hideSlide(2)
        // Slide 1 is visible
        expect(runtime.canGoPrevious()).toBe(true)
    })

    it('canGoPrevious returns false when all backward slides are hidden', () => {
        const runtime = new PresentationRuntime(5)
        runtime.goTo(4)
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        expect(runtime.canGoPrevious()).toBe(false)
    })

    it('canGoNext updates after hiding slides', () => {
        const runtime = new PresentationRuntime(3)
        expect(runtime.canGoNext()).toBe(true)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        expect(runtime.canGoNext()).toBe(false)
        runtime.showSlide(2)
        expect(runtime.canGoNext()).toBe(true)
    })

    it('canGoPrevious updates after hiding slides', () => {
        const runtime = new PresentationRuntime(3)
        runtime.goTo(2)
        expect(runtime.canGoPrevious()).toBe(true)
        runtime.hideSlide(1)
        runtime.hideSlide(0)
        expect(runtime.canGoPrevious()).toBe(false)
        runtime.showSlide(0)
        expect(runtime.canGoPrevious()).toBe(true)
    })

    it('both return false in single-slide presentation', () => {
        const runtime = new PresentationRuntime(1)
        expect(runtime.canGoNext()).toBe(false)
        expect(runtime.canGoPrevious()).toBe(false)
    })
})
