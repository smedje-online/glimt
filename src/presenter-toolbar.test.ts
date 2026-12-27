/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { PresenterToolbar } from './presenter-toolbar'
import { PresentationRuntime } from './runtime'

// ---------------------------------------------------------------------------
// Navigation button clicks
// ---------------------------------------------------------------------------

describe('PresenterToolbar navigation', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(5)
    })

    it('advances to next slide when Next button is clicked', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        expect(runtime.activeIndex).toBe(0)

        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!
        nextBtn.click()

        expect(runtime.activeIndex).toBe(1)

        toolbar.dispose()
    })

    it('goes to previous slide when Previous button is clicked', () => {
        runtime.goTo(3)
        const toolbar = new PresenterToolbar(container, runtime)

        expect(runtime.activeIndex).toBe(3)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        prevBtn.click()

        expect(runtime.activeIndex).toBe(2)

        toolbar.dispose()
    })

})

// ---------------------------------------------------------------------------
// Disabled states at boundaries
// ---------------------------------------------------------------------------

describe('PresenterToolbar disabled states', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(5)
    })

    it('disables Previous on the first slide', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(true)
        expect(prevBtn.getAttribute('aria-disabled')).toBe('true')

        toolbar.dispose()
    })

    it('disables Next on the last slide', () => {
        runtime.goTo(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!
        expect(nextBtn.disabled).toBe(true)
        expect(nextBtn.getAttribute('aria-disabled')).toBe('true')

        toolbar.dispose()
    })

    it('enables Previous after navigating away from first slide', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(true)

        runtime.goTo(2)
        expect(prevBtn.disabled).toBe(false)
        expect(prevBtn.getAttribute('aria-disabled')).toBeNull()

        toolbar.dispose()
    })

    it('enables Next after navigating away from last slide', () => {
        runtime.goTo(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!
        expect(nextBtn.disabled).toBe(true)

        runtime.goTo(3)
        expect(nextBtn.disabled).toBe(false)
        expect(nextBtn.getAttribute('aria-disabled')).toBeNull()

        toolbar.dispose()
    })

    it('disables both Previous and Next in a single-slide presentation', () => {
        const singleRuntime = new PresentationRuntime(1)
        const toolbar = new PresenterToolbar(container, singleRuntime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        expect(prevBtn.disabled).toBe(true)
        expect(nextBtn.disabled).toBe(true)

        toolbar.dispose()
    })
})

// ---------------------------------------------------------------------------
// Placeholder buttons
// ---------------------------------------------------------------------------

describe('PresenterToolbar placeholder buttons', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(3)
    })

    it('renders Overview button — enabled by PresenterView after wiring', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        // The toolbar creates the Overview button in a disabled/placeholder state.
        // PresenterView enables it by removing the disabled attribute and class.
        // This test verifies the toolbar's initial state before PresenterView wires it.
        const overviewBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-overview')!
        expect(overviewBtn).not.toBeNull()

        toolbar.dispose()
    })

    it('renders Open Audience View button in disabled state — enabled by PresenterView after wiring', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        // The toolbar creates the button in a disabled/placeholder state.
        // PresenterView enables it by removing the disabled attribute and class.
        // This test verifies the toolbar's initial state before PresenterView wires it.
        const audienceBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
        expect(audienceBtn.disabled).toBe(true)
        expect(audienceBtn.classList.contains('pv-toolbar-btn-disabled')).toBe(true)
        expect(audienceBtn.getAttribute('aria-label')).toBe('Open Audience View')
        expect(audienceBtn.title).toBe('Open Audience View')

        toolbar.dispose()
    })

    it('renders secondary actions menu button in disabled state', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const moreBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-more')!
        expect(moreBtn.disabled).toBe(true)
        expect(moreBtn.classList.contains('pv-toolbar-btn-disabled')).toBe(true)

        toolbar.dispose()
    })
})

// ---------------------------------------------------------------------------
// Toolbar structure and accessibility
// ---------------------------------------------------------------------------

describe('PresenterToolbar structure', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(3)
    })

    it('creates a nav element with role=toolbar', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const nav = container.querySelector<HTMLElement>('#presenter-toolbar')!
        expect(nav.tagName.toLowerCase()).toBe('nav')
        expect(nav.getAttribute('role')).toBe('toolbar')
        expect(nav.getAttribute('aria-label')).toBe('Presentation controls')

        toolbar.dispose()
    })

    it('all navigation buttons have semantic button elements', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        expect(prevBtn.tagName.toLowerCase()).toBe('button')
        expect(nextBtn.tagName.toLowerCase()).toBe('button')
        expect(prevBtn.getAttribute('type')).toBe('button')
        expect(nextBtn.getAttribute('type')).toBe('button')

        toolbar.dispose()
    })

    it('buttons have accessible labels', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        expect(prevBtn.getAttribute('aria-label')).toBe('Previous slide')
        expect(nextBtn.getAttribute('aria-label')).toBe('Next slide')

        toolbar.dispose()
    })
})

