/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudienceView } from './audience-view'
import { PresentationRuntime } from './runtime'

// ---------------------------------------------------------------------------
// AudienceView scaling behavior
// ---------------------------------------------------------------------------

describe('AudienceView scaling', () => {
    let container: HTMLElement
    let slideContainer: HTMLElement
    let statusElement: HTMLElement
    let runtime: PresentationRuntime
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

        // Build the DOM structure that main.ts creates
        container = document.createElement('div')
        container.id = 'app'
        container.innerHTML = `
          <main id="presentation">
            <div id="slides">
              <section class="glimt-slide" hidden><h1>Slide 1</h1></section>
              <section class="glimt-slide" hidden><h1>Slide 2</h1></section>
              <section class="glimt-slide" hidden><h1>Slide 3</h1></section>
            </div>
          </main>
          <div id="status"></div>
        `
        document.body.appendChild(container)

        slideContainer = document.querySelector<HTMLElement>('#slides')!
        statusElement = document.querySelector<HTMLElement>('#status')!

        // Mock container dimensions
        Object.defineProperty(slideContainer, 'offsetWidth', { value: 1280, configurable: true })
        Object.defineProperty(slideContainer, 'offsetHeight', { value: 720, configurable: true })

        runtime = new PresentationRuntime(3)
    })

    afterEach(() => {
        vi.restoreAllMocks()
        document.body.innerHTML = ''
    })

    /** Flush all active rAF callbacks, clearing the map. */
    function flushRaf(): void {
        const callbacks = [...activeRafCallbacks.values()]
        activeRafCallbacks.clear()
        for (const cb of callbacks) {
            cb()
        }
    }

    it('renders the active slide and hides others', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')

        expect(slides[0].hidden).toBe(false)
        expect(slides[0].classList.contains('is-active')).toBe(true)
        expect(slides[1].hidden).toBe(true)
        expect(slides[2].hidden).toBe(true)

        view.dispose()
    })

    it('updates status text with slide counter', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        expect(statusElement.textContent).toBe('1 / 3')

        runtime.next()
        flushRaf()
        expect(statusElement.textContent).toBe('2 / 3')

        view.dispose()
    })

    it('scales slide to fit container at 1:1 when dimensions match', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')
        // Container is 1280x720, slide is 1280x720, so scale should be 1
        expect(slides[0].style.transform).toBe('scale(1)')

        view.dispose()
    })

    it('scales slide down when container is smaller', () => {
        // Set container to 640x360 (half of 1280x720)
        Object.defineProperty(slideContainer, 'offsetWidth', { value: 640, configurable: true })
        Object.defineProperty(slideContainer, 'offsetHeight', { value: 360, configurable: true })

        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')
        expect(slides[0].style.transform).toBe('scale(0.5)')

        view.dispose()
    })

    it('uses the smaller scale factor when aspect ratio differs', () => {
        // Container is narrower than 16:9 — width limits scaling
        Object.defineProperty(slideContainer, 'offsetWidth', { value: 500, configurable: true })
        Object.defineProperty(slideContainer, 'offsetHeight', { value: 720, configurable: true })

        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')
        // scaleX = 500/1280 = 0.390625, scaleY = 720/720 = 1
        // min(0.390625, 1) = 0.390625
        expect(slides[0].style.transform).toBe('scale(0.390625)')

        view.dispose()
    })

    it('does not scale when container dimensions are zero', () => {
        Object.defineProperty(slideContainer, 'offsetWidth', { value: 0, configurable: true })
        Object.defineProperty(slideContainer, 'offsetHeight', { value: 0, configurable: true })

        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')
        expect(slides[0].style.transform).toBe('')

        view.dispose()
    })

    it('rescales when navigating to a different slide', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        const slides = slideContainer.querySelectorAll<HTMLElement>('.glimt-slide')
        expect(slides[0].style.transform).toBe('scale(1)')

        // Navigate to slide 2
        runtime.next()
        flushRaf()

        // Active slide should be slide 1 (index 1)
        expect(slides[1].hidden).toBe(false)
        expect(slides[1].classList.contains('is-active')).toBe(true)
        expect(slides[1].style.transform).toBe('scale(1)')

        view.dispose()
    })

    it('dispose disconnects ResizeObserver and cancels pending frame', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)

        // There should be a pending rAF from initial render
        expect(activeRafCallbacks.size).toBeGreaterThan(0)

        view.dispose()

        // After dispose, no callbacks should remain
        expect(activeRafCallbacks.size).toBe(0)
    })

    it('dispose prevents further scaling after navigation', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()
        view.dispose()

        // Navigate after dispose — should not cause errors
        expect(() => {
            runtime.next()
            flushRaf()
        }).not.toThrow()
    })

    it('coalesces multiple resize events into one frame', () => {
        const view = new AudienceView(runtime, slideContainer, statusElement)
        flushRaf()

        // Simulate multiple rapid resizes by triggering render multiple times
        runtime.next()
        runtime.next()
        runtime.goTo(0)

        // Only one rAF callback should be pending (others are cancelled)
        expect(activeRafCallbacks.size).toBe(1)

        view.dispose()
    })

    it('throws if slide count mismatches runtime', () => {
        // Create a container with only 2 slides but runtime expects 3
        const badContainer = document.createElement('div')
        badContainer.innerHTML = `
          <section class="glimt-slide" hidden><h1>Slide 1</h1></section>
          <section class="glimt-slide" hidden><h1>Slide 2</h1></section>
        `
        document.body.appendChild(badContainer)

        const badRuntime = new PresentationRuntime(3)
        const badStatus = document.createElement('div')

        expect(() => {
            new AudienceView(badRuntime, badContainer, badStatus)
        }).toThrow('Slide count mismatch')
    })
})
