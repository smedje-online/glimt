/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    ConsoleOverflowReporter,
    MultiReporter,
    OverflowResultStore,
    OverflowChecker,
} from './overflow'
import type { OverflowReporter, OverflowResult } from './overflow'
import {
    PresenterView
} from './presenter-view'
import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import type { SlideRenderer } from './renderer'

// ---------------------------------------------------------------------------
// OverflowResultStore — storage and retrieval
// ---------------------------------------------------------------------------

describe('OverflowResultStore', () => {
    let store: OverflowResultStore

    beforeEach(() => {
        store = new OverflowResultStore()
    })

    it('stores and retrieves a result by slide index', () => {
        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        }
        store.report(0, result)

        expect(store.getResult(0)).toBe(result)
    })

    it('returns undefined for a slide that has not been checked', () => {
        expect(store.getResult(0)).toBeUndefined()
    })

    it('distinguishes between no overflow and not yet checked', () => {
        const noOverflow: OverflowResult = {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }
        store.report(0, noOverflow)

        // Slide 0 has been checked — result exists
        expect(store.hasResult(0)).toBe(true)
        expect(store.getResult(0)).toBe(noOverflow)

        // Slide 1 has not been checked
        expect(store.hasResult(1)).toBe(false)
        expect(store.getResult(1)).toBeUndefined()
    })

    it('updates the result when report is called again for the same slide', () => {
        const first: OverflowResult = {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        }
        const second: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        }

        store.report(0, first)
        store.report(0, second)

        expect(store.getResult(0)).toBe(second)
    })

    it('clears all stored results', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        store.clear()

        expect(store.hasResult(0)).toBe(false)
        expect(store.hasResult(1)).toBe(false)
    })

    it('dispose clears results and subscribers', () => {
        let called = false
        store.subscribe(() => { called = true })

        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        expect(called).toBe(true)

        store.dispose()

        // After dispose, results are cleared
        expect(store.hasResult(0)).toBe(false)

        // Subscribers are cleared — no more notifications
        called = false
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        expect(called).toBe(false)
    })
})

// ---------------------------------------------------------------------------
// OverflowResultStore — subscription notifications
// ---------------------------------------------------------------------------

describe('OverflowResultStore subscriptions', () => {
    let store: OverflowResultStore

    beforeEach(() => {
        store = new OverflowResultStore()
    })

    it('notifies subscribers when a result is reported', () => {
        const results: Array<{ index: number; result: OverflowResult }> = []
        store.subscribe((index, result) => {
            results.push({ index, result })
        })

        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 20,
        }
        store.report(2, result)

        expect(results.length).toBe(1)
        expect(results[0].index).toBe(2)
        expect(results[0].result).toBe(result)
    })

    it('notifies multiple subscribers', () => {
        const a: number[] = []
        const b: number[] = []

        store.subscribe((index) => a.push(index))
        store.subscribe((index) => b.push(index))

        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 10,
            verticalOverflow: 0,
        })

        expect(a).toEqual([0, 1])
        expect(b).toEqual([0, 1])
    })

    it('unsubscribe stops notifications', () => {
        const called: number[] = []
        const unsubscribe = store.subscribe((index) => called.push(index))

        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        unsubscribe()
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        expect(called).toEqual([0])
    })

    it('does not notify after dispose', () => {
        const called: number[] = []
        store.subscribe((index) => called.push(index))
        store.dispose()

        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        expect(called.length).toBe(0)
    })
})

// ---------------------------------------------------------------------------
// MultiReporter
// ---------------------------------------------------------------------------

