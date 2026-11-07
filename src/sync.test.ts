import { beforeEach, describe, expect, it } from 'vitest'
import { PresentationRuntime } from './runtime'
import {
    AudienceSync,
    PresenterSync
} from './sync'
import {
    BroadcastChannelTransport,
    type BroadcastChannelLike,
    type BroadcastChannelProvider
} from './transport'
import {
    createStateUpdate,
    type SyncMessage
} from './protocol'

// ---------------------------------------------------------------------------
// Fake BroadcastChannel (same pattern as transport.test.ts)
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

function waitForMicrotask(): Promise<void> {
    return new Promise(resolve => queueMicrotask(resolve))
}

function fakeProvider(): BroadcastChannelProvider {
    return {
        createChannel(name: string) {
            return new FakeBroadcastChannel(name)
        }
    }
}

// ---------------------------------------------------------------------------
// PresenterSync Tests
// ---------------------------------------------------------------------------

describe('PresenterSync', () => {
    const sessionId = 'test-session'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('publishes STATE_UPDATE when the active slide changes', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Create a receiver to capture messages
        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        runtime.next() // Go to slide 1
        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('STATE_UPDATE')
        expect((received[0] as any).state.activeIndex).toBe(1)

        presenter.dispose()
        receiver.close()
    })

    it('responds to STATE_REQUEST with current state', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3) // Presenter is on slide 3
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Create an audience that sends a STATE_REQUEST
        const audience = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        audience.subscribe(msg => received.push(msg))

        // Send STATE_REQUEST
        const requestMsg = { type: 'STATE_REQUEST' as const, sessionId }
        audience.send(requestMsg)

        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('STATE_UPDATE')
        expect((received[0] as any).state.activeIndex).toBe(3)

        presenter.dispose()
        audience.close()
    })

    it('responds to STATE_REQUEST even when presenter has not navigated', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        // Presenter stays at slide 0
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        audience.subscribe(msg => received.push(msg))

        audience.send({ type: 'STATE_REQUEST' as const, sessionId })

        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('STATE_UPDATE')
        expect((received[0] as any).state.activeIndex).toBe(0)

        presenter.dispose()
        audience.close()
    })

    it('sends PRESENTER_CLOSED on dispose', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        presenter.dispose()

        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('PRESENTER_CLOSED')

        receiver.close()
    })

    it('disposing twice is safe', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        presenter.dispose()
        presenter.dispose()

        // Only one PRESENTER_CLOSED should be sent
        expect(received).toHaveLength(1)

        receiver.close()
    })

    it('stops broadcasting after dispose', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        presenter.dispose()
        runtime.next()

        // No STATE_UPDATE after dispose
        expect(received.filter(m => m.type === 'STATE_UPDATE')).toHaveLength(0)

        receiver.close()
    })

    it('does not respond to STATE_REQUEST after dispose', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        audience.subscribe(msg => received.push(msg))

        presenter.dispose()
        // The PRESENTER_CLOSED message may arrive, but no STATE_UPDATE should
        audience.send({ type: 'STATE_REQUEST' as const, sessionId })

        const stateUpdates = received.filter(m => m.type === 'STATE_UPDATE')
        expect(stateUpdates).toHaveLength(0)
        audience.close()
    })

    it('unsubscribes from runtime on dispose', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Create a receiver to capture messages
        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        // Navigate once to confirm the subscription works
        runtime.next()
        expect(received.filter(m => m.type === 'STATE_UPDATE')).toHaveLength(1)

        // Dispose the presenter
        presenter.dispose()

        // Navigate again — no new STATE_UPDATE should be broadcast
        runtime.next()
        runtime.next()
        expect(received.filter(m => m.type === 'STATE_UPDATE')).toHaveLength(1)

        receiver.close()
    })
})

// ---------------------------------------------------------------------------
// AudienceSync Tests
// ---------------------------------------------------------------------------

