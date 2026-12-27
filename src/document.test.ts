import { describe, expect, it } from 'vitest'
import { parseDocument } from './document'

describe('parseDocument', () => {
    it('returns one structured slide when no separator is present', () => {
        const document = parseDocument('# Introduction\n\nSome content')
        expect(document.slides.map(slide => slide.markdown)).toEqual(['# Introduction\n\nSome content'])
        expect(document.slides[0]).toMatchObject({ rank: 1, depth: 0, parentIndex: null, reference: '1' })
        expect(document.diagnostics).toEqual([])
    })

    it('uses only exact three-hyphen top-level thematic breaks', () => {
        const document = parseDocument([
            '# First',
            '   --- \t',
            'Second',
            '----',
            '- - -',
            '***',
            '___',
            '- item',
            '  ---',
            '> ---',
            '```md',
            '---',
            '```'
        ].join('\n'))

        expect(document.slides.map(slide => slide.markdown)).toEqual([
            '# First',
            'Second\n----\n- - -\n***\n___\n- item\n  ---\n> ---\n```md\n---\n```'
        ])
    })

    it('preserves Setext headings and splits between adjacent ATX headings', () => {
        const setext = parseDocument('A heading\n---\n\nBody text')
        expect(setext.slides).toHaveLength(1)
        expect(setext.slides[0].rank).toBe(2)

        const adjacent = parseDocument('# A\n---\n## B')
        expect(adjacent.slides.map(slide => slide.markdown)).toEqual(['# A', '## B'])
    })

    it('does not split on nested, fenced or indented examples', () => {
        const markdown = [
            'Before',
            '',
            '> ---',
            '',
            '- item',
            '  ---',
            '',
            '```md',
            '---',
            '## Not a heading',
            '```',
            '',
            '    ---',
            '    ## Not a heading either',
            '',
            'After'
        ].join('\n')
        expect(parseDocument(markdown).slides.map(slide => slide.markdown)).toEqual([markdown])
    })

    it('preserves meaningful indentation at the first line and normalizes line endings', () => {
        const document = parseDocument('  \r\n---\r\n    const value = 1\r\n\r\n---\r\n\r\n')
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].markdown).toBe('    const value = 1')
        expect(parseDocument('First\r\n\r\n---\r\n\r\nSecond').slides.map(slide => slide.markdown))
            .toEqual(['First', 'Second'])
    })

    it('discards edge blanks and preserves internal blank slides', () => {
        const document = parseDocument('---\n# A\n---\n---\n---\n## B\n---')
        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '2', '3', '3.1'])
        expect(document.slides.map(slide => slide.renderedMarkdown)).toEqual(['# A', '', '', '## B'])
    })

    it('allows zero slides and records an empty-document error', () => {
        const empty = parseDocument(' \n---\n\t\n---\r\n')
        expect(empty.slides).toEqual([])
        expect(empty.diagnostics).toContainEqual(expect.objectContaining({ code: 'EMPTY_DOCUMENT', severity: 'error' }))
        expect(parseDocument('\u00a0\u2003').slides).toEqual([])
    })

    it('retains note-only slides while keeping note bodies out of public Markdown', () => {
        const document = parseDocument('~~~notes\nprivate\n~~~\n---\n# Visible\n---\n~~~notes\n~~~')
        expect(document.slides.map(slide => slide.renderedMarkdown)).toEqual(['', '# Visible', ''])
        expect(document.slides[0].notes[0].markdown).toBe('private\n')
        expect(document.slides[0].markdown).toBe('')
        expect(document.diagnostics).toEqual([])
    })

    it('assigns effective heading ranks and sequential slide indices', () => {
        const document = parseDocument('# First\n---\n## Second\n---\n### Third')
        expect(document.slides.map(slide => slide.index)).toEqual([0, 1, 2])
        expect(document.slides.map(slide => slide.rank)).toEqual([1, 2, 3])
        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1', '1.1.1'])
    })
})

describe('public HTML marker semantics', () => {
    it('leaves HTML comment syntax in public Markdown with raw HTML disabled', () => {
        const input = 'Hello\n\n<!-- This is public text -->\n\nWorld'
        const document = parseDocument(input)

        expect(document.slides[0].markdown).toBe(input)
        expect(document.slides[0].renderedMarkdown).toBe(input)
        expect(document.diagnostics).toEqual([])
    })
})