describe('MultiReporter', () => {
    it('forwards results to all reporters', () => {
        const a: Array<{ index: number; result: OverflowResult }> = []
        const b: Array<{ index: number; result: OverflowResult }> = []

        const reporterA: OverflowReporter = {
            report(index, result) { a.push({ index, result }) },
        }
        const reporterB: OverflowReporter = {
            report(index, result) { b.push({ index, result }) },
        }

        const multi = new MultiReporter(reporterA, reporterB)
        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'both',
            horizontalOverflow: 10,
            verticalOverflow: 20,
        }
        multi.report(3, result)

        expect(a.length).toBe(1)
        expect(a[0].index).toBe(3)
        expect(b.length).toBe(1)
        expect(b[0].index).toBe(3)
    })

    it('works with a single reporter', () => {
        const results: OverflowResult[] = []
        const reporter: OverflowReporter = {
            report(_index, result) { results.push(result) },
        }

        const multi = new MultiReporter(reporter)
        multi.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        expect(results.length).toBe(1)
    })

    it('works with OverflowResultStore as a reporter', () => {
        const store = new OverflowResultStore()
        const multi = new MultiReporter(store)

        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 42,
            verticalOverflow: 0,
        }
        multi.report(5, result)

        expect(store.getResult(5)).toBe(result)
    })

    it('works with ConsoleOverflowReporter and OverflowResultStore together', () => {
        const warnCalls: string[] = []
        vi.spyOn(console, 'warn').mockImplementation((msg: string) => {
            warnCalls.push(msg)
        })

        const store = new OverflowResultStore()
        const consoleReporter = new ConsoleOverflowReporter()
        const multi = new MultiReporter(consoleReporter, store)

        const result: OverflowResult = {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        }
        multi.report(0, result)

        // Console should have been warned
        expect(warnCalls.length).toBe(1)
        expect(warnCalls[0]).toContain('Slide 1')

        // Store should have the result
        expect(store.getResult(0)).toBe(result)

        vi.restoreAllMocks()
    })
})

// ---------------------------------------------------------------------------
// OverflowChecker with MultiReporter
// ---------------------------------------------------------------------------