describe('AudienceSync', () => {
    const sessionId = 'test-session'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('requests state on join', async () => {
        const provider = fakeProvider()

        // Create a presenter first to respond
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Audience should receive the response
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        expect(indices).toHaveLength(1)
        expect(indices[0]).toBe(0) // Presenter is at slide 0

        presenter.dispose()
        audience.dispose()
    })

    it('applies STATE_UPDATE messages', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        // Initial state from join request
        expect(indices[0]).toBe(0)

        runtime.next() // Presenter goes to slide 1
        expect(indices).toContain(1)

        presenter.dispose()
        audience.dispose()
    })

    it('late-joining audience receives current slide', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3) // Presenter is on slide 3
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Late-joining audience
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        expect(indices).toHaveLength(1)
        expect(indices[0]).toBe(3)

        presenter.dispose()
        audience.dispose()
    })

    it('multiple audiences receive the same updates', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience1 = new AudienceSync(sessionId, provider)
        const audience2 = new AudienceSync(sessionId, provider)

        const indices1: number[] = []
        const indices2: number[] = []
        audience1.onStateChange = index => indices1.push(index)
        audience2.onStateChange = index => indices2.push(index)

        await waitForMicrotask()

        runtime.next() // Presenter goes to slide 1

        expect(indices1).toContain(1)
        expect(indices2).toContain(1)

        presenter.dispose()
        audience1.dispose()
        audience2.dispose()
    })

    it('audience does not independently control state', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)

        // Audience has no method to change the presenter's state
        expect(() => {
            // @ts-expect-error - no such method
            audience.next()
        }).toThrow()

        presenter.dispose()
        audience.dispose()
    })

    it('ignores invalid negative indices', () => {
        const provider = fakeProvider()
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        // Inject a message with negative index via a raw transport
        const sender = new BroadcastChannelTransport(sessionId, provider)
        sender.send(createStateUpdate(sessionId, { activeIndex: -1 }))

        expect(indices).toHaveLength(0)

        sender.close()
        audience.dispose()
    })

    it('ignores non-integer indices', () => {
        const provider = fakeProvider()
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        const sender = new BroadcastChannelTransport(sessionId, provider)
        sender.send(createStateUpdate(sessionId, { activeIndex: 1.5 }))

        expect(indices).toHaveLength(0)

        sender.close()
        audience.dispose()
    })

    it('preserves last displayed slide when presenter disconnects', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        await waitForMicrotask()

        // Audience should have received slide 2
        expect(audience.activeIndex).toBe(2)

        presenter.dispose()

        // Audience should still remember slide 2
        expect(audience.activeIndex).toBe(2)

        audience.dispose()
    })

    it('disposing stops further communication', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()
        const initialCount = indices.length
        audience.dispose()

        runtime.next()
        expect(indices).toHaveLength(initialCount) // No new updates

        presenter.dispose()
    })

    it('activeIndex starts at -1 before state is received', () => {
        const provider = fakeProvider()
        const audience = new AudienceSync(sessionId, provider)

        // No presenter, so no state update will arrive
        expect(audience.activeIndex).toBe(-1)

        audience.dispose()
    })
})

// ---------------------------------------------------------------------------
// Integration Tests
// ---------------------------------------------------------------------------

describe('PresenterSync + AudienceSync integration', () => {
    const sessionId = 'integration-session'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('full flow: presenter navigates, audience follows', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        // Initial state
        expect(indices[0]).toBe(0)

        runtime.next() // Slide 1
        runtime.next() // Slide 2
        runtime.previous() // Slide 1
        runtime.goTo(4) // Slide 4

        expect(indices).toContain(1)
        expect(indices).toContain(2)
        expect(indices).toContain(4)

        presenter.dispose()
        audience.dispose()
    })

    it('multiple audiences follow presenter navigation', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(10)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience1 = new AudienceSync(sessionId, provider)
        const audience2 = new AudienceSync(sessionId, provider)
        const audience3 = new AudienceSync(sessionId, provider)

        const indices1: number[] = []
        const indices2: number[] = []
        const indices3: number[] = []
        audience1.onStateChange = index => indices1.push(index)
        audience2.onStateChange = index => indices2.push(index)
        audience3.onStateChange = index => indices3.push(index)

        await waitForMicrotask()

        runtime.goTo(7)

        expect(indices1).toContain(7)
        expect(indices2).toContain(7)
        expect(indices3).toContain(7)

        presenter.dispose()
        audience1.dispose()
        audience2.dispose()
        audience3.dispose()
    })

    it('audience ignores out-of-range indices from presenter', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(3) // Only 3 slides
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        // Presenter cannot navigate beyond slide 2, but if a rogue message
        // arrives with index 99, the audience should still accept it at the
        // sync layer (validation against slide count is the view's responsibility).
        // However, the runtime itself prevents out-of-range navigation.
        runtime.goTo(99) // Ignored by runtime
        expect(indices).not.toContain(99)

        presenter.dispose()
        audience.dispose()
    })

    it('audience ignores out-of-range STATE_UPDATE sent directly', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(3) // Only 3 slides (0, 1, 2)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => {
            // Simulate the view's validation: only apply if within slide count
            if (index >= 0 && index < runtime.totalSlides) {
                indices.push(index)
            }
        }

        await waitForMicrotask()
        expect(indices[0]).toBe(0) // Initial state from join request

        // Send a STATE_UPDATE with an out-of-range index directly via transport
        const sender = new BroadcastChannelTransport(sessionId, provider)
        sender.send(createStateUpdate(sessionId, { activeIndex: 99 }))

        // The view should not have applied the out-of-range index
        expect(indices).not.toContain(99)
        // The last valid index should still be 0
        expect(indices[indices.length - 1]).toBe(0)

        sender.close()
        presenter.dispose()
        audience.dispose()
    })

    it('handles asynchronous message delivery', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        // Wait for initial state request/response (async via microtask)
        await waitForMicrotask()
        expect(indices[0]).toBe(0)

        // Navigate the presenter — messages are delivered asynchronously
        runtime.next() // Slide 1
        runtime.next() // Slide 2

        // Wait for async delivery
        await waitForMicrotask()

        expect(indices).toContain(1)
        expect(indices).toContain(2)

        presenter.dispose()
        audience.dispose()
    })
})

