import { beforeEach, describe, expect, it } from 'vitest'
import {
    BroadcastChannelTransport,
    channelNameFor,
    type BroadcastChannelLike,
    type BroadcastChannelProvider
} from './transport'
import {
    createPresenterClosed,
    createStateRequest,
    createStateUpdate,
    type SyncMessage
} from './protocol'

// ---------------------------------------------------------------------------
// Fake BroadcastChannel for unit tests
// ---------------------------------------------------------------------------

/**
 * A fake BroadcastChannel that routes messages to all other channels sharing
 * the same name, simulating cross-tab communication without actual browser
 * windows.
 */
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
        if (this.closed) {
            return
        }
        const group = FakeBroadcastChannel.channelsByName.get(this.name)
        if (!group) {
            return
        }
        for (const channel of group) {
            // Do not deliver to self (matches real BroadcastChannel behavior)
            if (channel === this) {
                continue
            }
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('BroadcastChannelTransport', () => {
    const sessionId = 'test-session-1'

    beforeEach(() => {
        FakeBroadcastChannel.reset()
    })

    it('creates a channel with the expected session-specific name', () => {
        const channels: FakeBroadcastChannel[] = []
        const provider: BroadcastChannelProvider = {
            createChannel(name: string) {
                const ch = new FakeBroadcastChannel(name)
                channels.push(ch)
                return ch
            }
        }

        new BroadcastChannelTransport(sessionId, provider)
        expect(channels[0].name).toBe('glimt:test-session-1')
    })

    it('delivers a valid message to subscribers', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        const message = createStateUpdate(sessionId, { activeIndex: 5 })
        sender.send(message)

        expect(received).toHaveLength(1)
        expect(received[0]).toEqual(message)
    })

    it('ignores invalid messages', () => {
        const provider = fakeProvider()
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        // Send an invalid message by bypassing the transport's send() and
        // posting directly to the fake channel
        const fakeChannel = new FakeBroadcastChannel(channelNameFor(sessionId))
        fakeChannel.postMessage({ type: 'UNKNOWN', sessionId })
        fakeChannel.postMessage({ type: 'STATE_REQUEST' }) // missing sessionId
        fakeChannel.postMessage(null)
        fakeChannel.postMessage('not an object')
        fakeChannel.close()

        expect(received).toHaveLength(0)
    })

    it('ignores messages from a different session', () => {
        const provider = fakeProvider()
        const transport = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        transport.subscribe(msg => received.push(msg))

        // Simulate a message from another session
        const otherTransport = new BroadcastChannelTransport('other-session', provider)
        otherTransport.send(createStateUpdate('other-session', { activeIndex: 0 }))

        expect(received).toHaveLength(0)
    })

    it('delivers messages to multiple subscribers', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const sub1: SyncMessage[] = []
        const sub2: SyncMessage[] = []
        receiver.subscribe(msg => sub1.push(msg))
        receiver.subscribe(msg => sub2.push(msg))

        const message = createStateRequest(sessionId)
        sender.send(message)

        expect(sub1).toHaveLength(1)
        expect(sub2).toHaveLength(1)
        expect(sub1[0]).toEqual(message)
        expect(sub2[0]).toEqual(message)
    })

    it('stops delivery after unsubscribing', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        const unsubscribe = receiver.subscribe(msg => received.push(msg))
        unsubscribe()

        sender.send(createStateUpdate(sessionId, { activeIndex: 1 }))
        expect(received).toHaveLength(0)
    })

    it('closes the channel and clears subscribers', () => {
        const provider = fakeProvider()
        const transport = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        transport.subscribe(msg => received.push(msg))

        transport.close()

        // Sending after close should not throw
        expect(() => transport.send(createStateRequest(sessionId))).not.toThrow()
        expect(received).toHaveLength(0)
    })

    it('closing twice is safe', () => {
        const provider = fakeProvider()
        const transport = new BroadcastChannelTransport(sessionId, provider)

        expect(() => {
            transport.close()
            transport.close()
        }).not.toThrow()
    })

    it('does not deliver messages after closing', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))
        receiver.close()

        sender.send(createStateUpdate(sessionId, { activeIndex: 10 }))
        expect(received).toHaveLength(0)
    })

    it('handles STATE_REQUEST messages', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        sender.send(createStateRequest(sessionId))
        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('STATE_REQUEST')
    })

    it('handles PRESENTER_CLOSED messages', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        sender.send(createPresenterClosed(sessionId))
        expect(received).toHaveLength(1)
        expect(received[0].type).toBe('PRESENTER_CLOSED')
    })

    it('channelNameFor returns the expected format', () => {
        expect(channelNameFor('abc-123')).toBe('glimt:abc-123')
    })

    it('rejects outgoing messages with a different sessionId', () => {
        const provider = fakeProvider()
        const sender = new BroadcastChannelTransport(sessionId, provider)
        const receiver = new BroadcastChannelTransport(sessionId, provider)

        const received: SyncMessage[] = []
        receiver.subscribe(msg => received.push(msg))

        // Try to send a message with a different session ID
        sender.send(createStateUpdate('wrong-session', { activeIndex: 3 }))
        expect(received).toHaveLength(0)
    })
})
