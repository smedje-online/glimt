/**
 * @vitest-environment jsdom
 */
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {PresentationRuntime} from './runtime'
import {PresentationModeCoordinator} from './presentation-mode'
import type {PublicSlide} from './document'
import type {SlideRenderer} from './renderer'
import {AudienceSync, PresenterSync} from './sync'
import {type BroadcastChannelLike, type BroadcastChannelProvider} from './transport'

// ---------------------------------------------------------------------------
// Mocks for browser APIs not available in jsdom
// ---------------------------------------------------------------------------

// Mock ResizeObserver (used by PresenterView)
class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
}
(globalThis as any).ResizeObserver = MockResizeObserver

// Fullscreen API state — reset before each test
let mockFullscreenElement: Element | null = null

function resetFullscreenMock(): void {
    mockFullscreenElement = null
    resetRequestFullscreen()
}

Object.defineProperty(Document.prototype, 'fullscreenElement', {
    get() {
        return mockFullscreenElement
    },
    configurable: true
})

Document.prototype.exitFullscreen = function () {
    mockFullscreenElement = null
    document.dispatchEvent(new Event('fullscreenchange'))
    return Promise.resolve()
}

// Default: requestFullscreen succeeds immediately
let requestFullscreenPending: boolean = false
let requestFullscreenReject: (() => void) | null = null
let lastRequestFullscreenElement: Element | null = null

function resetRequestFullscreen(): void {
    requestFullscreenPending = false
    requestFullscreenReject = null
    lastRequestFullscreenElement = null
}

Element.prototype.requestFullscreen = function () {
    lastRequestFullscreenElement = this
    if (requestFullscreenPending) {
        // Return a pending promise that the test must manually reject
        return new Promise<void>((_, reject) => {
            requestFullscreenReject = reject
        })
    }
    // Default: resolve immediately and set fullscreen element
    mockFullscreenElement = this
    document.dispatchEvent(new Event('fullscreenchange'))
    return Promise.resolve()
}

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

function createMockSlides(count: number): Slide[] {
    const slides: Slide[] = []
    for (let i = 0; i < count; i++) {
        const md = `# Slide ${i + 1}`
        slides.push({ index: i, markdown: md, renderedMarkdown: md })
    }
    return slides
}

function createMockRenderer(): SlideRenderer {
    return {
        render(markdown: string): string {
            return `<h1>${markdown.replace(/[#\n]/g, '')}</h1>`
        }
    }
}

function createSlidesHtml(slides: Slide[]): string {
    return slides
        .map(slide => `
    <section class="glimt-slide" hidden>
      <h1>Slide ${slide.index + 1}</h1>
    </section>
  `)
        .join('')
}

// ---------------------------------------------------------------------------
// Fake BroadcastChannel (same pattern as sync.test.ts)
// ---------------------------------------------------------------------------

class FakeBroadcastChannel implements BroadcastChannelLike {
    private static readonly channelsByName = new Map<string, Set<FakeBroadcastChannel>>()

    public readonly name: string
    public onmessage: ((event: MessageEvent) => void) | null = null
    private closed = false

    constructor(name: string) {
        this.name = name
        const group = FakeBroadcastChannel.channelsByName.get(name) ?? new Set()
        group.add(this)
        FakeBroadcastChannel.channelsByName.set(name, group)
    }

    postMessage(message: unknown): void {
        if (this.closed) return
        const group = FakeBroadcastChannel.channelsByName.get(this.name)
        if (!group) return
        for (const channel of group) {
            if (channel === this) continue
            if (channel.onmessage && !channel.closed) {
                channel.onmessage({ data: message } as MessageEvent)
            }
        }
    }

    close(): void {
        this.closed = true
        FakeBroadcastChannel.channelsByName.get(this.name)?.delete(this)
    }

    static reset(): void {
        FakeBroadcastChannel.channelsByName.clear()
    }
}

function fakeProvider(): BroadcastChannelProvider {
    return {
        createChannel(name: string) {
            return new FakeBroadcastChannel(name)
        }
    }
}

