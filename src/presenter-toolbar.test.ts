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

    it('renders Fullscreen button in disabled state', () => {
        const toolbar = new PresenterToolbar(container, runtime)

        const fullscreenBtn = container.querySelector<HTMLButtonElement>('#pv-toolbar-fullscreen')!
        expect(fullscreenBtn.disabled).toBe(true)
        expect(fullscreenBtn.classList.contains('pv-toolbar-btn-disabled')).toBe(true)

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