describe('OverflowChecker with MultiReporter', () => {
    let store: OverflowResultStore
    let reportedResults: Array<{ slideIndex: number; result: OverflowResult }>

    beforeEach(() => {
        store = new OverflowResultStore()
        reportedResults = []
        vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('sends results to both console and store', async () => {
        const customReporter: OverflowReporter = {
            report(index, result) {
                reportedResults.push({ slideIndex: index, result })
            },
        }
        const multi = new MultiReporter(new ConsoleOverflowReporter(), store, customReporter)
        const checker = new OverflowChecker(multi)

        await checker.checkSlide('<p>content</p>', 0)

        // Custom reporter should have received the result
        expect(reportedResults.length).toBe(1)
        expect(reportedResults[0].slideIndex).toBe(0)

        // Store should have the result
        expect(store.hasResult(0)).toBe(true)

        checker.dispose()
    })
})

// ---------------------------------------------------------------------------
// PresenterView overflow warnings
// ---------------------------------------------------------------------------

describe('PresenterView overflow warnings', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let store: OverflowResultStore
    // Track active rAF callbacks
    let activeRafCallbacks: Map<number, () => void>
    let rafIdCounter: number

    beforeEach(() => {
        activeRafCallbacks = new Map()
        rafIdCounter = 0

        class MockResizeObserver {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        ;(globalThis as any).ResizeObserver = MockResizeObserver

        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
            (cb: FrameRequestCallback) => {
                const id = ++rafIdCounter
                activeRafCallbacks.set(id, () => cb(0))
                return id
            }
        )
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
            { index: 2, markdown: '# Slide 3', renderedMarkdown: '# Slide 3' },
        ]
        renderer = {
            render(md: string): string {
                return `<h1>${md.replace(/[#\n]/g, '')}</h1>`
            }
        }
        runtime = new PresentationRuntime(slides.length)
        store = new OverflowResultStore()
    })

    function flushRaf(): void {
        const callbacks = [...activeRafCallbacks.values()]
        activeRafCallbacks.clear()
        for (const cb of callbacks) {
            cb()
        }
    }

    it('shows no warning when no overflow results are available', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warnings = presenterView.querySelectorAll('.pv-overflow-warning')
        expect(warnings.length).toBe(0)

        pv.dispose()
    })

    it('shows no warning for a slide with no overflow', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warnings = presenterView.querySelectorAll('.pv-overflow-warning')
        expect(warnings.length).toBe(0)

        pv.dispose()
    })

    it('shows warning for current slide with horizontal overflow', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentWarnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(currentWarnings.length).toBe(1)
        expect(currentWarnings[0].textContent).toContain('50px H')

        pv.dispose()
    })

    it('shows warning for current slide with vertical overflow', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentWarnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(currentWarnings.length).toBe(1)
        expect(currentWarnings[0].textContent).toContain('30px V')

        pv.dispose()
    })

    it('shows warning for current slide with both-direction overflow', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'both',
            horizontalOverflow: 40,
            verticalOverflow: 25,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentWarnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(currentWarnings.length).toBe(1)
        expect(currentWarnings[0].textContent).toContain('40px H')
        expect(currentWarnings[0].textContent).toContain('25px V')

        pv.dispose()
    })

    it('shows warning for next slide with overflow', () => {
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 60,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const nextWarnings = presenterView.querySelectorAll('.pv-next-preview .pv-overflow-warning')
        expect(nextWarnings.length).toBe(1)
        expect(nextWarnings[0].textContent).toContain('60px H')

        pv.dispose()
    })

    it('shows warnings for both current and next slide', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const currentWarnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        const nextWarnings = presenterView.querySelectorAll('.pv-next-preview .pv-overflow-warning')

        expect(currentWarnings.length).toBe(1)
        expect(nextWarnings.length).toBe(1)

        pv.dispose()
    })

    it('updates warnings after navigation', () => {
        // Slide 0 has no overflow, slide 1 has overflow
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        // Initially: current=slide 0 (no warning), next=slide 1 (warning)
        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        expect(presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning').length).toBe(0)
        expect(presenterView.querySelectorAll('.pv-next-preview .pv-overflow-warning').length).toBe(1)

        // Navigate to slide 1
        runtime.next()
        flushRaf()

        // Now: current=slide 1 (warning), next=slide 2 (no result yet, no warning)
        expect(presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning').length).toBe(1)
        expect(presenterView.querySelectorAll('.pv-next-preview .pv-overflow-warning').length).toBe(0)

        pv.dispose()
    })

    it('updates warnings when overflow results arrive asynchronously', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!

        // No warnings initially
        expect(presenterView.querySelectorAll('.pv-overflow-warning').length).toBe(0)

        // Simulate async overflow result arriving for current slide
        store.report(0, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 20,
        })

        // Warning should appear without navigation
        const warnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(warnings.length).toBe(1)
        expect(warnings[0].textContent).toContain('20px V')

        pv.dispose()
    })

    it('does not show warning for next slide when at end of presentation', () => {
        // Navigate to last slide
        runtime.goTo(2)

        store.report(2, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        // Current slide should have warning
        expect(presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning').length).toBe(1)
        // Next slide panel shows "End of Presentation" — no warning
        expect(presenterView.querySelectorAll('.pv-next-preview .pv-overflow-warning').length).toBe(0)

        pv.dispose()
    })

    it('shows incomplete current and next badges, then clears the badge without a next destination', () => {
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        let nextWarning = presenterView.querySelector<HTMLElement>('.pv-next-preview .pv-overflow-warning')
        expect(nextWarning).not.toBeNull()
        expect(nextWarning?.classList.contains('pv-overflow-incomplete')).toBe(true)
        expect(nextWarning?.getAttribute('aria-label')).toBe('Slide overflow could not be checked')

        runtime.goTo(1)
        flushRaf()
        const currentWarning = presenterView.querySelector<HTMLElement>('.pv-current-preview .pv-overflow-warning')
        expect(currentWarning?.classList.contains('pv-overflow-incomplete')).toBe(true)

        runtime.goTo(2)
        flushRaf()
        nextWarning = presenterView.querySelector<HTMLElement>('.pv-next-preview .pv-overflow-warning')
        expect(nextWarning).toBeNull()
        expect(presenterView.querySelector('.pv-next-preview .pv-end-placeholder')?.textContent).toBe('End of Presentation')

        pv.dispose()
    })

    it('dispose cleans up overflow subscription', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()
        pv.dispose()

        // After dispose, reporting new results should not cause errors
        expect(() => {
            store.report(0, {
                hasOverflow: true,
                direction: 'horizontal',
                horizontalOverflow: 50,
                verticalOverflow: 0,
            })
        }).not.toThrow()

        // Container should be empty
        expect(container.children.length).toBe(0)
    })

    it('works without OverflowResultStore (backwards compatibility)', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {})
        flushRaf()

        // Should not throw
        expect(() => pv.dispose()).not.toThrow()
    })

    it('warning element has correct accessibility attributes', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warning = presenterView.querySelector<HTMLElement>('.pv-current-preview .pv-overflow-warning')!

        expect(warning.getAttribute('role')).toBe('alert')
        expect(warning.getAttribute('aria-label')).toContain('horizontal')

        pv.dispose()
    })

    it('shows incomplete indicator for a slide that could not be checked', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(warnings.length).toBe(1)
        expect(warnings[0].textContent).toContain('Could not check')
        expect(warnings[0].classList.contains('pv-overflow-incomplete')).toBe(true)

        pv.dispose()
    })

    it('does not show incomplete indicator for a slide with no overflow', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warnings = presenterView.querySelectorAll('.pv-current-preview .pv-overflow-warning')
        expect(warnings.length).toBe(0)

        pv.dispose()
    })

    it('remounting PresenterView re-subscribes correctly', () => {
        const pv1 = new PresenterView(container, runtime, slides, renderer, store, () => {})
        flushRaf()
        pv1.dispose()

        // Create a new PresenterView in the same container
        const pv2 = new PresenterView(container, runtime, slides, renderer, store, () => {})
        flushRaf()

        store.report(0, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 15,
        })

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const warnings = presenterView.querySelectorAll('.pv-overflow-warning')
        expect(warnings.length).toBe(1)

        pv2.dispose()
    })
})