// ---------------------------------------------------------------------------
// Disposal
// ---------------------------------------------------------------------------

describe('PresenterToolbar disposal', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(3)
    })

    it('removes toolbar from DOM on dispose', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        expect(container.querySelector('#presenter-toolbar')).not.toBeNull()

        toolbar.dispose()

        expect(container.querySelector('#presenter-toolbar')).toBeNull()
    })

    it('unsubscribes from runtime on dispose', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(true)  // first slide, Previous disabled

        runtime.next()
        expect(prevBtn.disabled).toBe(false)  // moved to slide 2, Previous enabled

        // Dispose the toolbar — subscription should be removed
        toolbar.dispose()

        // Toolbar is removed from DOM
        expect(container.querySelector('#presenter-toolbar')).toBeNull()

        // The button reference is still held in this test (closure), but the toolbar's
        // updateFromRuntime() should no longer be called. Since the disposed flag guards
        // against updates, the button state remains frozen at its pre-dispose value.
        // Navigate again — Previous was enabled (disabled=false) before dispose.
        runtime.previous()  // goes back to slide 1

        // If the subscription were still active, the button would update to disabled=true.
        // After dispose, the disposed flag prevents the update, so it stays disabled=false.
        expect(prevBtn.disabled).toBe(false)

        // Confirm the runtime itself is still functional via an external subscription
        let externalFired = false
        const externalUnsub = runtime.subscribe(() => {
            externalFired = true
        })
        runtime.next()
        expect(externalFired).toBe(true)
        externalUnsub()
    })

    it('dispose is idempotent', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        expect(() => {
            toolbar.dispose()
            toolbar.dispose()
            toolbar.dispose()
        }).not.toThrow()
    })

    it('does not throw when runtime navigates after dispose', () => {
        const toolbar = new PresenterToolbar(container, runtime)
        toolbar.dispose()

        // Toolbar is removed from DOM; runtime navigation should not throw
        expect(() => runtime.goTo(2)).not.toThrow()
        expect(() => runtime.next()).not.toThrow()
        expect(() => runtime.previous()).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// Runtime subscription — toolbar reacts to external navigation
// ---------------------------------------------------------------------------

describe('PresenterToolbar runtime subscription', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(5)
    })

    it('toolbar updates when runtime changes externally', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        // Initial state: slide 1 of 5, Previous disabled
        expect(prevBtn.disabled).toBe(true)
        expect(nextBtn.disabled).toBe(false)

        // Navigate via runtime (simulating keyboard or sync)
        runtime.goTo(4)

        expect(prevBtn.disabled).toBe(false)
        expect(nextBtn.disabled).toBe(true)

        toolbar.dispose()
    })

    it('toolbar updates when runtime.next() is called', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(true)  // first slide

        runtime.next()

        expect(prevBtn.disabled).toBe(false)  // moved to slide 2

        toolbar.dispose()
    })

    it('toolbar updates when runtime.previous() is called', () => {
        runtime.goTo(1)
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(false)  // slide 2 (index 1), Previous enabled

        runtime.previous()

        expect(prevBtn.disabled).toBe(true)  // moved to slide 1 (index 0), Previous disabled

        toolbar.dispose()
    })
})

// ---------------------------------------------------------------------------
// Visibility-aware button states
// ---------------------------------------------------------------------------

describe('PresenterToolbar visibility-aware button states', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(5)
    })

    it('disables Next when all forward slides are hidden', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!
        expect(nextBtn.disabled).toBe(false)

        // Hide all slides after the current one
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        runtime.hideSlide(4)

        expect(nextBtn.disabled).toBe(true)
        expect(nextBtn.getAttribute('aria-disabled')).toBe('true')

        toolbar.dispose()
    })

    it('disables Previous when all backward slides are hidden', () => {
        runtime.goTo(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        expect(prevBtn.disabled).toBe(false)

        // Hide all slides before the current one
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)

        expect(prevBtn.disabled).toBe(true)
        expect(prevBtn.getAttribute('aria-disabled')).toBe('true')

        toolbar.dispose()
    })

    it('enables Next when a hidden forward slide is shown', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        runtime.hideSlide(4)
        expect(nextBtn.disabled).toBe(true)

        // Show one forward slide
        runtime.showSlide(3)
        expect(nextBtn.disabled).toBe(false)

        toolbar.dispose()
    })

    it('enables Previous when a hidden backward slide is shown', () => {
        runtime.goTo(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        expect(prevBtn.disabled).toBe(true)

        // Show one backward slide
        runtime.showSlide(1)
        expect(prevBtn.disabled).toBe(false)

        toolbar.dispose()
    })

    it('disables navigation when no visible destination remains, including all-hidden state', () => {
        runtime.goTo(2)
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        // Hide the slides before and after the current slide.
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(3)
        runtime.hideSlide(4)

        expect(prevBtn.disabled).toBe(true)
        expect(nextBtn.disabled).toBe(true)

        expect(runtime.hideSlide(2)).toBe(true)
        expect(runtime.activeIndex).toBe(2)
        expect(prevBtn.disabled).toBe(true)
        expect(nextBtn.disabled).toBe(true)

        toolbar.dispose()
    })

    it('button states update after navigation past hidden slides', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const prevBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-prev')!
        const nextBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-next')!

        // Hide slides 1 and 2
        runtime.hideSlide(1)
        runtime.hideSlide(2)

        // Navigate to slide 3 (index 3)
        runtime.next()
        expect(runtime.activeIndex).toBe(3)

        // Previous should be enabled (slide 0 is visible backward)
        expect(prevBtn.disabled).toBe(false)
        // Next should be enabled (slide 4 is visible forward)
        expect(nextBtn.disabled).toBe(false)

        toolbar.dispose()
    })
})

