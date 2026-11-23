import { describe, it, expect } from 'vitest'
import { detectRole } from './role-detection'

describe('detectRole', () => {
    it('defaults to presenter when no query string is provided', () => {
        expect(detectRole('')).toBe('presenter')
    })

    it('defaults to presenter when there is no role parameter', () => {
        expect(detectRole('?foo=bar')).toBe('presenter')
    })

    it('returns presenter for explicit ?role=presenter', () => {
        expect(detectRole('?role=presenter')).toBe('presenter')
    })

    it('returns audience for explicit ?role=audience', () => {
        expect(detectRole('?role=audience')).toBe('audience')
    })

    it('defaults to presenter for unknown role values', () => {
        expect(detectRole('?role=unknown')).toBe('presenter')
    })

    it('defaults to presenter for empty role value', () => {
        expect(detectRole('?role=')).toBe('presenter')
    })

    it('handles role parameter with other query params', () => {
        expect(detectRole('?foo=bar&role=audience&baz=qux')).toBe('audience')
        expect(detectRole('?foo=bar&role=presenter&baz=qux')).toBe('presenter')
    })
})
