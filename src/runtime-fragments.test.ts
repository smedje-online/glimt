import { describe, expect, it, vi } from 'vitest'
import { PresentationRuntime } from './runtime'
import type { SlideNavigation } from './runtime'

const navigation: SlideNavigation[] = [
    { parentIndex: null, reference: '1' },
    { parentIndex: 0, reference: '1.1' },
    { parentIndex: 0, reference: '1.2' },
    { parentIndex: null, reference: '2' }
]
const groupCounts = [2, 3, 1, 2]

function createRuntime(): PresentationRuntime {
    return new PresentationRuntime(navigation.length, navigation, groupCounts)
}

describe('fragment-aware runtime navigation', () => {
    it('reveals and reverses groups before navigating in document order', () => {
        const runtime = createRuntime()
        const listener = vi.fn()
        runtime.subscribe(listener)

        expect(runtime.canGoPrevious()).toBe(false)
        expect(runtime.canGoNext()).toBe(true)
        runtime.next()
        expect(runtime.activeIndex).toBe(0)
        expect(runtime.currentFragmentProgress).toBe(1)
        runtime.next()
        expect(runtime.currentFragmentProgress).toBe(2)
        expect(runtime.canGoNext()).toBe(true)
        runtime.next()
        expect(runtime.activeIndex).toBe(1)
        expect(runtime.currentFragmentProgress).toBe(0)

        runtime.previous()
        expect(runtime.activeIndex).toBe(0)
        expect(runtime.currentFragmentProgress).toBe(2)
        runtime.previous()
        runtime.previous()
        expect(runtime.currentFragmentProgress).toBe(0)
        expect(listener.mock.calls.map(([index]) => index)).toEqual([0, 0, 1, 0, 0, 0])
    })

    it('retains independent progress through direct visits, section jumps and revisits', () => {
        const runtime = createRuntime()
        runtime.next()
        runtime.goTo(1)
        runtime.next()
        runtime.next()
        runtime.goTo(2)
        runtime.next()
        runtime.goTo(3)
        runtime.previousSection()

        expect(runtime.activeIndex).toBe(0)
        expect(runtime.fragmentProgressBySlide).toEqual([1, 2, 1, 0])
        runtime.goTo(1)
        expect(runtime.currentFragmentProgress).toBe(2)
        runtime.nextSection()
        expect(runtime.activeIndex).toBe(3)
        expect(runtime.fragmentProgressBySlide).toEqual([1, 2, 1, 0])
    })

    it('uses the same step-first command policy for availability and actions', () => {
        const runtime = createRuntime()
        runtime.goTo(3)
        expect(runtime.canGoNext()).toBe(true)
        runtime.next()
        expect(runtime.currentFragmentProgress).toBe(1)
        runtime.next()
        expect(runtime.currentFragmentProgress).toBe(2)
        expect(runtime.canGoNext()).toBe(false)
        expect(runtime.canGoPrevious()).toBe(true)

        runtime.previous()
        expect(runtime.currentFragmentProgress).toBe(1)
        runtime.previous()
        expect(runtime.currentFragmentProgress).toBe(0)
        expect(runtime.canGoPrevious()).toBe(true)
        runtime.previous()
        expect(runtime.activeIndex).toBe(2)
    })

    it('does not consume or reverse saved fragment progress while active or inherited blackout is in effect', () => {
        const active = createRuntime()
        active.goTo(1)
        active.next()
        active.hideSlide(1)
        expect(active.isSlideEffectivelyHidden(1)).toBe(true)
        expect(active.canGoPrevious()).toBe(true)
        active.previous()
        expect(active.activeIndex).toBe(0)
        expect(active.fragmentProgressAt(1)).toBe(1)

        const inherited = createRuntime()
        inherited.goTo(1)
        inherited.next()
        inherited.hideSlide(0)
        expect(inherited.isSlideEffectivelyHidden(1)).toBe(true)
        inherited.next()
        expect(inherited.activeIndex).toBe(3)
        expect(inherited.fragmentProgressAt(1)).toBe(1)
    })

    it('resets only the current slide and preserves visibility and other progress', () => {
        const runtime = createRuntime()
        runtime.next()
        runtime.goTo(1)
        runtime.next()
        runtime.next()
        runtime.hideSlide(0)

        expect(runtime.resetCurrentSlide()).toBe(true)
        expect(runtime.currentFragmentProgress).toBe(0)
        expect(runtime.activeIndex).toBe(1)
        expect(runtime.isSlideEffectivelyHidden(1)).toBe(true)
        expect(runtime.isSlideHidden(0)).toBe(true)
        expect(runtime.fragmentProgressAt(0)).toBe(1)
        expect(runtime.resetCurrentSlide()).toBe(false)

        runtime.showAllSlides()
        expect(runtime.currentFragmentProgress).toBe(0)
        expect(runtime.fragmentProgressAt(0)).toBe(1)
    })

    it('restarts all slide progress at the first visible root, or retains blackout when none exists', () => {
        const runtime = createRuntime()
        runtime.next()
        runtime.goTo(1)
        runtime.next()
        runtime.goTo(3)
        runtime.next()
        runtime.hideSlide(0)
        runtime.hideSlide(3)

        expect(runtime.restartPresentation()).toBe(true)
        expect(runtime.activeIndex).toBe(3)
        expect(runtime.isSlideEffectivelyHidden(3)).toBe(true)
        expect(runtime.fragmentProgressBySlide).toEqual([0, 0, 0, 0])
        expect(runtime.hiddenIndices).toEqual([0, 3])
        expect(runtime.restartPresentation()).toBe(false)

        runtime.showAllSlides()
        runtime.goTo(2)
        expect(runtime.restartPresentation()).toBe(true)
        expect(runtime.activeIndex).toBe(0)
        expect(runtime.fragmentProgressBySlide).toEqual([0, 0, 0, 0])
    })

    it('validates primitive fragment counts without coupling to plans', () => {
        expect(() => new PresentationRuntime(2, undefined, [1])).toThrow('match the slide count')
        expect(() => new PresentationRuntime(2, undefined, [1, -1])).toThrow('nonnegative integers')
        expect(() => new PresentationRuntime(2, undefined, [1, 1.5])).toThrow('nonnegative integers')
        expect(new PresentationRuntime(2).totalFragmentSteps).toBe(0)
    })
})