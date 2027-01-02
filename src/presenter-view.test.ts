/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
    calculateProgress,
    formatSlideCounter,
    PresenterView
} from './presenter-view'
import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import type { SlideRenderer } from './renderer'
import { OverflowResultStore } from './overflow'

// ---------------------------------------------------------------------------
// Progress calculation
// ---------------------------------------------------------------------------

describe('calculateProgress', () => {
    it('returns 0% for empty presentations', () => {
        expect(calculateProgress(0, 0)).toBe(0)
    })

    it('returns 100% for single-slide presentation', () => {
        expect(calculateProgress(0, 1)).toBe(100)
    })

    it('returns correct progress for first slide', () => {
        expect(calculateProgress(0, 8)).toBe(12.5)
    })

    it('returns correct progress for middle slide', () => {
        expect(calculateProgress(3, 8)).toBe(50)
    })

    it('returns 100% for final slide', () => {
        expect(calculateProgress(7, 8)).toBe(100)
    })

    it('handles large presentations', () => {
        expect(calculateProgress(31, 32)).toBe(100)
        expect(calculateProgress(0, 32)).toBe(3.125)
    })
})

// ---------------------------------------------------------------------------
// Slide counter formatting
// ---------------------------------------------------------------------------

describe('formatSlideCounter', () => {
    it('uses one-based numbering', () => {
        expect(formatSlideCounter(0, 8)).toBe('1 / 8')
    })

    it('shows correct counter for middle slide', () => {
        expect(formatSlideCounter(3, 8)).toBe('4 / 8')
    })

    it('shows correct counter for final slide', () => {
        expect(formatSlideCounter(7, 8)).toBe('8 / 8')
    })

    it('handles single-slide presentation', () => {
        expect(formatSlideCounter(0, 1)).toBe('1 / 1')
    })

    it('handles empty presentation', () => {
        expect(formatSlideCounter(0, 0)).toBe('1 / 0')
    })
})


// ---------------------------------------------------------------------------
// PresenterView scaling behavior
// ---------------------------------------------------------------------------

