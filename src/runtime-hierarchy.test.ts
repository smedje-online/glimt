import { describe, expect, it } from 'vitest'
import { PresentationRuntime } from './runtime'
import type { SlideNavigation } from './runtime'

const orderedHierarchy: SlideNavigation[] = [
    { parentIndex: null, reference: '1' },
    { parentIndex: 0, reference: '1.1' },
    { parentIndex: 0, reference: '1.2' },
    { parentIndex: null, reference: '2' },
    { parentIndex: 3, reference: '2.1' },
    { parentIndex: 4, reference: '2.1.1' },
    { parentIndex: 4, reference: '2.1.2' },
    { parentIndex: 3, reference: '2.2' },
    { parentIndex: null, reference: '3' },
    { parentIndex: 8, reference: '3.1' },
    { parentIndex: null, reference: '4' }
]

function createRuntime(): PresentationRuntime {
    return new PresentationRuntime(orderedHierarchy.length, orderedHierarchy)
}

describe('hierarchical presentation navigation', () => {
    it('visits every visible slide in document order and reverses exactly', () => {
        const runtime = createRuntime()
        const visited = [runtime.activeIndex]

        while (runtime.getNextDestination() !== null) {
            runtime.next()
            visited.push(runtime.activeIndex)
        }

        expect(visited).toEqual(orderedHierarchy.map((_, index) => index))

        const reversed = [runtime.activeIndex]
        while (runtime.getPreviousDestination() !== null) {
            runtime.previous()
            reversed.push(runtime.activeIndex)
        }
        expect(reversed).toEqual(orderedHierarchy.map((_, index) => index).reverse())
    })

    it('moves between visible roots relative to the containing section', () => {
        const runtime = createRuntime()
        runtime.goTo(2)
        runtime.nextSection()
        expect(runtime.activeIndex).toBe(3)
        runtime.previousSection()
        expect(runtime.activeIndex).toBe(0)
        runtime.next()
        expect(runtime.activeIndex).toBe(1)

        const upward = createRuntime()
        upward.goTo(6)
        upward.previousSection()
        expect(upward.activeIndex).toBe(0)

        const downward = createRuntime()
        downward.goTo(6)
        downward.nextSection()
        expect(downward.activeIndex).toBe(8)

        const fromLastRoot = createRuntime()
        fromLastRoot.goTo(10)
        fromLastRoot.previousSection()
        expect(fromLastRoot.activeIndex).toBe(8)
    })

    it('Home and End select visible roots only', () => {
        const runtime = createRuntime()
        runtime.goTo(6)
        runtime.goToFirstSection()
        expect(runtime.activeIndex).toBe(0)
        runtime.goToLastSection()
        expect(runtime.activeIndex).toBe(10)

        runtime.hideSlide(0)
        runtime.hideSlide(10)
        runtime.goToFirstSection()
        expect(runtime.activeIndex).toBe(3)
        runtime.goToLastSection()
        expect(runtime.activeIndex).toBe(8)
    })

    it('hides descendants effectively while preserving their explicit flags', () => {
        const runtime = createRuntime()
        runtime.goTo(6)
        runtime.hideSlide(5)
        runtime.hideSlide(3)

        expect(runtime.isSlideHidden(3)).toBe(true)
        expect(runtime.isSlideHidden(5)).toBe(true)
        expect(runtime.isSlideEffectivelyHidden(4)).toBe(true)
        expect(runtime.isSlideEffectivelyHidden(6)).toBe(true)
        expect(runtime.getNextDestination()).toBe(8)

        runtime.showSlide(3)
        expect(runtime.isSlideEffectivelyHidden(5)).toBe(true)
        runtime.showSlide(5)
        expect(runtime.isSlideEffectivelyHidden(5)).toBe(false)
        expect(runtime.referenceFor(5)).toBe('2.1.1')
    })

    it('uses the same navigation destinations while the active branch is blacked out', () => {
        const right = createRuntime()
        right.goTo(6)
        right.hideSlide(3)
        expect(right.isSlideEffectivelyHidden(6)).toBe(true)
        expect(right.getNextDestination()).toBe(8)
        right.next()
        expect(right.activeIndex).toBe(8)

        const left = createRuntime()
        left.goTo(6)
        left.hideSlide(3)
        expect(left.getPreviousDestination()).toBe(2)
        left.previous()
        expect(left.activeIndex).toBe(2)

        const section = createRuntime()
        section.goTo(6)
        section.hideSlide(3)
        expect(section.getNextSectionDestination()).toBe(8)
        expect(section.getPreviousSectionDestination()).toBe(0)
    })

    it('uses document order and containing sections during root and subtree blackout', () => {
        const hiddenRoots = createRuntime()
        hiddenRoots.goTo(6)
        hiddenRoots.hideSlide(0)
        hiddenRoots.hideSlide(8)
        hiddenRoots.previousSection()
        expect(hiddenRoots.activeIndex).toBe(6)
        hiddenRoots.nextSection()
        expect(hiddenRoots.activeIndex).toBe(10)

        const hideMiddleBranch = (destination: 'right' | 'left' | 'down' | 'up'): number => {
            const runtime = createRuntime()
            runtime.goTo(6)
            runtime.hideSlide(4)
            if (destination === 'right') runtime.next()
            if (destination === 'left') runtime.previous()
            if (destination === 'down') runtime.nextSection()
            if (destination === 'up') runtime.previousSection()
            return runtime.activeIndex
        }

        expect(hideMiddleBranch('right')).toBe(7)
        expect(hideMiddleBranch('left')).toBe(3)
        expect(hideMiddleBranch('down')).toBe(8)
        expect(hideMiddleBranch('up')).toBe(0)
    })

    it('allows every slide to be explicitly hidden and retains all-hidden synchronized state', () => {
        const runtime = createRuntime()
        for (let index = 0; index < orderedHierarchy.length; index++) {
            expect(runtime.hideSlide(index)).toBe(true)
        }

        expect(runtime.hiddenIndices).toEqual(orderedHierarchy.map((_, index) => index))
        expect(runtime.getNextDestination()).toBeNull()
        expect(runtime.getPreviousDestination()).toBeNull()
        expect(runtime.getNextSectionDestination()).toBeNull()
        expect(runtime.getPreviousSectionDestination()).toBeNull()
        expect(runtime.getFirstSectionDestination()).toBeNull()
        expect(runtime.getLastSectionDestination()).toBeNull()

        runtime.applyState(orderedHierarchy.map((_, index) => index), 6)
        expect(runtime.hiddenIndices).toEqual(orderedHierarchy.map((_, index) => index))
        expect(runtime.activeIndex).toBe(6)
        runtime.showAllSlides()
        expect(runtime.hiddenIndices).toEqual([])
        expect(runtime.isSlideEffectivelyHidden(6)).toBe(false)
    })

    it('keeps state and reports no destination at each boundary', () => {
        const runtime = createRuntime()
        expect(runtime.getPreviousDestination()).toBeNull()
        expect(runtime.getPreviousSectionDestination()).toBeNull()
        runtime.previous()
        runtime.previousSection()
        runtime.goToFirstSection()
        expect(runtime.activeIndex).toBe(0)

        runtime.goTo(10)
        expect(runtime.getNextDestination()).toBeNull()
        expect(runtime.getNextSectionDestination()).toBeNull()
        runtime.next()
        runtime.nextSection()
        runtime.goToLastSection()
        expect(runtime.activeIndex).toBe(10)
    })
})