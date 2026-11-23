/**
 * Synchronization layer connecting PresentationRuntime to BroadcastChannelTransport.
 *
 * Provides role-specific sync managers:
 * - PresenterSync: authoritative state owner, broadcasts changes and responds to requests.
 * - AudienceSync: read-only follower, requests state and applies updates.
 *
 * The sync layer sits between the runtime (state) and transport (messaging).
 * It does not parse Markdown, access the DOM, or manage navigation.
 */

import { PresentationRuntime } from './runtime'
import {
    createStateRequest,
    createStateUpdate,
    createPresenterClosed,
    isStateRequestMessage,
    isStateUpdateMessage,
    type PresentationState,
    type SyncMessage
} from './protocol'
import {
    BroadcastChannelTransport,
    type BroadcastChannelProvider
} from './transport'

// ---------------------------------------------------------------------------
// Presenter Sync
// ---------------------------------------------------------------------------

/**
 * Build a PresentationState object from the current runtime state.
 */
function buildState(runtime: PresentationRuntime): PresentationState {
    const hidden = runtime.hiddenIndices
    if (hidden.length > 0) {
        return { activeIndex: runtime.activeIndex, hiddenIndices: hidden }
    }
    return { activeIndex: runtime.activeIndex }
}

/**
 * Connects an authoritative PresentationRuntime to a BroadcastChannelTransport.
 *
 * Responsibilities:
 * - Publish STATE_UPDATE when the active slide changes.
 * - Publish STATE_UPDATE when visibility state changes.
 * - Respond to STATE_REQUEST with the current state.
 * - Send PRESENTER_CLOSED on disposal.
 * - Keep synchronization logic outside PresentationRuntime.
 */
export class PresenterSync {
    private readonly transport: BroadcastChannelTransport
    private readonly runtime: PresentationRuntime
    private readonly sessionId: string
    private readonly unsubscribeRuntime: () => void
    private readonly unsubscribeVisibility: () => void
    private disposed = false

    constructor(
        runtime: PresentationRuntime,
        sessionId: string,
        provider?: BroadcastChannelProvider
    ) {
        this.runtime = runtime
        this.sessionId = sessionId
        this.transport = new BroadcastChannelTransport(sessionId, provider)

        // Broadcast state changes on navigation
        this.unsubscribeRuntime = runtime.subscribe(() => {
            if (this.disposed) return
            this.transport.send(createStateUpdate(sessionId, buildState(runtime)))
        })

        // Broadcast state changes on visibility changes
        this.unsubscribeVisibility = runtime.subscribeVisibility(() => {
            if (this.disposed) return
            this.transport.send(createStateUpdate(sessionId, buildState(runtime)))
        })

        // Respond to incoming messages
        this.transport.subscribe(message => {
            if (this.disposed) return
            this.handleMessage(message)
        })
    }

    /**
     * Dispose the sync manager, stopping all communication.
     * Sends a best-effort PRESENTER_CLOSED notification.
     */
    dispose(): void {
        if (this.disposed) return
        this.disposed = true
        this.unsubscribeRuntime()
        this.unsubscribeVisibility()
        this.transport.send(createPresenterClosed(this.sessionId))
        this.transport.close()
    }

    private handleMessage(message: SyncMessage): void {
        if (isStateRequestMessage(message)) {
            // Respond with current state
            this.transport.send(createStateUpdate(this.sessionId, buildState(this.runtime)))
        }
    }
}

// ---------------------------------------------------------------------------
// Audience Sync
// ---------------------------------------------------------------------------

/**
 * Callback invoked when a valid state update is received.
 * Receives the active index and optional hidden slide indices.
 */
export type AudienceStateChangeHandler = (index: number, hiddenIndices: number[]) => void

/**
 * Connects a read-only Audience view to a Presenter via BroadcastChannelTransport.
 *
 * Responsibilities:
 * - Request the current state when joining a session.
 * - Apply valid STATE_UPDATE messages to update the displayed slide.
 * - Ignore invalid or out-of-range slide indices.
 * - Preserve the last displayed slide if Presenter disconnects.
 * - Never become authoritative.
 */
export class AudienceSync {
    private readonly transport: BroadcastChannelTransport
    private readonly sessionId: string
    private disposed = false

    /**
     * The last known active slide index from the Presenter.
     * Starts at -1 (unknown) until a valid STATE_UPDATE is received.
     */
    private _activeIndex = -1

    /**
     * The last known hidden slide indices.
     */
    private _hiddenIndices: number[] = []

    /**
     * Callback invoked when a valid state update is received.
     */
    onStateChange: AudienceStateChangeHandler | null = null

    constructor(
        sessionId: string,
        provider?: BroadcastChannelProvider
    ) {
        this.sessionId = sessionId
        this.transport = new BroadcastChannelTransport(sessionId, provider)

        // Subscribe to incoming messages
        this.transport.subscribe(message => {
            if (this.disposed) return
            this.handleMessage(message)
        })

        // Defer the initial state request so that onStateChange can be set first
        queueMicrotask(() => {
            if (!this.disposed) {
                this.requestState()
            }
        })
    }

    /**
     * Get the last known active slide index, or -1 if no state has been received.
     */
    get activeIndex(): number {
        return this._activeIndex
    }

    /**
     * Get the last known hidden slide indices.
     */
    get hiddenIndices(): number[] {
        return this._hiddenIndices
    }

    /**
     * Dispose the sync manager, stopping all communication.
     */
    dispose(): void {
        if (this.disposed) return
        this.disposed = true
        this.transport.close()
    }

    /**
     * Request the current state from the Presenter.
     * Useful for re-joining or re-syncing.
     */
    requestState(): void {
        if (this.disposed) return
        this.transport.send(createStateRequest(this.sessionId))
    }

    private handleMessage(message: SyncMessage): void {
        if (isStateUpdateMessage(message)) {
            this.applyState(message.state)
        }
        // PRESENTER_CLOSED is a best-effort notification; no action required.
        // The audience keeps the last displayed slide.
    }

    private applyState(state: PresentationState): void {
        const index = state.activeIndex

        // Validate: must be a non-negative integer
        if (!Number.isInteger(index) || index < 0) {
            return
        }

        // Note: We cannot validate against totalSlides here because AudienceSync
        // does not know the slide count. The caller (e.g., AudienceView) should
        // validate the index against the actual slide count before applying it.

        // Extract hidden indices
        const hiddenIndices = state.hiddenIndices ?? []

        this._activeIndex = index
        this._hiddenIndices = hiddenIndices
        if (this.onStateChange) {
            this.onStateChange(index, hiddenIndices)
        }
    }
}