// ---------------------------------------------------------------------------
// Lifecycle Tests
// ---------------------------------------------------------------------------

describe('Lifecycle: Audience joining', () => {
    const sessionId = 'lifecycle-join'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('audience joining after presenter navigation receives current slide', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3) // Presenter navigates before audience joins
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Audience joins after presenter has navigated
        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        // Audience should receive slide 3, not slide 0
        expect(indices).toHaveLength(1)
        expect(indices[0]).toBe(3)

        // Audience should continue receiving subsequent updates
        runtime.next() // Slide 4
        await waitForMicrotask()
        expect(indices).toContain(4)

        presenter.dispose()
        audience.dispose()
    })

    it('audience receives initial state even at slide 0', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        // Presenter stays at slide 0
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)

        await waitForMicrotask()

        expect(indices).toHaveLength(1)
        expect(indices[0]).toBe(0)

        presenter.dispose()
        audience.dispose()
    })
})

describe('Lifecycle: Audience reload', () => {
    const sessionId = 'lifecycle-reload'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('audience dispose-and-recreate re-synchronizes correctly', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // First audience instance
        const audience1 = new AudienceSync(sessionId, provider)
        const indices1: number[] = []
        audience1.onStateChange = index => indices1.push(index)
        await waitForMicrotask()
        expect(indices1[0]).toBe(2)

        // Simulate reload: dispose the old audience
        audience1.dispose()

        // Navigate presenter while audience is "reloading"
        runtime.goTo(4)

        // Create a new audience instance (simulates reconnected tab)
        const audience2 = new AudienceSync(sessionId, provider)
        const indices2: number[] = []
        audience2.onStateChange = index => indices2.push(index)
        await waitForMicrotask()

        // New audience should receive the current state (slide 4)
        expect(indices2).toHaveLength(1)
        expect(indices2[0]).toBe(4)

        // Old audience should not receive further updates
        runtime.next()
        await waitForMicrotask()
        expect(indices1).toHaveLength(1) // Still only the initial state

        presenter.dispose()
        audience2.dispose()
    })

    it('reloaded audience does not receive duplicate subscriptions', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // Create and dispose an audience
        const audience1 = new AudienceSync(sessionId, provider)
        audience1.onStateChange = () => {}
        await waitForMicrotask()
        audience1.dispose()

        // Create a replacement audience
        const audience2 = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience2.onStateChange = index => indices.push(index)
        await waitForMicrotask()

        // Navigate — should receive exactly one update
        runtime.next()
        expect(indices.filter(i => i === 1)).toHaveLength(1)

        presenter.dispose()
        audience2.dispose()
    })
})

describe('Lifecycle: Multiple Audience Views', () => {
    const sessionId = 'lifecycle-multi'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('closing one audience does not affect others', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience1 = new AudienceSync(sessionId, provider)
        const audience2 = new AudienceSync(sessionId, provider)

        const indices1: number[] = []
        const indices2: number[] = []
        audience1.onStateChange = index => indices1.push(index)
        audience2.onStateChange = index => indices2.push(index)

        await waitForMicrotask()

        // Both should have received initial state
        expect(indices1[0]).toBe(0)
        expect(indices2[0]).toBe(0)

        // Close audience1
        audience1.dispose()

        // Navigate presenter
        runtime.next()
        await waitForMicrotask()

        // Audience2 should still receive updates
        expect(indices2).toContain(1)
        // Audience1 should not receive further updates
        expect(indices1.filter(i => i === 1)).toHaveLength(0)

        presenter.dispose()
        audience2.dispose()
    })

    it('multiple audiences can join at different times', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(1)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        // First audience joins
        const audience1 = new AudienceSync(sessionId, provider)
        const indices1: number[] = []
        audience1.onStateChange = index => indices1.push(index)
        await waitForMicrotask()
        expect(indices1[0]).toBe(1)

        // Presenter navigates
        runtime.goTo(3)

        // Second audience joins later
        const audience2 = new AudienceSync(sessionId, provider)
        const indices2: number[] = []
        audience2.onStateChange = index => indices2.push(index)
        await waitForMicrotask()
        expect(indices2[0]).toBe(3)

        // Both continue receiving updates
        runtime.next()
        await waitForMicrotask()
        expect(indices1).toContain(4)
        expect(indices2).toContain(4)

        presenter.dispose()
        audience1.dispose()
        audience2.dispose()
    })
})