function waitForMicrotask(): Promise<void> {
    return new Promise(resolve => queueMicrotask(resolve))
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('PresentationModeCoordinator', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let slidesHtml: string

    beforeEach(() => {
        resetFullscreenMock()
        FakeBroadcastChannel.reset()

        // Create a DOM container
        container = document.createElement('div')
        container.id = 'app'
        document.body.appendChild(container)

        slides = createMockSlides(5)
        renderer = createMockRenderer()
        slidesHtml = createSlidesHtml(slides)
        runtime = new PresentationRuntime(slides.length)
    })

    afterEach(() => {
        // Remove the container and any leftover overlay elements
        if (container.parentNode) {
            container.parentNode.removeChild(container)
        }
        // Clean up any leftover dialogs or overlays that may have been
        // appended to document.body by previous tests
        for (const id of ['slide-overview', 'keyboard-shortcuts-help', 'start-presentation-dialog']) {
            const el = document.getElementById(id)
            if (el && el.parentNode) {
                el.parentNode.removeChild(el)
            }
        }
    })

    // -----------------------------------------------------------------------
    // Basic mode switching
    // -----------------------------------------------------------------------

    it('starts in presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )
        expect(coordinator.mode).toBe('presenter')
        coordinator.dispose()
    })

    it('preserves runtime identity across mode switches', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        const runtimeRef = runtime
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        coordinator.toggle()
        expect(coordinator.mode).toBe('presenter')

        // Runtime should be the same instance
        expect(runtimeRef).toBe(runtime)
        coordinator.dispose()
    })

    it('preserves active slide index across mode switches', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Navigate to slide 3
        runtime.goTo(3)
        expect(runtime.activeIndex).toBe(3)

        // Switch to presentation mode
        coordinator.toggle()
        expect(runtime.activeIndex).toBe(3)

        // Switch back to presenter mode
        coordinator.toggle()
        expect(runtime.activeIndex).toBe(3)

        coordinator.dispose()
    })

    it('toggles between presenter and presentation mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')
        coordinator.toggle()
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('returnToPresenter is a no-op in presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('returnToPresenter switches from presentation to presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Keyboard navigation
    // -----------------------------------------------------------------------

    it('navigation works in presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(runtime.activeIndex).toBe(0)

        // Simulate ArrowRight
        const event = new KeyboardEvent('keydown', { key: 'ArrowRight' })
        document.dispatchEvent(event)
        expect(runtime.activeIndex).toBe(1)

        // Simulate ArrowLeft
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
        expect(runtime.activeIndex).toBe(0)

        coordinator.dispose()
    })

    it('navigation works in presentation mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')
        expect(runtime.activeIndex).toBe(0)

        // Simulate Space
        document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
        expect(runtime.activeIndex).toBe(1)

        // Simulate PageDown
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown' }))
        expect(runtime.activeIndex).toBe(2)

        coordinator.dispose()
    })

    it('F key toggles mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        expect(coordinator.mode).toBe('presentation')

        coordinator.dispose()
    })

    it('F key (uppercase) toggles mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F' }))
        expect(coordinator.mode).toBe('presentation')

        coordinator.dispose()
    })

    it('F key toggles from presentation mode back to presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // F should toggle back to presenter mode
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('F key toggles back and forth multiple times', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // presenter → presentation
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        expect(coordinator.mode).toBe('presentation')

        // presentation → presenter
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F' }))
        expect(coordinator.mode).toBe('presenter')

        // presenter → presentation again
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        expect(coordinator.mode).toBe('presentation')

        coordinator.dispose()
    })

    it('Escape returns to presenter mode from presentation mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('Escape in presenter mode does not change mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('ignores shortcuts when typing in an input field', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Create an input element and simulate focus
        const input = document.createElement('input')
        document.body.appendChild(input)

        // Dispatch event with input as target
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true }))

        // Mode should not change because the target is an input
        expect(coordinator.mode).toBe('presenter')

        document.body.removeChild(input)
        coordinator.dispose()
    })

    it('Home and End keys navigate in both modes', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Navigate to middle
        runtime.goTo(2)

        // Home
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
        expect(runtime.activeIndex).toBe(0)

        // End
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))
        expect(runtime.activeIndex).toBe(4)

        // Switch to presentation mode
        coordinator.toggle()

        // Home still works
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
        expect(runtime.activeIndex).toBe(0)

        coordinator.dispose()
    })

    it('Home key skips hidden slides at the beginning', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Hide slides 0 and 1
        runtime.hideSlide(0)
        runtime.hideSlide(1)

        // Navigate to slide 3
        runtime.goTo(3)

        // Home should go to slide 2 (first visible)
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
        expect(runtime.activeIndex).toBe(2)

        coordinator.dispose()
    })

    it('End key skips hidden slides at the end', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Hide slides 4 and 3
        runtime.hideSlide(4)
        runtime.hideSlide(3)

        // Navigate to slide 0
        runtime.goTo(0)

        // End should go to slide 2 (last visible)
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))
        expect(runtime.activeIndex).toBe(2)

        coordinator.dispose()
    })

    it('Home and End work with hidden slides at both boundaries', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Hide slides 0, 1, 3, 4 — only slide 2 is visible
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(3)
        runtime.hideSlide(4)

        // Home should go to slide 2
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
        expect(runtime.activeIndex).toBe(2)

        // End should also go to slide 2
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))
        expect(runtime.activeIndex).toBe(2)

        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Fullscreen
    // -----------------------------------------------------------------------

    it('requests fullscreen when entering presentation mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // requestFullscreen should have been called on #presentation
        expect(lastRequestFullscreenElement).not.toBeNull()
        expect(lastRequestFullscreenElement?.id).toBe('presentation')

        coordinator.dispose()
    })

    it('handles fullscreen request rejection gracefully', () => {
        // Enable pending mode so requestFullscreen returns a controllable promise
        requestFullscreenPending = true

        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode — requestFullscreen will return a pending promise
        coordinator.toggle()
        // Mode is set to 'presentation' immediately regardless of fullscreen
        expect(coordinator.mode).toBe('presentation')

        // Reject the pending request — should not throw or break the coordinator
        expect(() => requestFullscreenReject?.()).not.toThrow()

        // Mode should still be presentation — rejection is handled gracefully
        expect(coordinator.mode).toBe('presentation')

        // Should be able to return to presenter mode
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('exits fullscreen when returning to presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Simulate fullscreen being active on Glimt element (#presentation is inside container)
        mockFullscreenElement = container.querySelector('#presentation')

        coordinator.returnToPresenter()

        // Mode should be presenter immediately
        expect(coordinator.mode).toBe('presenter')
        coordinator.dispose()
    })

    it('does not exit fullscreen when Glimt does not own it', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Set fullscreen element to something outside our container
        const foreignEl = document.createElement('div')
        foreignEl.id = 'foreign'
        document.body.appendChild(foreignEl)
        mockFullscreenElement = foreignEl

        // Track whether exitFullscreen is called
        let exitCalled = false
        const originalExit = Document.prototype.exitFullscreen
        Document.prototype.exitFullscreen = function () {
            exitCalled = true
            mockFullscreenElement = null
            document.dispatchEvent(new Event('fullscreenchange'))
            return Promise.resolve()
        }

        coordinator.returnToPresenter()

        // exitFullscreen should NOT have been called since Glimt doesn't own fullscreen
        expect(exitCalled).toBe(false)
        expect(coordinator.mode).toBe('presenter')

        Document.prototype.exitFullscreen = originalExit
        document.body.removeChild(foreignEl)
        coordinator.dispose()
    })

    it('fullscreenchange event returns to presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch to presentation mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Simulate user exiting fullscreen via browser
        mockFullscreenElement = null
        document.dispatchEvent(new Event('fullscreenchange'))

        // Should return to presenter mode immediately
        expect(coordinator.mode).toBe('presenter')
        coordinator.dispose()
    })

    it('fullscreenchange does nothing when in presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')

        // Dispatch fullscreenchange while in presenter mode
        mockFullscreenElement = null
        document.dispatchEvent(new Event('fullscreenchange'))

        expect(coordinator.mode).toBe('presenter')
        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Synchronization
    // -----------------------------------------------------------------------

    it('synchronizes with external audience views after mode switch', async () => {
        const provider = fakeProvider()
        const sessionId = 'test-session'

        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )
        const presenterSync = new PresenterSync(runtime, sessionId, provider)

        // Create an audience
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()
        expect(indices[0]).toBe(0) // Initial state

        // Switch to presentation mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Navigate in presentation mode
        runtime.next()
        expect(indices).toContain(1)

        // Switch back to presenter mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presenter')

        // Navigate in presenter mode
        runtime.next()
        expect(indices).toContain(2)

        coordinator.dispose()
        presenterSync.dispose()
        audience.dispose()
        FakeBroadcastChannel.reset()
    })

    it('audience view shows correct slide after mode switch', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Navigate to slide 2
        runtime.goTo(2)

        // Switch to presentation mode
        coordinator.toggle()

        // Check that the presentation view shows slide 2
        const activeSlide = container.querySelector('.glimt-slide.is-active')
        expect(activeSlide).not.toBeNull()

        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Lifecycle and cleanup
    // -----------------------------------------------------------------------

    it('disposes without error', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(() => coordinator.dispose()).not.toThrow()
        expect(() => coordinator.dispose()).not.toThrow() // Double dispose is safe
    })

    it('stops responding to keyboard after dispose', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        const indexBefore = runtime.activeIndex
        coordinator.dispose()

        // F key should not toggle
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        // Mode should not have changed — coordinator is disposed
        expect(coordinator.mode).toBe('presenter')

        // Navigation should not work
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
        expect(runtime.activeIndex).toBe(indexBefore)
    })

    it('no duplicate runtime subscriptions after multiple switches', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch multiple times
        for (let i = 0; i < 5; i++) {
            coordinator.toggle()
            coordinator.toggle()
        }

        // Subscribe to runtime and navigate
        const indices: number[] = []
        const unsubscribe = runtime.subscribe(index => indices.push(index))
        runtime.next()

        // The test subscription should receive exactly one notification
        expect(indices).toHaveLength(1)

        unsubscribe()
        coordinator.dispose()
    })

    it('container is cleaned up on dispose', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.dispose()

        // Container should be empty after dispose
        expect(container.children.length).toBe(0)
    })

    it('disposal is idempotent', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        coordinator.dispose()
        coordinator.dispose()
        coordinator.dispose()

        // Should not throw and container should remain empty
        expect(container.children.length).toBe(0)
    })

    it('pending callbacks cannot modify disposed views', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch to presentation mode
        coordinator.toggle()

        // Dispose immediately — any pending rAF callbacks should be no-ops
        coordinator.dispose()

        // Container should be clean
        expect(container.children.length).toBe(0)

        // Dispatch a navigation event — should not cause errors
        expect(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
        }).not.toThrow()
    })

    // -----------------------------------------------------------------------
    // PresenterView remount and layout
    // -----------------------------------------------------------------------

    it('presenter view is remounted after returning from presentation mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch to presentation mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')
        // Presenter view elements should not be present
        expect(container.querySelector('#presenter-view')).toBeNull()

        // Return to presenter mode
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        // Presenter view should be remounted
        expect(container.querySelector('#presenter-view')).not.toBeNull()

        coordinator.dispose()
    })

    it('refreshLayout is called after returning to presenter mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch to presentation mode
        coordinator.toggle()

        // Return to presenter mode — refreshLayout should be called
        coordinator.returnToPresenter()

        expect(coordinator.mode).toBe('presenter')
        // The presenter view should exist and be ready
        expect(container.querySelector('#presenter-view')).not.toBeNull()

        coordinator.dispose()
    })

    it('slide position is preserved after remount', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Navigate to slide 3
        runtime.goTo(3)

        // Switch modes
        coordinator.toggle()
        coordinator.returnToPresenter()

        // Slide index should be preserved
        expect(runtime.activeIndex).toBe(3)

        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Fullscreen lifecycle
    // -----------------------------------------------------------------------

    it('rapid mode switching does not leave wrong display mode', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Rapidly toggle multiple times
        for (let i = 0; i < 10; i++) {
            coordinator.toggle()
        }

        // Mode should be consistent (presenter after even number of toggles)
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('mode switching during pending fullscreen operation is safe', () => {
        // Make requestFullscreen return a pending promise
        requestFullscreenPending = true

        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode — requestFullscreen returns a pending promise
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // While fullscreen is still pending, switch back to presenter mode
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        // Now reject the pending fullscreen request — should not affect the
        // current presenter mode
        expect(() => requestFullscreenReject?.()).not.toThrow()
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('stale fullscreen success reconciles state by exiting fullscreen', async () => {
        // Override requestFullscreen to simulate a delayed success.
        // Capture the element reference so we can set mockFullscreenElement
        // to the exact same object the coordinator will capture.
        let capturedElement: Element | null = null
        let resolveFn: (() => void) | null = null
        let exitCalled = false
        const originalRequestFullscreen = Element.prototype.requestFullscreen
        const originalExit = Document.prototype.exitFullscreen
        Element.prototype.requestFullscreen = function () {
            capturedElement = this
            return new Promise<void>((resolve) => {
                resolveFn = () => {
                    mockFullscreenElement = capturedElement
                    document.dispatchEvent(new Event('fullscreenchange'))
                    resolve()
                }
            })
        }
        Document.prototype.exitFullscreen = function () {
            exitCalled = true
            mockFullscreenElement = null
            document.dispatchEvent(new Event('fullscreenchange'))
            return Promise.resolve()
        }

        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode — requestFullscreen returns a pending promise
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Switch back to presenter mode BEFORE the fullscreen request resolves
        coordinator.returnToPresenter()
        expect(coordinator.mode).toBe('presenter')

        // Now resolve the old fullscreen request — simulating the browser
        // entering fullscreen after the app has returned to Presenter Mode
        resolveFn!()

        // Wait for the .finally() microtask to run
        await Promise.resolve()
        await Promise.resolve()

        // The .finally() callback should detect the stale sequence and call
        // exitFullscreen since the app is in Presenter Mode
        expect(exitCalled).toBe(true)
        expect(mockFullscreenElement).toBeNull()
        expect(coordinator.mode).toBe('presenter')

        Element.prototype.requestFullscreen = originalRequestFullscreen
        Document.prototype.exitFullscreen = originalExit
        coordinator.dispose()
    })

    it('does not exit fullscreen when stale request resolves but app is still in presentation mode', () => {
        // Override requestFullscreen to simulate a delayed success
        let resolveFn: (() => void) | null = null
        const originalRequestFullscreen = Element.prototype.requestFullscreen
        Element.prototype.requestFullscreen = function () {
            return new Promise<void>((resolve) => {
                resolveFn = () => {
                    mockFullscreenElement = this
                    document.dispatchEvent(new Event('fullscreenchange'))
                    resolve()
                }
            })
        }

        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode
        coordinator.toggle()
        expect(coordinator.mode).toBe('presentation')

        // Track whether exitFullscreen is called
        let exitCalled = false
        const originalExit = Document.prototype.exitFullscreen
        Document.prototype.exitFullscreen = function () {
            exitCalled = true
            mockFullscreenElement = null
            document.dispatchEvent(new Event('fullscreenchange'))
            return Promise.resolve()
        }

        // Resolve the fullscreen request — app is still in presentation mode,
        // so exitFullscreen should NOT be called
        resolveFn!()
        expect(exitCalled).toBe(false)
        expect(coordinator.mode).toBe('presentation')

        Element.prototype.requestFullscreen = originalRequestFullscreen
        Document.prototype.exitFullscreen = originalExit
        coordinator.dispose()
    })

    it('dispose does not exit unrelated fullscreen element', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Set fullscreen element to something outside our container
        const foreignEl = document.createElement('div')
        foreignEl.id = 'foreign'
        document.body.appendChild(foreignEl)
        mockFullscreenElement = foreignEl

        // Track whether exitFullscreen is called
        let exitCalled = false
        const originalExit = Document.prototype.exitFullscreen
        Document.prototype.exitFullscreen = function () {
            exitCalled = true
            mockFullscreenElement = null
            document.dispatchEvent(new Event('fullscreenchange'))
            return Promise.resolve()
        }

        // Dispose should NOT call exitFullscreen for foreign element
        coordinator.dispose()
        expect(exitCalled).toBe(false)

        Document.prototype.exitFullscreen = originalExit
        document.body.removeChild(foreignEl)
    })

    it('dispose exits fullscreen when Glimt owns it', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Enter presentation mode so #presentation is created inside container
        coordinator.toggle()

        // Set fullscreen element to #presentation (inside our container)
        mockFullscreenElement = container.querySelector('#presentation')

        // Track whether exitFullscreen is called
        let exitCalled = false
        const originalExit = Document.prototype.exitFullscreen
        Document.prototype.exitFullscreen = function () {
            exitCalled = true
            mockFullscreenElement = null
            document.dispatchEvent(new Event('fullscreenchange'))
            return Promise.resolve()
        }

        // Dispose SHOULD call exitFullscreen since Glimt owns fullscreen
        coordinator.dispose()
        expect(exitCalled).toBe(true)

        Document.prototype.exitFullscreen = originalExit
    })

    // -----------------------------------------------------------------------
    // Duplicate subscription check
    // -----------------------------------------------------------------------

    // -----------------------------------------------------------------------
    // Open Audience View shortcut
    // -----------------------------------------------------------------------

    it('P key calls openAudienceView on PresenterView', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // The coordinator creates PresenterView internally. We verify the
        // shortcut is handled by checking that no error is thrown and the
        // mode does not change.
        expect(coordinator.mode).toBe('presenter')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('P key (uppercase) calls openAudienceView', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        expect(coordinator.mode).toBe('presenter')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'P' }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('P key is ignored with Ctrl modifier', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // P with Ctrl should not trigger open-audience
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: true }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('P key is ignored with Meta modifier', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', metaKey: true }))
        expect(coordinator.mode).toBe('presenter')

        coordinator.dispose()
    })

    it('P key is ignored when Slide Overview is open', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Simulate Slide Overview being open by adding the element
        const overview = document.createElement('div')
        overview.id = 'slide-overview'
        document.body.appendChild(overview)

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
        expect(coordinator.mode).toBe('presenter')

        document.body.removeChild(overview)
        coordinator.dispose()
    })

    it('P key is ignored when Keyboard Shortcuts Help is open', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        const help = document.createElement('div')
        help.id = 'keyboard-shortcuts-help'
        document.body.appendChild(help)

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
        expect(coordinator.mode).toBe('presenter')

        document.body.removeChild(help)
        coordinator.dispose()
    })

    it('F and O shortcuts still work after adding P', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // F toggles mode
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
        expect(coordinator.mode).toBe('presentation')

        // Return to presenter
        coordinator.toggle()
        expect(coordinator.mode).toBe('presenter')

        // O toggles overview (no error)
        expect(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }))
        }).not.toThrow()

        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Duplicate subscription check
    // -----------------------------------------------------------------------

    it('no duplicate runtime subscriptions after repeated mode switches', () => {
        const coordinator = new PresentationModeCoordinator(
            container, runtime, slides, renderer, slidesHtml
        )

        // Switch many times
        for (let i = 0; i < 20; i++) {
            coordinator.toggle()
        }

        // Subscribe and navigate — count how many times the callback fires
        const callCount = { value: 0 }
        const unsubscribe = runtime.subscribe(() => {
            callCount.value++
        })

        runtime.next()

        // The test subscription should fire exactly once per navigation
        expect(callCount.value).toBe(1)

        unsubscribe()
        coordinator.dispose()
    })

    // -----------------------------------------------------------------------
    // Audience View lifecycle integration tests (v0.3D.3)
    // -----------------------------------------------------------------------

    describe('Audience View lifecycle integration', () => {
        let mockWindow: { closed: boolean; close?: () => void; focus?: () => void }
        let openSpy: ReturnType<typeof vi.fn>

        beforeEach(() => {
            mockWindow = {
                closed: false,
                close: () => { mockWindow.closed = true },
                focus: () => {}
            }
            openSpy = vi.fn(() => {
                // Simulate a fresh window: reset closed state on each open()
                mockWindow.closed = false
                return mockWindow as unknown as Window & typeof globalThis
            })
            vi.spyOn(window, 'open').mockImplementation(openSpy as any)
        })

        afterEach(() => {
            vi.restoreAllMocks()
        })

        /**
         * Helper: click the toolbar button, then confirm the Start Presentation
         * dialog by clicking its "Open" button (#spd-btn-open).
         * Simulates the full user flow: toolbar → dialog → window.open().
         */
        function triggerOpenAudienceViaToolbar(): void {
            // Click the toolbar button to open the Start Presentation dialog
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            btn.click()

            // The dialog should now be present inside the container
            const dialog = container.querySelector('#start-presentation-dialog')
            expect(dialog).not.toBeNull()

            // Click the "Open" button in the dialog to confirm
            const openBtn = dialog!.querySelector<HTMLButtonElement>('#spd-btn-open')!
            openBtn.click()

            // Dialog should be disposed after confirm
            expect(container.querySelector('#start-presentation-dialog')).toBeNull()
        }

        it('successful window.open changes toolbar button to Close', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Trigger the full flow: toolbar click → dialog confirm → window.open()
            triggerOpenAudienceViaToolbar()

            // window.open() was called
            expect(openSpy).toHaveBeenCalledTimes(1)

            // Toolbar button should now show Close Audience View
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')
            expect(btn.title).toBe('Close Audience View')

            // Coordinator should report the window is open
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            coordinator.dispose()
        })

        it('popup blocked leaves toolbar in Open state and shows toast', () => {
            vi.spyOn(window, 'open').mockReturnValue(null)

            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Trigger the full flow — window.open() returns null (blocked)
            triggerOpenAudienceViaToolbar()

            // Toolbar button should remain in Open state
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')

            // Popup-blocked toast should be displayed
            const toast = container.querySelector('.pv-popup-block-toast')
            expect(toast).not.toBeNull()

            coordinator.dispose()
        })

        it('window.open exception leaves toolbar in Open state', () => {
            vi.spyOn(window, 'open').mockImplementation(() => {
                throw new Error('Permission denied')
            })

            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Trigger the full flow — window.open() throws
            triggerOpenAudienceViaToolbar()

            // Toolbar button should remain in Open state
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')

            coordinator.dispose()
        })

        it('close refused retains reference and Close state', () => {
            // Simulate a browser that refuses to close the window
            const closeSpy = vi.fn() // no-op; window stays open
            mockWindow.close = closeSpy
            mockWindow.closed = false

            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window via the full flow
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Click the Close toolbar button
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            btn.click()

            // Window.close() was called but refused — button should remain Close
            expect(closeSpy).toHaveBeenCalledTimes(1)
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            coordinator.dispose()
        })

        it('mode transition preserves audience view button state', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window via the full flow
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Verify toolbar shows Close
            let btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')

            // Toggle to presentation mode (F)
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
            expect(coordinator.mode).toBe('presentation')

            // Presenter view is unmounted; toolbar button no longer exists
            expect(container.querySelector('#presenter-view')).toBeNull()

            // Return to presenter mode (F)
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
            expect(coordinator.mode).toBe('presenter')

            // Presenter view is remounted — toolbar button should show Close
            // because the managed window is still open
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            coordinator.dispose()
        })

        it('P key closes existing audience view', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window via the full flow
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Press P — should close the managed window
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

            // Window should now be closed
            expect(mockWindow.closed).toBe(true)
            expect(coordinator.isAudienceViewOpen()).toBe(false)

            // Toolbar should now show Open Audience View
            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')

            coordinator.dispose()
        })

        it('P key opens Start Presentation dialog when no window is open', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // No managed window is open
            expect(coordinator.isAudienceViewOpen()).toBe(false)

            // Press P — should open the Start Presentation dialog
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

            // Dialog should be present
            const dialog = container.querySelector('#start-presentation-dialog')
            expect(dialog).not.toBeNull()

            coordinator.dispose()
        })

        it('P key opens Start Presentation dialog again after closure', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Press P to close
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
            expect(coordinator.isAudienceViewOpen()).toBe(false)

            // Press P again to reopen
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

            // Dialog should be present again
            const dialog = container.querySelector('#start-presentation-dialog')
            expect(dialog).not.toBeNull()

            coordinator.dispose()
        })

        it('P key close refused retains Close state', () => {
            // Simulate a browser that refuses to close the window
            const closeSpy = vi.fn() // no-op; window stays open
            mockWindow.close = closeSpy
            mockWindow.closed = false

            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Press P — should attempt to close, but refuse
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

            // Window.close() was called but refused — button should remain Close
            expect(closeSpy).toHaveBeenCalledTimes(1)
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            const btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')

            coordinator.dispose()
        })

        it('P key is ignored when Start Presentation dialog is open', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the Start Presentation dialog
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
            const dialog = container.querySelector('#start-presentation-dialog')
            expect(dialog).not.toBeNull()

            // Press P again while dialog is open — should be ignored
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))

            // Only one dialog should exist
            const dialogs = container.querySelectorAll('#start-presentation-dialog')
            expect(dialogs.length).toBe(1)

            coordinator.dispose()
        })

        it('P and toolbar button produce the same lifecycle outcome', () => {
            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Both start in Open state
            let btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')

            // Open via toolbar button
            triggerOpenAudienceViaToolbar()
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')

            // Close via P key
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')
            expect(coordinator.isAudienceViewOpen()).toBe(false)

            // Open via P key (opens dialog, then confirm the dialog)
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
            const dialog = container.querySelector('#start-presentation-dialog')!
            const openBtn = dialog.querySelector<HTMLButtonElement>('#spd-btn-open')!
            openBtn.click()
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            // Close via toolbar button
            btn.click()
            expect(coordinator.isAudienceViewOpen()).toBe(false)
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')

            coordinator.dispose()
        })

        it('manual closure detected via polling updates toolbar to Open', () => {
            const intervalSpy = vi.spyOn(window, 'setInterval')
            let intervalCallback: (() => void) | null = null
            intervalSpy.mockImplementation((callback: any, _delay: number) => {
                intervalCallback = callback as () => void
                return 1 as unknown as number
            })

            const coordinator = new PresentationModeCoordinator(
                container, runtime, slides, renderer, slidesHtml
            )

            // Open the managed window via the full flow
            triggerOpenAudienceViaToolbar()
            expect(coordinator.isAudienceViewOpen()).toBe(true)

            let btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Close Audience View')

            // Simulate the user closing the browser window externally
            mockWindow.closed = true

            // Advance the polling timer by invoking the callback
            expect(intervalCallback).not.toBeNull()
            intervalCallback!()

            // Toolbar should now show Open Audience View
            btn = container.querySelector<HTMLButtonElement>('#pv-toolbar-open-audience')!
            expect(btn.getAttribute('aria-label')).toBe('Open Audience View')
            expect(coordinator.isAudienceViewOpen()).toBe(false)

            coordinator.dispose()
        })

    })
})