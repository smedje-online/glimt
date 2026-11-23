/**
 * Synchronization protocol types for Glimt.
 *
 * Defines the contract for communication between Presenter (authoritative state owner)
 * and Audience Views (read-only followers) across windows/contexts.
 */

/**
 * Authoritative presentation state payload.
 * Contains the active slide index and optional visibility information.
 */
export interface PresentationState {
    activeIndex: number
    /**
     * Array of hidden slide indices (zero-based).
     * Empty array or undefined means all slides are visible.
     */
    hiddenIndices?: number[]
}

/**
 * Message types supported by the synchronization protocol.
 */
export type SyncMessageType =
    | 'STATE_REQUEST'
    | 'STATE_UPDATE'
    | 'PRESENTER_CLOSED'

/**
 * Sent by an Audience View when joining or reconnecting to request the current state.
 */
export interface StateRequestMessage {
    type: 'STATE_REQUEST'
    sessionId: string
}

/**
 * Sent by the Presenter to broadcast the authoritative presentation state.
 */
export interface StateUpdateMessage {
    type: 'STATE_UPDATE'
    sessionId: string
    state: PresentationState
}

/**
 * Sent by the Presenter to notify followers of a controlled shutdown.
 */
export interface PresenterClosedMessage {
    type: 'PRESENTER_CLOSED'
    sessionId: string
}

/**
 * Discriminated union of all synchronization protocol messages.
 */
export type SyncMessage =
    | StateRequestMessage
    | StateUpdateMessage
    | PresenterClosedMessage

/**
 * Factory functions to create protocol messages.
 */
export function createStateRequest(sessionId: string): StateRequestMessage {
    return {
        type: 'STATE_REQUEST',
        sessionId
    }
}

export function createStateUpdate(
    sessionId: string,
    state: PresentationState
): StateUpdateMessage {
    return {
        type: 'STATE_UPDATE',
        sessionId,
        state
    }
}

export function createPresenterClosed(sessionId: string): PresenterClosedMessage {
    return {
        type: 'PRESENTER_CLOSED',
        sessionId
    }
}

/**
 * Runtime type guards for protocol messages and state.
 */
export function isPresentationState(value: unknown): value is PresentationState {
    if (typeof value !== 'object' || value === null) {
        return false
    }

    const candidate = value as Record<string, unknown>
    const hasValidActiveIndex =
        typeof candidate.activeIndex === 'number' &&
        Number.isInteger(candidate.activeIndex) &&
        candidate.activeIndex >= 0

    if (!hasValidActiveIndex) {
        return false
    }

    // hiddenIndices is optional; if present, it must be an array of non-negative integers
    if ('hiddenIndices' in candidate) {
        const indices = candidate.hiddenIndices
        if (!Array.isArray(indices)) {
            return false
        }
        for (const idx of indices) {
            if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0) {
                return false
            }
        }
    }

    return true
}

export function isSyncMessage(value: unknown): value is SyncMessage {
    if (typeof value !== 'object' || value === null) {
        return false
    }

    const candidate = value as Record<string, unknown>
    if (typeof candidate.sessionId !== 'string' || candidate.sessionId.length === 0) {
        return false
    }

    switch (candidate.type) {
        case 'STATE_REQUEST':
            return true
        case 'PRESENTER_CLOSED':
            return true
        case 'STATE_UPDATE':
            return isPresentationState(candidate.state)
        default:
            return false
    }
}

export function isStateRequestMessage(value: unknown): value is StateRequestMessage {
    return isSyncMessage(value) && value.type === 'STATE_REQUEST'
}

export function isStateUpdateMessage(value: unknown): value is StateUpdateMessage {
    return isSyncMessage(value) && value.type === 'STATE_UPDATE'
}

export function isPresenterClosedMessage(value: unknown): value is PresenterClosedMessage {
    return isSyncMessage(value) && value.type === 'PRESENTER_CLOSED'
}
