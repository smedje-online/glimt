import { describe, expect, it } from 'vitest'
import { parseDocument } from './document'

describe('parseDocument', () => {
    it('returns one slide when the document has no separator', () => {
        expect(parseDocument('# Introduction\n\nSome content').slides).toEqual([
            { index: 0, markdown: '# Introduction\n\nSome content' }
        ])
    })

    it('splits on a top-level thematic break', () => {
        expect(parseDocument('# First\n\n---\n\n# Second').slides).toEqual([
            { index: 0, markdown: '# First' },
            { index: 1, markdown: '# Second' }
        ])
    })

    it('splits on multiple thematic breaks', () => {
        expect(parseDocument('First\n\n---\n\nSecond\n\n***\n\nThird').slides).toEqual([
            { index: 0, markdown: 'First' },
            { index: 1, markdown: 'Second' },
            { index: 2, markdown: 'Third' }
        ])
    })

    it('does not split on a Setext heading underline', () => {
        const markdown = 'A heading\n---\n\nBody text'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('does not split on a thematic break inside a fenced code block', () => {
        const markdown = 'Before\n\n```\n---\n```\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('does not split on a thematic break inside an indented code block', () => {
        const markdown = 'Before\n\n    ---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('does not split on a thematic break indented with a tab', () => {
        const markdown = 'Before\n\n\t---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('keeps multiple separator-like lines in an indented code block', () => {
        const markdown = 'Before\n\n    ---\n    ***\n    ___\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('recognizes a thematic break indented with three spaces', () => {
        expect(parseDocument('Before\n\n   ---\n\nAfter').slides).toEqual([
            { index: 0, markdown: 'Before' },
            { index: 1, markdown: 'After' }
        ])
    })

    it('splits on a thematic break after an indented code block', () => {
        expect(parseDocument('Before\n\n    code\n\n---\n\nAfter').slides).toEqual([
            { index: 0, markdown: 'Before\n\n    code' },
            { index: 1, markdown: 'After' }
        ])
    })

    it('does not split on a thematic break inside a blockquote', () => {
        const markdown = 'Before\n\n> Quoted text\n>\n> ---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('ignores empty slides around consecutive thematic breaks', () => {
        expect(parseDocument('---\n\nFirst\n\n---\n---\n\nSecond\n\n---').slides).toEqual([
            { index: 0, markdown: 'First' },
            { index: 1, markdown: 'Second' }
        ])
    })

    it('returns no slides for an empty document', () => {
        expect(parseDocument('').slides).toEqual([])
    })

    it.each([
        { name: 'LF', markdown: ' \n\t \n' },
        { name: 'CRLF', markdown: ' \r\n\t \r\n' },
        { name: 'CR', markdown: ' \r\t \r' },
        { name: 'Unicode whitespace', markdown: '\u00a0\u2003\t' }
    ])('returns no slides for a whitespace-only document with $name line endings', ({ markdown }) => {
        expect(parseDocument(markdown).slides).toEqual([])
    })

    it('returns no slides when a document contains only thematic breaks and whitespace', () => {
        expect(parseDocument(' \n---\n\t\n***\n \n___\r\n').slides).toEqual([])
    })

    it('splits on an alternative thematic break', () => {
        expect(parseDocument('First\n\n___\n\nSecond').slides).toEqual([
            { index: 0, markdown: 'First' },
            { index: 1, markdown: 'Second' }
        ])
    })

    it('assigns sequential zero-based indices to slides', () => {
        const slides = parseDocument('One\n\n---\n\nTwo\n\n---\n\nThree').slides

        expect(slides.map(slide => slide.index)).toEqual([0, 1, 2])
    })

    it.each([
        { name: 'LF', lineEnding: '\n' },
        { name: 'CRLF', lineEnding: '\r\n' }
    ])('handles $name line endings', ({ lineEnding }) => {
        const markdown = ['# First', '', '---', '', '# Second'].join(lineEnding)

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown: '# First' },
            { index: 1, markdown: '# Second' }
        ])
    })
})