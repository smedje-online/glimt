import { describe, expect, it } from 'vitest'
import MarkdownIt from 'markdown-it'
import { parseDocument } from './document'

const markdownIt = new MarkdownIt({ html: false, linkify: true, typographer: false })

describe('Markdown context under fenced-note rules', () => {
    it('keeps HTML comment markers public and does not change their Markdown rank', () => {
        const source = '<!-- public --> Visible\n\n## Heading'
        const document = parseDocument(source)

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].markdown).toBe(source)
        expect(document.slides[0].rank).toBe(1)
        expect(markdownIt.render(document.slides[0].renderedMarkdown)).toContain('&lt;!-- public --&gt;')
        expect(document.diagnostics).toEqual([])
    })

    it('keeps comment-like text in fenced, indented, and inline code', () => {
        const source = [
            '# Code examples',
            '',
            '```html',
            '<!-- CODE_LITERAL fenced -->',
            '```',
            '',
            '    <!-- CODE_LITERAL indented -->',
            '',
            'Use ``<!-- CODE_LITERAL inline -->``.'
        ].join('\n')
        const document = parseDocument(source)

        for (const marker of ['CODE_LITERAL fenced', 'CODE_LITERAL indented', 'CODE_LITERAL inline']) {
            expect(document.slides[0].renderedMarkdown).toContain(marker)
        }
        expect(document.diagnostics).toEqual([])
    })

    it('retains private Markdown with backticks as an independent note body', () => {
        const source = '~~~notes META\n`PRIVATE` and ``more``\n~~~'
        const document = parseDocument(source)

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].renderedMarkdown).toBe('')
        expect(document.slides[0].notes).toEqual([
            { location: { line: 1 }, info: 'notes META', markdown: '`PRIVATE` and ``more``\n' }
        ])
        expect(document.diagnostics).toEqual([])
    })

    it('uses only actual top-level separator tokens around public comment text', () => {
        const noteSeparated = parseDocument('# A\n~~~notes\nPRIVATE\n~~~\n  --- \t\n## B')
        expect(noteSeparated.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
        expect(noteSeparated.slides.map(slide => slide.renderedMarkdown)).toEqual(['# A', '## B'])

        const commentText = '# A\n--- <!-- public -->\n## Child'
        const combined = parseDocument(commentText)
        expect(combined.slides).toHaveLength(1)
        expect(combined.slides[0].markdown).toBe(commentText)
        expect(combined.diagnostics).toEqual([])
    })

    it('preserves multiline inline code and following slides with production Markdown options', () => {
        const fixtures = [
            '`alpha\n<!-- literal\nomega`\n\n---\n## Next',
            '``alpha\n<!-- literal\nwith ` and ```\nomega``\n\n---\n## Next'
        ]

        for (const source of fixtures) {
            const document = parseDocument(source)
            const firstSlideSource = source.slice(0, source.lastIndexOf('\n\n---\n')).trim()
            expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
            expect(document.slides[0].renderedMarkdown).toBe(firstSlideSource)
            expect(markdownIt.render(document.slides[0].renderedMarkdown)).toBe(markdownIt.render(firstSlideSource))
            expect(document.slides[1].renderedMarkdown).toBe('## Next')
            expect(document.diagnostics).toEqual([])
        }
    })

    it('does not reclassify public headings or separators inside a valid note body', () => {
        const source = [
            '# Public',
            '---',
            '~~~~notes',
            '~~~',
            '# PRIVATE',
            '---',
            '~~~',
            '~~~~',
            '## Next'
        ].join('\n')
        const document = parseDocument(source)

        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
        expect(document.slides[1].notes[0].markdown).toBe('~~~\n# PRIVATE\n---\n~~~\n')
        expect(document.slides[1].renderedMarkdown).toBe('## Next')
        expect(document.diagnostics).toEqual([])
    })
})