// ---------------------------------------------------------------------------
// OverflowResultStore — global summary methods
// ---------------------------------------------------------------------------

describe('OverflowResultStore global summary', () => {
    let store: OverflowResultStore

    beforeEach(() => {
        store = new OverflowResultStore()
    })

    it('returns 0 overflow count when empty', () => {
        expect(store.getOverflowCount()).toBe(0)
    })

    it('returns correct overflow count', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        store.report(2, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        })

        expect(store.getOverflowCount()).toBe(2)
    })

    it('returns total checked count', () => {
        expect(store.getTotalChecked()).toBe(0)

        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        expect(store.getTotalChecked()).toBe(1)

        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 10,
            verticalOverflow: 0,
        })
        expect(store.getTotalChecked()).toBe(2)
    })

    it('hasPendingResults returns true when not all slides checked', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        expect(store.hasPendingResults(3)).toBe(true)
        expect(store.hasPendingResults(1)).toBe(false)
    })

    it('hasPendingResults returns false when all slides checked', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        expect(store.hasPendingResults(2)).toBe(false)
    })

    it('clear resets all summary methods', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.clear()

        expect(store.getOverflowCount()).toBe(0)
        expect(store.getTotalChecked()).toBe(0)
        expect(store.hasPendingResults(1)).toBe(true)
    })

    it('getIncompleteCount returns 0 when empty', () => {
        expect(store.getIncompleteCount()).toBe(0)
    })

    it('getIncompleteCount counts only incomplete results', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })
        store.report(2, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })
        store.report(3, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        expect(store.getIncompleteCount()).toBe(2)
    })

    it('getOverflowCount excludes incomplete results', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        // Incomplete results should not be counted as overflow
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        expect(store.getOverflowCount()).toBe(1)
        expect(store.getTotalChecked()).toBe(2)
    })

    it('incomplete results are distinguishable from no-overflow results', () => {
        const noOverflow: OverflowResult = {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        }
        const incomplete: OverflowResult = {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        }

        store.report(0, noOverflow)
        store.report(1, incomplete)

        // Both are stored
        expect(store.hasResult(0)).toBe(true)
        expect(store.hasResult(1)).toBe(true)

        // No overflow slide
        expect(store.getResult(0)!.hasOverflow).toBe(false)
        expect(store.getResult(0)!.incomplete).toBeUndefined()

        // Incomplete slide
        expect(store.getResult(1)!.incomplete).toBe(true)

        // Counts are correct
        expect(store.getOverflowCount()).toBe(0)
        expect(store.getIncompleteCount()).toBe(1)
        expect(store.getTotalChecked()).toBe(2)
    })
})

// ---------------------------------------------------------------------------
// PresenterView — global overflow summary
// ---------------------------------------------------------------------------

