import { describe, expect, it } from 'vitest'
import MarkdownIt from 'markdown-it'
import { parseDocument } from './document'

const markdownIt = new MarkdownIt({ html: false, linkify: true, typographer: false })

function render(markdown: string): string {
    return markdownIt.render(markdown)
}

describe('R2 regression mechanisms under current fenced-note rules', () => {
    it('preserves adjacent note ownership and public paragraph/code boundaries', () => {
        const source = '# Root\n~~~notes FIRST\none\n~~~\n~~~notes SECOND\ntwo\n~~~\n## Child'
        const document = parseDocument(source)

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].notes).toEqual([
            { location: { line: 2 }, info: 'notes FIRST', markdown: 'one\n' },
            { location: { line: 5 }, info: 'notes SECOND', markdown: 'two\n' }
        ])
        expect(render(document.slides[0].renderedMarkdown)).toBe(render('# Root\n\n## Child'))

        const continuation = parseDocument('Public\n~~~notes\nPRIVATE\n~~~\n    code')
        expect(render(continuation.slides[0].renderedMarkdown)).toBe(render('Public\n\n    code'))
        expect(continuation.slides[0].notes).toHaveLength(1)
        expect(continuation.diagnostics).toEqual([])

        const afterQuote = parseDocument('> quote\n\n~~~notes\nPRIVATE\n~~~\n## Public')
        expect(afterQuote.slides).toHaveLength(1)
        expect(afterQuote.slides[0].notes).toEqual([
            { location: { line: 3 }, info: 'notes', markdown: 'PRIVATE\n' }
        ])
        expect(render(afterQuote.slides[0].renderedMarkdown)).toBe(render('> quote\n\n## Public'))
        expect(afterQuote.diagnostics).toEqual([])

        const openContinuation = parseDocument('Public\n~~~notes\nfirst\n~~~\n~~~notes\nPRIVATE\n\n---\n## Next')
        expect(openContinuation.slides).toEqual([])
        expect(openContinuation.diagnostics[0]).toMatchObject({
            code: 'UNCLOSED_NOTE',
            severity: 'error',
            location: { line: 5 }
        })

        const laterSource = '# Top\n---\nPublic\n~~~notes\nPRIVATE\n~~~\n\n~~~html\n<!-- literal -->\n~~~\n---\n## Next'
        const later = parseDocument(laterSource)
        expect(later.slides.map(slide => slide.reference)).toEqual(['1', '2', '2.1'])
        expect(later.slides[1].notes).toHaveLength(1)
        expect(render(later.slides[1].renderedMarkdown)).toBe(render('Public\n\n~~~html\n<!-- literal -->\n~~~'))
        expect(later.diagnostics).toEqual([])
    })

    it('keeps the original Markdown rendering for former autolink substitutions', () => {
        const fixtures = [
            '<note:`<!--literal`>\n\n---\n## Next',
            '<note:`<!--literal-->`>\n\n---\n## Next',
            '<https://example.invalid/`<!--literal`>\n\n---\n## Next'
        ]

        for (const source of fixtures) {
            const boundary = source.lastIndexOf('\n\n---\n')
            const first = source.slice(0, boundary).trim()
            const document = parseDocument(source)

            expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
            expect(document.slides[0].renderedMarkdown).toBe(first)
            expect(render(document.slides[0].renderedMarkdown)).toBe(render(first))
            expect(document.slides[1].renderedMarkdown).toBe('## Next')
            expect(document.diagnostics).toEqual([])
        }
    })

    it('preserves image alt text, inline code and the following slide', () => {
        const fixtures = [
            '![`<!-- literal`](/absent.png)\n\n---\n## Next',
            '![`<!-- literal -->`](/absent.png)\n\n---\n## Next',
            '[``<!-- literal``](/target) <!-- PRIVATE -->\n\n---\n## Next'
        ]

        for (const source of fixtures) {
            const boundary = source.lastIndexOf('\n\n---\n')
            const first = source.slice(0, boundary).trim()
            const document = parseDocument(source)
            const html = render(document.slides[0].renderedMarkdown)

            expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
            expect(document.slides[0].renderedMarkdown).toBe(first)
            expect(html).toBe(render(first))
            if (first.startsWith('![')) expect(html).toContain('<img')
            expect(document.slides[1].renderedMarkdown).toBe('## Next')
            expect(document.diagnostics).toEqual([])
        }
    })

    it('retains multiline inline code and escaped backslashes without changing HTML', () => {
        const fixtures = [
            '`alpha\n<!-- literal\nomega`\n\n---\n## Next',
            '``alpha\n<!-- literal\nwith ` and ```\nomega``\n\n---\n## Next',
            '`alpha <!-- literal \\`\n\n---\n## Next'
        ]

        for (const source of fixtures) {
            const boundary = source.lastIndexOf('\n\n---\n')
            const first = source.slice(0, boundary).trim()
            const document = parseDocument(source)
            expect(document.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
            expect(render(document.slides[0].renderedMarkdown)).toBe(render(first))
            expect(document.slides[1].renderedMarkdown).toBe('## Next')
            expect(document.diagnostics).toEqual([])
        }
    })
})