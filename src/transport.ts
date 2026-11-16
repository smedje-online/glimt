/**
 * BroadcastChannel transport for Glimt synchronization protocol.
 *
 * Provides a minimal, session-scoped transport layer that sends and receives
 * `SyncMessage` objects across browser tabs and windows using the
 * `BroadcastChannel` API.
 *
 * The transport is role-agnostic: it does not know whether it is used by a
 * Presenter or an Audience View. It validates incoming messages via the
 * protocol's type guard and filters by session ID.
 */

import { isSyncMessage, type SyncMessage } from './protocol'

/**
 * Minimal interface over a broadcast channel to enable mocking in tests.
 */
export interface BroadcastChannelLike {
    name: string
    onmessage: ((event: MessageEvent) => void) | null
    postMessage(message: unknown): void
    close(): void
}

/**
 * Factory that creates a broadcast channel for a given name.
 */
export interface BroadcastChannelProvider {
    createChannel(name: string): BroadcastChannelLike
}

/**
 * Default provider that uses the native BroadcastChannel API.
 */
const defaultProvider: BroadcastChannelProvider = {
    createChannel(name: string) {
        return new BroadcastChannel(name)
    }
}

/**
 * Callback invoked when a valid, session-matched message is received.
 */
export type MessageSubscriber = (message: SyncMessage) => void

/**
 * Build a session-specific channel name.
 */
export function channelNameFor(sessionId: string): string {
    return `glimt:${sessionId}`
}

/**
 * Transport that sends and receives SyncMessage objects over a
 * BroadcastChannel scoped to a single presentation session.
 */
export class BroadcastChannelTransport {
    private readonly channel: BroadcastChannelLike
    private readonly subscribers = new Set<MessageSubscriber>()
    private readonly sessionId: string
    private closed = false

    /**
     * @param sessionId - The presentation session this transport belongs to.
     * @param provider - Optional BroadcastChannel factory for testing.
     */
    constructor(
        sessionId: string,
        provider: BroadcastChannelProvider = defaultProvider
    ) {
        this.sessionId = sessionId
        const name = channelNameFor(sessionId)
        this.channel = provider.createChannel(name)
        this.channel.onmessage = (event: MessageEvent) => {
            this.handleMessage(event.data)
        }
    }

    /**
     * Send a SyncMessage to all peers on the same channel.
     *
     * Messages sent by this transport instance are not delivered to its own
     * subscribers (BroadcastChannel does not loop back).
     */
    send(message: SyncMessage): void {
        if (this.closed) {
            return
        }
        // Reject messages that don't belong to this session
        if (message.sessionId !== this.sessionId) {
            return
        }
        this.channel.postMessage(message)
    }

    /**
     * Subscribe to incoming messages. Returns an unsubscribe function.
     */
    subscribe(subscriber: MessageSubscriber): () => void {
        this.subscribers.add(subscriber)
        return () => {
            this.subscribers.delete(subscriber)
        }
    }

    /**
     * Close the transport and release resources.
     *
     * This method is idempotent: calling it multiple times is safe.
     * After closing, no further messages are delivered to subscribers.
     */
    close(): void {
        if (this.closed) {
            return
        }
        this.closed = true
        this.channel.close()
        this.subscribers.clear()
    }

    // ------------------------------------------------------------------
    // Private
    // ------------------------------------------------------------------

    private handleMessage(data: unknown): void {
        if (this.closed) {
            return
        }

        // Validate the message structure
        if (!isSyncMessage(data)) {
            return
        }

        // Ignore messages from other sessions
        if (data.sessionId !== this.sessionId) {
            return
        }

        for (const subscriber of this.subscribers) {
            subscriber(data)
        }
    }
}
