import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseDocument } from './document'

describe('v0.4 document model', () => {
    it('splits only on a top-level three-hyphen line and preserves Setext headings', () => {
        const setext = parseDocument('Prose immediately followed by a Setext underline\n---')
        expect(setext.slides).toHaveLength(1)
        expect(setext.slides[0].rank).toBe(2)

        const document = parseDocument('# A\n---\n## B')
        expect(document.slides.map(slide => slide.markdown)).toEqual(['# A', '## B'])
        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
    })

    it('accepts separator whitespace but not other rules or nested/code examples', () => {
        const document = parseDocument([
            '# First',
            '   ---  \t',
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
            '```',
            '    ---',
            'Last'
        ].join('\n'))

        expect(document.slides).toHaveLength(2)
        expect(document.slides[0].markdown).toBe('# First')
        expect(document.slides[1].markdown).toBe('Second\n----\n- - -\n***\n___\n- item\n  ---\n> ---\n```md\n---\n```\n    ---\nLast')
    })

    it('preserves initial code indentation and removes only outer blank lines', () => {
        const document = parseDocument('  \n---\n    const value = 1\n\n---\n\n')
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].markdown).toBe('    const value = 1')
    })

    it('keeps internal blank segments as real slides while discarding edge blanks', () => {
        const document = parseDocument('---\n# A\n---\n---\n---\n## B\n---')
        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '2', '3', '3.1'])
        expect(document.slides.map(slide => slide.renderedMarkdown)).toEqual(['# A', '', '', '## B'])
        expect(document.diagnostics).toEqual([])
    })

    it('retains notes-only edge slides without rendering their private bodies', () => {
        const document = parseDocument('~~~notes\nprivate first\n~~~\n---\n# Main\n---\n~~~notes\nprivate last\n~~~')
        expect(document.slides.map(slide => slide.renderedMarkdown)).toEqual(['', '# Main', ''])
        expect(document.slides[0].notes[0].markdown).toBe('private first\n')
        expect(document.slides[2].notes[0].markdown).toBe('private last\n')
        expect(parseDocument('~~~notes\nprivate document\n~~~').slides.map(slide => slide.renderedMarkdown)).toEqual([''])
    })

    it('ignores boundaries and headings inside a valid note body', () => {
        const document = parseDocument([
            '# First',
            '---',
            '~~~~notes',
            '# Not a heading',
            '---',
            '~~~notes',
            'text',
            '~~~',
            '~~~~',
            '## Second',
        ].join('\n'))

        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
        expect(document.slides[1].notes[0].markdown).toBe('# Not a heading\n---\n~~~notes\ntext\n~~~\n')
        expect(document.slides[1].renderedMarkdown).toBe('## Second')
        expect(document.diagnostics).toEqual([])
    })

    it('sets rank after leading notes but not after leading prose', () => {
        expect(parseDocument('~~~notes\nnote\n~~~\n## H2').slides[0].rank).toBe(2)
        expect(parseDocument('Prose first\n## H2').slides[0].rank).toBe(1)
    })

    it('does not interpret fenced Markdown examples inside notes as structure', () => {
        const document = parseDocument([
            '# Visible',
            '~~~~notes',
            '~~~md',
            '---',
            '## Private heading',
            '~~~',
            '~~~~',
            '## Visible child'
        ].join('\n'))
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].rank).toBe(1)
        expect(document.slides[0].renderedMarkdown).not.toContain('Private heading')
        expect(document.slides[0].renderedMarkdown).toContain('Visible child')
        expect(document.slides[0].notes).toHaveLength(1)
    })

    it('preserves literal comment syntax in code blocks and inline code', () => {
        const document = parseDocument([
            '# Code',
            '',
            '`<!-- inline -->`',
            '',
            '```html',
            '<!-- literal -->',
            '## literal heading',
            '---',
            '```'
        ].join('\n'))

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].renderedMarkdown).toContain('<!-- inline -->')
        expect(document.slides[0].renderedMarkdown).toContain('<!-- literal -->')
        expect(document.slides[0].renderedMarkdown).toContain('## literal heading')
    })

    it('assigns inherited ranks, nearest parents, depth and stable sibling references', () => {
        const document = parseDocument([
            '## A',
            '---',
            '## B',
            '---',
            '### C',
            '---',
            '# D',
            '---',
            '## E'
        ].join('\n'))

        expect(document.slides.map(({ rank, depth, parentIndex, reference }) => ({ rank, depth, parentIndex, reference }))).toEqual([
            { rank: 2, depth: 0, parentIndex: null, reference: '1' },
            { rank: 2, depth: 0, parentIndex: null, reference: '2' },
            { rank: 3, depth: 1, parentIndex: 1, reference: '2.1' },
            { rank: 1, depth: 0, parentIndex: null, reference: '3' },
            { rank: 2, depth: 1, parentIndex: 3, reference: '3.1' }
        ])
    })

    it('inherits rank for unheaded and blank slides and diagnoses skipped ranks', () => {
        const inherited = parseDocument('Unheaded\n\n---\n## H2\n---\nUnheaded child\n\n---\n### H3')
        expect(inherited.slides.map(({ rank, reference }) => [rank, reference])).toEqual([
            [1, '1'], [2, '1.1'], [2, '1.2'], [3, '1.2.1']
        ])

        const skipped = parseDocument('# Root\n---\n#### Deep')
        expect(skipped.slides[1].parentIndex).toBe(0)
        expect(skipped.slides[1].depth).toBe(1)
        expect(skipped.diagnostics).toContainEqual(expect.objectContaining({
            code: 'RANK_GAP',
            severity: 'warning',
            location: expect.objectContaining({ line: 3 })
        }))
    })

    it('supports all six heading ranks and returns a diagnostic for zero slides', () => {
        const document = parseDocument('# H1\n---\n## H2\n---\n### H3\n---\n#### H4\n---\n##### H5\n---\n###### H6')
        expect(document.slides.map(slide => slide.rank)).toEqual([1, 2, 3, 4, 5, 6])
        expect(parseDocument(' \n---\n \n---\n').diagnostics).toContainEqual(expect.objectContaining({
            code: 'EMPTY_DOCUMENT',
            severity: 'error'
        }))
    })

    it('loads the HTTP/API demo with private notes without splitting its agenda from the opening', () => {
        const source = readFileSync(new URL('./demos/09-slides-HTTP-API-glimt.md', import.meta.url), 'utf8')
        const document = parseDocument(source)
        expect(document.slides[0].reference).toBe('1')
        expect(document.slides[1].reference).toBe('1.1')
        expect(document.slides[1].markdown).toContain('Dagens program')
        expect(document.slides.flatMap(slide => slide.notes)).toHaveLength(26)
        expect(source).not.toContain('<!-- Underviser-note:')
    })

    it('keeps the overflow example teacher note private', () => {
        const source = readFileSync(new URL('./demos/demo-overflow.md', import.meta.url), 'utf8')
        const document = parseDocument(source)
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].notes).toHaveLength(1)
        expect(document.slides[0].renderedMarkdown).not.toContain('Underviser-note')
        expect(document.slides[0].notes[0].markdown).toContain('Underviser-note:')
        expect(source).not.toContain('<!-- Underviser-note:')
    })

    it('loads the unchanged Introducing Glimt demo as 19 slides and five roots', () => {
        const source = readFileSync(new URL('./demos/introducing-glimt.md', import.meta.url), 'utf8')
        const document = parseDocument(source)
        const roots = document.slides.filter(slide => slide.parentIndex === null)

        expect(document.slides).toHaveLength(19)
        expect(roots).toHaveLength(5)
        expect(document.slides.find(slide => slide.reference === '3.2')?.markdown).toContain('## The missing page')
        expect(document.slides.find(slide => slide.reference === '3.3')?.markdown).toContain('The missing page')
        expect(document.slides.find(slide => slide.reference === '3.3.1')?.markdown).toContain('The clue is in the reply')
        expect(roots[4].markdown).toContain('Present freely.')
    })
})