describe('PresenterView scaling', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    // Track active rAF callbacks; cancelled ones are removed
    let activeRafCallbacks: Map<number, () => void>
    let rafIdCounter: number

    beforeEach(() => {
        activeRafCallbacks = new Map()
        rafIdCounter = 0

        // Mock ResizeObserver
        class MockResizeObserver {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        ;(globalThis as any).ResizeObserver = MockResizeObserver

        // Mock requestAnimationFrame — returns an ID, stores the callback
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
            (cb: FrameRequestCallback) => {
                const id = ++rafIdCounter
                activeRafCallbacks.set(id, () => cb(0))
                return id
            }
        )
        // Mock cancelAnimationFrame — removes the callback by ID
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(
            (id: number) => {
                activeRafCallbacks.delete(id)
            }
        )

        container = document.createElement('div')
        container.id = 'app'
        document.body.appendChild(container)

        slides = [
            { index: 0, markdown: '# Slide 1', renderedMarkdown: '# Slide 1' },
            { index: 1, markdown: '# Slide 2', renderedMarkdown: '# Slide 2' },
        ]
        renderer = {
            render(md: string): string {
                return `<h1>${md.replace(/[#\n]/g, '')}</h1>`
            }
        }
        runtime = new PresentationRuntime(slides.length)
    })

    /** Flush all active rAF callbacks, clearing the map. */
    function flushRaf(): void {
        const callbacks = [...activeRafCallbacks.values()]
        activeRafCallbacks.clear()
        for (const cb of callbacks) {
            cb()
        }
    }

    it('scales both current and next slide previews', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})

        // Flush pending rAF callbacks
        flushRaf()

        // Query through container since root is private
        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentSlide = presenterView.querySelector<HTMLElement>('.pv-current-preview .pv-slide-content')
        const nextSlide = presenterView.querySelector<HTMLElement>('.pv-next-preview .pv-slide-content')

        // Both previews should exist
        expect(currentSlide).not.toBeNull()
        expect(nextSlide).not.toBeNull()

        pv.dispose()
    })

    it('does not re-render complete Presenter previews while fragment progress changes', () => {
        runtime = new PresentationRuntime(slides.length, undefined, [2, 0])
        const render = vi.spyOn(renderer, 'render')
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})
        const currentPreview = container.querySelector('.pv-current-preview .pv-slide-content')
        const nextPreview = container.querySelector('.pv-next-preview .pv-slide-content')
        const renderCount = render.mock.calls.length

        runtime.next()
        runtime.next()

        expect(render).toHaveBeenCalledTimes(renderCount)
        expect(container.querySelector('.pv-current-preview .pv-slide-content')).toBe(currentPreview)
        expect(container.querySelector('.pv-next-preview .pv-slide-content')).toBe(nextPreview)
        expect(currentPreview?.textContent).toContain('Slide 1')
        expect(nextPreview?.textContent).toContain('Slide 2')

        pv.dispose()
    })

    it('scaling is idempotent — repeated calls produce same scale', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})

        // Flush initial rAF
        flushRaf()

        // Mock nonzero dimensions on the preview container so that the scale
        // calculation produces a real value. The slide dimensions are taken
        // from the SLIDE_WIDTH/SLIDE_HEIGHT constants (1280x720), not from
        // the element's offsetWidth/offsetHeight.
        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentPreview = presenterView.querySelector<HTMLElement>('.pv-current-preview')!
        const currentSlideContent = currentPreview.querySelector<HTMLElement>('.pv-slide-content')!

        // Set container to 640x360 (16:9); slide logical size is 1280x720 (16:9)
        Object.defineProperty(currentPreview, 'offsetWidth', { value: 640, configurable: true })
        Object.defineProperty(currentPreview, 'offsetHeight', { value: 360, configurable: true })

        // First scale
        pv.refreshLayout()
        flushRaf()
        const firstTransform = currentSlideContent.style.transform

        // Second scale — should produce the same transform
        pv.refreshLayout()
        flushRaf()
        const secondTransform = currentSlideContent.style.transform

        // Third scale — still the same
        pv.refreshLayout()
        flushRaf()
        const thirdTransform = currentSlideContent.style.transform

        // All three should be identical — scaling is idempotent
        expect(firstTransform).toBe(secondTransform)
        expect(secondTransform).toBe(thirdTransform)
        // The expected scale is 0.5 (640/1280 = 0.5, 360/720 = 0.5)
        expect(firstTransform).toBe('scale(0.5)')

        pv.dispose()
    })

    it('dispose cancels pending animation frame', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})

        // Schedule a refresh — this creates a pending rAF callback
        pv.refreshLayout()
        expect(activeRafCallbacks.size).toBeGreaterThan(0)

        // Dispose before flushing — pending frame should be cancelled
        pv.dispose()

        // After dispose, no callbacks should remain
        expect(activeRafCallbacks.size).toBe(0)

        // refreshLayout on disposed view should be a no-op
        expect(() => pv.refreshLayout()).not.toThrow()
    })

    it('refreshLayout triggers layout recalculation', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})

        // Flush initial rAF
        flushRaf()

        // refreshLayout should not throw and should schedule a new rAF
        expect(() => pv.refreshLayout()).not.toThrow()
        expect(activeRafCallbacks.size).toBeGreaterThan(0)

        // Flush the new rAF
        flushRaf()

        pv.dispose()
    })

    it('dispose prevents further layout updates', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})
        pv.dispose()

        // refreshLayout on disposed view should be a no-op
        expect(() => pv.refreshLayout()).not.toThrow()

        // Container should be empty
        expect(container.children.length).toBe(0)
    })

    it('coalesces multiple rescale requests into one frame', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {}, () => {})

        // Flush initial rAF
        flushRaf()

        // Schedule multiple rescales rapidly
        pv.refreshLayout()
        pv.refreshLayout()
        pv.refreshLayout()

        // Only one rAF callback should be pending (others are cancelled)
        expect(activeRafCallbacks.size).toBe(1)

        pv.dispose()
    })

    it('refreshes the Next preview warning with visibility-only destination changes', () => {
        const hierarchicalSlides: Slide[] = [
            { index: 0, rank: 1, depth: 0, parentIndex: null, reference: '1', markdown: '# Current', renderedMarkdown: '# Current' },
            { index: 1, rank: 2, depth: 1, parentIndex: 0, reference: '1.1', markdown: '## Incomplete', renderedMarkdown: '## Incomplete' },
            { index: 2, rank: 2, depth: 1, parentIndex: 0, reference: '1.2', markdown: '## Overflow', renderedMarkdown: '## Overflow' },
            { index: 3, rank: 1, depth: 0, parentIndex: null, reference: '2', markdown: '# Fitting', renderedMarkdown: '# Fitting' }
        ]
        const hierarchicalRuntime = new PresentationRuntime(4, hierarchicalSlides.map(slide => ({
            parentIndex: slide.parentIndex,
            reference: slide.reference
        })))
        const store = new OverflowResultStore()
        store.report(1, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0, incomplete: true })
        store.report(2, { hasOverflow: true, horizontalOverflow: 0, verticalOverflow: 300, direction: 'vertical' })
        store.report(3, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, hierarchicalRuntime, hierarchicalSlides, renderer, store, () => {}, () => {})
        const nextPreview = container.querySelector<HTMLElement>('.pv-next-preview')!

        expect(nextPreview.textContent).toContain('Could not check')

        hierarchicalRuntime.hideSlide(1)
        expect(hierarchicalRuntime.activeIndex).toBe(0)
        expect(nextPreview.textContent).toContain('Overflow')
        expect(nextPreview.querySelector('.pv-overflow-warning')).not.toBeNull()
        expect(nextPreview.querySelector('.pv-overflow-warning')!.textContent).toContain('Overflow')

        hierarchicalRuntime.showSlide(1)
        expect(nextPreview.querySelector('.pv-overflow-warning')).not.toBeNull()
        expect(nextPreview.querySelector('.pv-overflow-warning')!.textContent).toContain('Could not check')

        hierarchicalRuntime.hideSlide(0)
        expect(nextPreview.textContent).toContain('Fitting')
        expect(nextPreview.querySelector('.pv-overflow-warning')).toBeNull()

        hierarchicalRuntime.showSlide(0)
        expect(nextPreview.querySelector('.pv-overflow-warning')).not.toBeNull()
        expect(nextPreview.querySelector('.pv-overflow-warning')!.textContent).toContain('Could not check')

        hierarchicalRuntime.hideSlide(1)
        expect(nextPreview.textContent).toContain('Overflow')
        expect(nextPreview.querySelector('.pv-overflow-warning')!.textContent).toContain('Overflow')

        hierarchicalRuntime.hideSlide(0)
        expect(nextPreview.textContent).toContain('Fitting')
        expect(nextPreview.querySelector('.pv-overflow-warning')).toBeNull()

        hierarchicalRuntime.showSlide(0)
        expect(nextPreview.textContent).toContain('Overflow')
        expect(nextPreview.querySelector('.pv-overflow-warning')!.textContent).toContain('Overflow')

        hierarchicalRuntime.hideSlide(0)
        hierarchicalRuntime.hideSlide(3)
        expect(nextPreview.textContent).toContain('End of Presentation')
        expect(nextPreview.querySelector('.pv-overflow-warning')).toBeNull()
        expect(hierarchicalRuntime.activeIndex).toBe(0)

        pv.dispose()
        store.dispose()
    })
})