// ---------------------------------------------------------------------------
// Visibility toggle button
// ---------------------------------------------------------------------------

describe('PresenterToolbar visibility toggle button', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        runtime = new PresentationRuntime(5)
    })

    it('renders the visibility toggle button', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn).not.toBeNull()
        expect(visBtn.tagName.toLowerCase()).toBe('button')

        toolbar.dispose()
    })

    it('shows eye-off icon when current slide is visible', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn.getAttribute('aria-label')).toBe('Hide slide')
        expect(visBtn.title).toBe('Hide slide')

        // eye-off icon contains a <line> element
        const svg = visBtn.querySelector('svg')!
        expect(svg.querySelector('line')).not.toBeNull()

        toolbar.dispose()
    })

    it('hides current slide when clicked', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(runtime.isSlideHidden(0)).toBe(false)

        visBtn.click()

        expect(runtime.isSlideHidden(0)).toBe(true)

        toolbar.dispose()
    })

    it('shows eye icon when current slide is hidden', () => {
        runtime.hideSlide(0)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn.getAttribute('aria-label')).toBe('Show slide')
        expect(visBtn.title).toBe('Show slide')

        // eye icon contains a <circle> element
        const svg = visBtn.querySelector('svg')!
        expect(svg.querySelector('circle')).not.toBeNull()

        toolbar.dispose()
    })

    it('shows current slide when clicked while hidden', () => {
        runtime.hideSlide(0)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(runtime.isSlideHidden(0)).toBe(true)

        visBtn.click()

        expect(runtime.isSlideHidden(0)).toBe(false)

        toolbar.dispose()
    })

    it('keeps the visibility button enabled for the last visible slide', () => {
        // Hide all slides except slide 0
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        runtime.hideSlide(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn.disabled).toBe(false)
        expect(visBtn.getAttribute('aria-disabled')).toBeNull()
        expect(visBtn.title).toBe('Hide slide')

        visBtn.click()
        expect(runtime.hiddenIndices).toEqual([0, 1, 2, 3, 4])
        expect(visBtn.disabled).toBe(false)
        expect(visBtn.getAttribute('aria-label')).toBe('Show slide')

        toolbar.dispose()
    })

    it('keeps the visibility button enabled when another slide is shown', () => {
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)
        runtime.hideSlide(4)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn.disabled).toBe(false)

        // Show another slide
        runtime.showSlide(2)

        expect(visBtn.disabled).toBe(false)
        expect(visBtn.getAttribute('aria-disabled')).toBeNull()

        toolbar.dispose()
    })

    it('updates icon when navigating to a hidden slide', () => {
        runtime.hideSlide(1)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        expect(visBtn.getAttribute('aria-label')).toBe('Hide slide')

        // Navigate to the hidden slide via applyState
        runtime.applyState([1], 1)

        expect(visBtn.getAttribute('aria-label')).toBe('Show slide')

        toolbar.dispose()
    })

    it('does not change activeIndex when hiding current slide', () => {
        runtime.goTo(2)
        const toolbar = new PresenterToolbar(container, runtime)

        const visBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-visibility')!
        visBtn.click()

        expect(runtime.activeIndex).toBe(2)
        expect(runtime.isSlideHidden(2)).toBe(true)

        toolbar.dispose()
    })

    it('button is positioned between Next and separator', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const nav = container.querySelector<HTMLElement>('#presenter-toolbar')!
        const children = Array.from(nav.children)

        const nextIdx = children.findIndex(c => c.id === 'pv-toolbar-next')
        const visIdx = children.findIndex(c => c.id === 'pv-toolbar-visibility')
        const sepIdx = children.findIndex(c => c.classList.contains('pv-toolbar-separator'))

        expect(visIdx).toBe(nextIdx + 1)
        expect(sepIdx).toBe(visIdx + 1)

        toolbar.dispose()
    })

    it('disposes visibility button subscriptions', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        toolbar.dispose()

        // Toolbar removed from DOM
        expect(container.querySelector('#presenter-toolbar')).toBeNull()

        // Runtime changes should not throw
        expect(() => {
            runtime.hideSlide(0)
            runtime.next()
        }).not.toThrow()
    })
})