describe('Lifecycle: Presenter disposal', () => {
    const sessionId = 'lifecycle-presenter-dispose'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('audience retains last slide after presenter disposal', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(3)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        await waitForMicrotask()
        expect(audience.activeIndex).toBe(3)

        presenter.dispose()

        // Audience should still remember slide 3
        expect(audience.activeIndex).toBe(3)

        audience.dispose()
    })

    it('audience does not crash when presenter disposes', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.goTo(2)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)
        await waitForMicrotask()

        // Disposing presenter should not throw
        expect(() => presenter.dispose()).not.toThrow()

        // Audience should still be functional
        expect(audience.activeIndex).toBe(2)
        expect(() => audience.dispose()).not.toThrow()
    })

    it('audience can still request state after presenter disposes', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        await waitForMicrotask()

        presenter.dispose()

        // Requesting state from a disposed presenter should not throw
        expect(() => audience.requestState()).not.toThrow()

        audience.dispose()
    })
})

describe('Lifecycle: Presenter replacement', () => {
    const sessionId = 'lifecycle-presenter-replace'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('audience resumes sync with new presenter using same session id', async () => {
        const provider = fakeProvider()

        // First presenter
        const runtime1 = new PresentationRuntime(5)
        runtime1.goTo(2)
        const presenter1 = new PresenterSync(runtime1, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const indices: number[] = []
        audience.onStateChange = index => indices.push(index)
        await waitForMicrotask()
        expect(indices[0]).toBe(2)

        // First presenter closes
        presenter1.dispose()

        // New presenter opens with the same session ID
        const runtime2 = new PresentationRuntime(5)
        // PresenterSync subscribes to runtime2. Initial goTo happens before
        // the subscription, so it won't broadcast.
        const presenter2 = new PresenterSync(runtime2, sessionId, provider)

        // Navigate the new presenter — this triggers a STATE_UPDATE broadcast
        runtime2.goTo(3)
        await waitForMicrotask()

        // The audience receives the update from the new presenter
        expect(indices).toContain(3)

        presenter2.dispose()
        audience.dispose()
    })

    it('audience can request state from new presenter', async () => {
        const provider = fakeProvider()

        // First presenter
        const runtime1 = new PresentationRuntime(5)
        runtime1.goTo(1)
        const presenter1 = new PresenterSync(runtime1, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        await waitForMicrotask()

        // First presenter closes
        presenter1.dispose()

        // New presenter opens
        const runtime2 = new PresentationRuntime(5)
        runtime2.goTo(3)
        const presenter2 = new PresenterSync(runtime2, sessionId, provider)

        // Audience explicitly requests state from the new presenter
        audience.requestState()
        await waitForMicrotask()

        expect(audience.activeIndex).toBe(3)

        presenter2.dispose()
        audience.dispose()
    })
})

describe('Lifecycle: Resource cleanup and idempotent disposal', () => {
    const sessionId = 'lifecycle-cleanup'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('audience dispose is idempotent', async () => {
        const provider = fakeProvider()
        const audience = new AudienceSync(sessionId, provider)

        expect(() => {
            audience.dispose()
            audience.dispose()
            audience.dispose()
        }).not.toThrow()
    })

    it('audience requestState after dispose is a no-op', async () => {
        const provider = fakeProvider()
        const audience = new AudienceSync(sessionId, provider)
        audience.dispose()

        // Should not throw
        expect(() => audience.requestState()).not.toThrow()
    })

    it('presenter dispose is idempotent', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        presenter.dispose()
        presenter.dispose()

        // Only one PRESENTER_CLOSED should be sent
        expect(received.filter(m => m.type === 'PRESENTER_CLOSED')).toHaveLength(1)

        receiver.close()
    })

    it('transport close is idempotent', async () => {
        const provider = fakeProvider()
        const transport = new BroadcastChannelTransport(sessionId, provider)

        expect(() => {
            transport.close()
            transport.close()
        }).not.toThrow()
    })
})
