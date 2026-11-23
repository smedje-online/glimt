import { describe, expect, it } from 'vitest'
import {
    createPresenterClosed,
    createStateRequest,
    createStateUpdate,
    isPresentationState,
    isPresenterClosedMessage,
    isStateRequestMessage,
    isStateUpdateMessage,
    isSyncMessage,
    type SyncMessage
} from './protocol'

describe('Synchronization Protocol', () => {
    const sessionId = 'session-123'

    describe('Factory functions', () => {
        it('creates a valid STATE_REQUEST message', () => {
            const message = createStateRequest(sessionId)
            expect(message).toEqual({
                type: 'STATE_REQUEST',
                sessionId: 'session-123'
            })
        })

        it('creates a valid STATE_UPDATE message', () => {
            const message = createStateUpdate(sessionId, { activeIndex: 2 })
            expect(message).toEqual({
                type: 'STATE_UPDATE',
                sessionId: 'session-123',
                state: {
                    activeIndex: 2
                }
            })
        })

        it('creates a valid STATE_UPDATE message with hiddenIndices', () => {
            const message = createStateUpdate(sessionId, { activeIndex: 2, hiddenIndices: [0, 3] })
            expect(message).toEqual({
                type: 'STATE_UPDATE',
                sessionId: 'session-123',
                state: {
                    activeIndex: 2,
                    hiddenIndices: [0, 3]
                }
            })
        })

        it('creates a valid PRESENTER_CLOSED message', () => {
            const message = createPresenterClosed(sessionId)
            expect(message).toEqual({
                type: 'PRESENTER_CLOSED',
                sessionId: 'session-123'
            })
        })
    })

    describe('Discriminated union narrowing', () => {
        it('discriminates message types correctly', () => {
            const messages: SyncMessage[] = [
                createStateRequest(sessionId),
                createStateUpdate(sessionId, { activeIndex: 3 }),
                createPresenterClosed(sessionId)
            ]

            const results = messages.map(msg => {
                switch (msg.type) {
                    case 'STATE_REQUEST':
                        return `request:${msg.sessionId}`
                    case 'STATE_UPDATE':
                        return `update:${msg.sessionId}:${msg.state.activeIndex}`
                    case 'PRESENTER_CLOSED':
                        return `closed:${msg.sessionId}`
                }
            })

            expect(results).toEqual([
                'request:session-123',
                'update:session-123:3',
                'closed:session-123'
            ])
        })
    })

    describe('Type guards & validation', () => {
        it('validates presentation state', () => {
            expect(isPresentationState({ activeIndex: 0 })).toBe(true)
            expect(isPresentationState({ activeIndex: 42 })).toBe(true)
            expect(isPresentationState(null)).toBe(false)
            expect(isPresentationState(undefined)).toBe(false)
            expect(isPresentationState({})).toBe(false)
            expect(isPresentationState({ activeIndex: -1 })).toBe(false)
            expect(isPresentationState({ activeIndex: 1.5 })).toBe(false)
            expect(isPresentationState({ activeIndex: '0' })).toBe(false)
            expect(isPresentationState({ activeIndex: NaN })).toBe(false)
        })

        it('validates presentation state with hiddenIndices', () => {
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: [] })).toBe(true)
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: [1, 3] })).toBe(true)
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: [0] })).toBe(true)
            // Invalid hiddenIndices
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: 'bad' })).toBe(false)
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: [1, -1] })).toBe(false)
            expect(isPresentationState({ activeIndex: 0, hiddenIndices: [1, 2.5] })).toBe(false)
        })

        it('validates STATE_REQUEST messages', () => {
            const msg = createStateRequest(sessionId)
            expect(isSyncMessage(msg)).toBe(true)
            expect(isStateRequestMessage(msg)).toBe(true)
            expect(isStateUpdateMessage(msg)).toBe(false)
            expect(isPresenterClosedMessage(msg)).toBe(false)
        })

        it('validates STATE_UPDATE messages', () => {
            const msg = createStateUpdate(sessionId, { activeIndex: 0 })
            expect(isSyncMessage(msg)).toBe(true)
            expect(isStateUpdateMessage(msg)).toBe(true)
            expect(isStateRequestMessage(msg)).toBe(false)
            expect(isPresenterClosedMessage(msg)).toBe(false)
        })

        it('validates PRESENTER_CLOSED messages', () => {
            const msg = createPresenterClosed(sessionId)
            expect(isSyncMessage(msg)).toBe(true)
            expect(isPresenterClosedMessage(msg)).toBe(true)
            expect(isStateRequestMessage(msg)).toBe(false)
            expect(isStateUpdateMessage(msg)).toBe(false)
        })

        it('rejects null, non-objects, and missing or empty sessionId', () => {
            expect(isSyncMessage(null)).toBe(false)
            expect(isSyncMessage(undefined)).toBe(false)
            expect(isSyncMessage('string')).toBe(false)
            expect(isSyncMessage(123)).toBe(false)
            expect(isSyncMessage({})).toBe(false)
            expect(isSyncMessage({ type: 'STATE_REQUEST' })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_REQUEST', sessionId: '' })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_REQUEST', sessionId: 123 })).toBe(false)
        })

        it('rejects unknown message types', () => {
            expect(isSyncMessage({ type: 'UNKNOWN', sessionId })).toBe(false)
        })

        it('rejects malformed STATE_UPDATE payloads', () => {
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId, state: null })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId, state: {} })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId, state: { activeIndex: '0' } })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId, state: { activeIndex: -1 } })).toBe(false)
            expect(isSyncMessage({ type: 'STATE_UPDATE', sessionId, state: { activeIndex: 1.5 } })).toBe(false)
        })

        it('rejects STATE_UPDATE with invalid hiddenIndices', () => {
            expect(isSyncMessage({
                type: 'STATE_UPDATE', sessionId,
                state: { activeIndex: 0, hiddenIndices: 'bad' }
            })).toBe(false)
            expect(isSyncMessage({
                type: 'STATE_UPDATE', sessionId,
                state: { activeIndex: 0, hiddenIndices: [1, -1] }
            })).toBe(false)
            expect(isSyncMessage({
                type: 'STATE_UPDATE', sessionId,
                state: { activeIndex: 0, hiddenIndices: [1, 2.5] }
            })).toBe(false)
        })

        it('accepts STATE_UPDATE with valid hiddenIndices', () => {
            expect(isSyncMessage({
                type: 'STATE_UPDATE', sessionId,
                state: { activeIndex: 0, hiddenIndices: [1, 3] }
            })).toBe(true)
            expect(isSyncMessage({
                type: 'STATE_UPDATE', sessionId,
                state: { activeIndex: 0, hiddenIndices: [] }
            })).toBe(true)
        })
    })
})
