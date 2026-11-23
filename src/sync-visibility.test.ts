/**
 * Tests for visibility state synchronization via PresenterSync and AudienceSync.
 */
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
    type SyncMessage
} from './protocol'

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
// Visibility Sync Tests
// ---------------------------------------------------------------------------

describe('Visibility synchronization', () => {
    const sessionId = 'visibility-session'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('broadcasts hiddenIndices when a slide is hidden', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        runtime.hideSlide(2)

        const updates = received.filter(m => m.type === 'STATE_UPDATE')
        expect(updates).toHaveLength(1)
        const state = (updates[0] as any).state
        expect(state.hiddenIndices).toEqual([2])

        presenter.dispose()
        receiver.close()
    })

    it('broadcasts empty hiddenIndices when a slide is shown', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(2)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        runtime.showSlide(2)

        const updates = received.filter(m => m.type === 'STATE_UPDATE')
        expect(updates).toHaveLength(1)
        // When no slides are hidden, hiddenIndices is omitted
        const state = (updates[0] as any).state
        expect(state.hiddenIndices).toBeUndefined()

        presenter.dispose()
        receiver.close()
    })

    it('audience receives hiddenIndices on join', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(3)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const received: Array<{ index: number; hidden: number[] }> = []
        audience.onStateChange = (index, hidden) => {
            received.push({ index, hidden })
        }

        await waitForMicrotask()

        expect(received).toHaveLength(1)
        expect(received[0].index).toBe(0)
        expect(received[0].hidden).toEqual([1, 3])

        presenter.dispose()
        audience.dispose()
    })

    it('audience receives visibility updates when presenter hides a slide', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        const received: Array<{ index: number; hidden: number[] }> = []
        audience.onStateChange = (index, hidden) => {
            received.push({ index, hidden })
        }

        await waitForMicrotask()
        // Initial state received
        expect(received[0].hidden).toEqual([])

        runtime.hideSlide(2)
        await waitForMicrotask()

        const lastUpdate = received[received.length - 1]
        expect(lastUpdate.hidden).toEqual([2])

        presenter.dispose()
        audience.dispose()
    })

    it('audience hiddenIndices getter reflects last received state', async () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new AudienceSync(sessionId, provider)
        audience.onStateChange = () => {}

        await waitForMicrotask()
        expect(audience.hiddenIndices).toEqual([])

        runtime.hideSlide(0)
        await waitForMicrotask()
        expect(audience.hiddenIndices).toEqual([0])

        runtime.hideSlide(3)
        await waitForMicrotask()
        expect(audience.hiddenIndices).toEqual([0, 3])

        presenter.dispose()
        audience.dispose()
    })

    it('STATE_REQUEST includes hiddenIndices', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        runtime.hideSlide(1)
        runtime.hideSlide(4)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const audience = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        audience.subscribe(msg => received.push(msg))

        audience.send({ type: 'STATE_REQUEST' as const, sessionId })

        const updates = received.filter(m => m.type === 'STATE_UPDATE')
        expect(updates).toHaveLength(1)
        const state = (updates[0] as any).state
        expect(state.hiddenIndices).toEqual([1, 4])

        presenter.dispose()
        audience.close()
    })

    it('visibility change stops after presenter dispose', () => {
        const provider = fakeProvider()
        const runtime = new PresentationRuntime(5)
        const presenter = new PresenterSync(runtime, sessionId, provider)

        const receiver = new BroadcastChannelTransport(sessionId, provider)
        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        presenter.dispose()

        runtime.hideSlide(2)
        const updates = received.filter(m => m.type === 'STATE_UPDATE')
        expect(updates).toHaveLength(0)

        receiver.close()
    })
})