describe('PresenterView global overflow summary', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let store: OverflowResultStore
    // Track active rAF callbacks
    let activeRafCallbacks: Map<number, () => void>
    let rafIdCounter: number

    beforeEach(() => {
        activeRafCallbacks = new Map()
        rafIdCounter = 0

        class MockResizeObserver {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        ;(globalThis as any).ResizeObserver = MockResizeObserver

        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
            (cb: FrameRequestCallback) => {
                const id = ++rafIdCounter
                activeRafCallbacks.set(id, () => cb(0))
                return id
            }
        )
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
            { index: 2, markdown: '# Slide 3', renderedMarkdown: '# Slide 3' },
        ]
        renderer = {
            render(md: string): string {
                return `<h1>${md.replace(/[#\n]/g, '')}</h1>`
            }
        }
        runtime = new PresentationRuntime(slides.length)
        store = new OverflowResultStore()
    })

    function flushRaf(): void {
        const callbacks = [...activeRafCallbacks.values()]
        activeRafCallbacks.clear()
        for (const cb of callbacks) {
            cb()
        }
    }

    it('shows no global warning when all slides have been checked and none overflow', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('none')

        pv.dispose()
    })

    it('shows global warning when a later slide has overflow even while current slide fits', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(2, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toContain('1 slide with overflow')

        pv.dispose()
    })

    it('shows correct count when multiple slides overflow', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(2, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.textContent).toContain('2 slides with overflow')

        pv.dispose()
    })

    it('count updates when results arrive asynchronously', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!

        // Initially shows pending
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toContain('Checking slides')

        // First result arrives — no overflow, but still pending
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toContain('…')

        // Second result arrives — overflow detected
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        expect(summary.textContent).toContain('1 slide with overflow')
        expect(summary.textContent).toContain('…')

        // Last result arrives — no overflow, all done
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        expect(summary.textContent).toContain('1 slide with overflow')
        expect(summary.textContent).not.toContain('…')

        pv.dispose()
    })

    it('shows pending state before all slides have been checked', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toBe('Checking slides…')

        pv.dispose()
    })

    it('summary remains correct during navigation', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(2, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 30,
        })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.textContent).toContain('2 slides with overflow')

        // Navigate — summary should remain unchanged
        runtime.next()
        flushRaf()
        expect(summary.textContent).toContain('2 slides with overflow')

        runtime.next()
        flushRaf()
        expect(summary.textContent).toContain('2 slides with overflow')

        pv.dispose()
    })

    it('summary survives PresenterView disposal and remounting', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv1 = new PresenterView(container, runtime, slides, renderer, store, () => {})
        flushRaf()
        pv1.dispose()

        // Remount
        const pv2 = new PresenterView(container, runtime, slides, renderer, store, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.textContent).toContain('1 slide with overflow')

        pv2.dispose()
    })

    it('works without OverflowResultStore (backwards compatibility)', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, null, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        // Should be hidden when no store
        expect(summary.style.display).toBe('none')

        pv.dispose()
    })

    it('shows pending status without warning when some slides checked with no overflow', () => {
        // Some slides have been checked with no overflow, others are still pending
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        // Slide 2 has not been checked yet

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toBe('Checking slides…')
        // Should not show a badge style during pending state
        expect(summary.classList.contains('pv-overflow-badge')).toBe(false)
        expect(summary.textContent).not.toContain('0')

        pv.dispose()
    })

    it('transition from pending to overflow count when overflow is detected later', () => {
        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!

        // Initially pending
        expect(summary.textContent).toBe('Checking slides…')

        // First slide checked — no overflow, still pending — no badge
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        expect(summary.textContent).toBe('Checking slides…')
        expect(summary.classList.contains('pv-overflow-badge')).toBe(false)

        // Second slide checked — overflow detected, still pending
        store.report(1, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        expect(summary.textContent).toContain('1 slide with overflow')
        expect(summary.textContent).toContain('…')
        expect(summary.classList.contains('pv-overflow-badge')).toBe(true)

        // Last slide checked — no overflow, all done — badge still present
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        expect(summary.textContent).toContain('1 slide with overflow')
        expect(summary.textContent).not.toContain('…')
        expect(summary.classList.contains('pv-overflow-badge')).toBe(true)

        pv.dispose()
    })

    it('shows incomplete count in global summary', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toContain('1 slide incomplete')
        expect(summary.classList.contains('pv-overflow-badge')).toBe(true)

        pv.dispose()
    })

    it('shows both overflow and incomplete counts in global summary', () => {
        store.report(0, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 50,
            verticalOverflow: 0,
        })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).toContain('1 slide with overflow')
        expect(summary.textContent).toContain('1 slide incomplete')

        pv.dispose()
    })

    it('does not show false all-clear when a slide could not be checked', () => {
        // All slides checked: one fits, one incomplete
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!

        // Summary should NOT be hidden — incomplete results are visible
        expect(summary.style.display).toBe('block')
        expect(summary.textContent).not.toBe('')

        pv.dispose()
    })

    it('hides summary when all slides checked with no overflow and no incomplete', () => {
        store.report(0, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(1, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        store.report(2, { hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })

        const pv = new PresenterView(container, runtime, slides, renderer, store, () => {}, () => {})
        flushRaf()

        const presenterView = container.querySelector<HTMLElement>('#presenter-view')!
        const summary = presenterView.querySelector<HTMLElement>('.pv-overflow-summary')!
        expect(summary.style.display).toBe('none')

        pv.dispose()
    })
})
