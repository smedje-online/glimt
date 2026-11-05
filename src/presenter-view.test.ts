import { describe, expect, it } from 'vitest'
import {
    calculateProgress,
    formatSlideCounter,
    nextSlideIndex
} from './presenter-view'

// ---------------------------------------------------------------------------
// Progress calculation
// ---------------------------------------------------------------------------

describe('calculateProgress', () => {
    it('returns 0% for empty presentations', () => {
        expect(calculateProgress(0, 0)).toBe(0)
    })

    it('returns 100% for single-slide presentation', () => {
        expect(calculateProgress(0, 1)).toBe(100)
    })

    it('returns correct progress for first slide', () => {
        expect(calculateProgress(0, 8)).toBe(12.5)
    })

    it('returns correct progress for middle slide', () => {
        expect(calculateProgress(3, 8)).toBe(50)
    })

    it('returns 100% for final slide', () => {
        expect(calculateProgress(7, 8)).toBe(100)
    })

    it('handles large presentations', () => {
        expect(calculateProgress(31, 32)).toBe(100)
        expect(calculateProgress(0, 32)).toBe(3.125)
    })
})

// ---------------------------------------------------------------------------
// Slide counter formatting
// ---------------------------------------------------------------------------

describe('formatSlideCounter', () => {
    it('uses one-based numbering', () => {
        expect(formatSlideCounter(0, 8)).toBe('1 / 8')
    })

    it('shows correct counter for middle slide', () => {
        expect(formatSlideCounter(3, 8)).toBe('4 / 8')
    })

    it('shows correct counter for final slide', () => {
        expect(formatSlideCounter(7, 8)).toBe('8 / 8')
    })

    it('handles single-slide presentation', () => {
        expect(formatSlideCounter(0, 1)).toBe('1 / 1')
    })

    it('handles empty presentation', () => {
        expect(formatSlideCounter(0, 0)).toBe('1 / 0')
    })
})

// ---------------------------------------------------------------------------
// Next slide index
// ---------------------------------------------------------------------------

describe('nextSlideIndex', () => {
    it('returns next index when not at end', () => {
        expect(nextSlideIndex(0, 5)).toBe(1)
        expect(nextSlideIndex(2, 5)).toBe(3)
    })

    it('returns -1 at the final slide', () => {
        expect(nextSlideIndex(4, 5)).toBe(-1)
    })

    it('returns -1 for single-slide presentation', () => {
        expect(nextSlideIndex(0, 1)).toBe(-1)
    })

    it('returns -1 for empty presentation', () => {
        expect(nextSlideIndex(0, 0)).toBe(-1)
    })
})
