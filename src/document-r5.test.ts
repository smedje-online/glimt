import { describe, expect, it } from 'vitest'
import MarkdownIt from 'markdown-it'
import { parseDocument } from './document'
import { MarkdownItRenderer, renderPublicSlide } from './renderer'

const renderer = new MarkdownItRenderer()
const markdownIt = new MarkdownIt({ html: false, linkify: true, typographer: false })

function renderNativeMarkdown(source: string): string {
    const environment: Record<string, unknown> = {}
    return markdownIt.renderer.render(markdownIt.parse(source, environment), markdownIt.options, environment)
}

describe('R5 slide retention and whitespace projection', () => {
    it.each([
        { id: 'leading definition', source: '[a]: /url\n\n---\n# B', expectedHtml: ['', '<h1>B</h1>\n'] },
        { id: 'trailing definition', source: '# B\n---\n[a]: /url', expectedHtml: ['<h1>B</h1>\n', ''] },
        { id: 'definition only', source: '[a]: /url', expectedHtml: [''] }
    ])('retains a visible-less Markdown segment at the $id edge', ({ source, expectedHtml }) => {
        const document = parseDocument(source)

        expect(document.slides.map(slide => slide.reference)).toEqual(
            expectedHtml.length === 1 ? ['1'] : ['1', '2']
        )
        expect(document.slides.map(slide => renderPublicSlide(renderer, slide))).toEqual(expectedHtml)
        expect(document.diagnostics).toEqual([])
    })

    it('retains definition and blank segments between repeated boundaries', () => {
        const document = parseDocument('# A\n---\n[a]: /url\n---\n---\n# B')

        expect(document.slides.map(slide => [slide.reference, slide.rank])).toEqual([
            ['1', 1], ['2', 1], ['3', 1], ['4', 1]
        ])
        expect(document.slides.map(slide => renderPublicSlide(renderer, slide))).toEqual([
            '<h1>A</h1>\n', '', '', '<h1>B</h1>\n'
        ])
        expect(document.diagnostics).toEqual([])
    })

    it('discards genuine whitespace edges and still rejects a whitespace-only document', () => {
        const edges = parseDocument('\u00a0\n\n---\n# B\n---\n \t\n')
        const empty = parseDocument(' \t\n\u00a0\n')

        expect(edges.slides.map(slide => [slide.reference, renderPublicSlide(renderer, slide)])).toEqual([
            ['1', '<h1>B</h1>\n']
        ])
        expect(edges.diagnostics).toEqual([])
        expect(empty.slides).toEqual([])
        expect(empty.diagnostics.map(diagnostic => diagnostic.code)).toEqual(['EMPTY_DOCUMENT'])
    })

    it('keeps reference definitions local to their own slide', () => {
        const local = parseDocument('[a]: /url\n\n[x][a]')
        const split = parseDocument('[x][a]\n\n---\n[a]: /url')

        expect(local.slides).toHaveLength(1)
        expect(renderPublicSlide(renderer, local.slides[0])).toBe('<p><a href="/url">x</a></p>\n')
        expect(split.slides.map(slide => renderPublicSlide(renderer, slide))).toEqual([
            '<p>[x][a]</p>\n', ''
        ])
    })

    it.each([
        { id: 'one NBSP', whitespace: '\u00a0' },
        { id: '500 NBSPs', whitespace: '\u00a0'.repeat(500) },
        { id: 'mixed whitespace and ASCII controls', whitespace: ' \t\v\f\u00a0' }
    ])('retains an internal $id slide as an empty public slide', ({ whitespace }) => {
        const document = parseDocument(`# A\n---\n${whitespace}\n\n---\n# B`)

        expect(document.slides.map(slide => [slide.reference, slide.rank])).toEqual([
            ['1', 1], ['2', 1], ['3', 1]
        ])
        expect(document.slides.map(slide => renderPublicSlide(renderer, slide))).toEqual([
            '<h1>A</h1>\n', '', '<h1>B</h1>\n'
        ])
        expect(document.slides[1].blocks?.tokens).toEqual([])
        expect(document.diagnostics).toEqual([])
    })

    it('does not classify non-whitespace ASCII controls as blank source', () => {
        const document = parseDocument('# A\n---\n\u0000\n\n---\n# B')

        expect(document.slides.map(slide => slide.reference)).toEqual(['1', '2', '3'])
        expect(renderPublicSlide(renderer, document.slides[1])).toBe('<p>�</p>\n')
    })

    it('retains an empty note-only slide and its private note record', () => {
        const document = parseDocument('~~~notes\n~~~')

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].notes).toEqual([{ location: { line: 1 }, info: 'notes', markdown: '' }])
        expect(renderPublicSlide(renderer, document.slides[0])).toBe('')
    })

    it('preserves content-bearing NBSP and code whitespace plus empty note-only edge slides', () => {
        const nbspSource = '\u00a0\n## H'
        const codeSource = '~~~js\nx\n    '
        const leadingNotes = parseDocument('~~~notes\n~~~\n---\n# B')
        const trailingNotes = parseDocument('# A\n---\n~~~notes\n~~~')
        const nbspDocument = parseDocument(nbspSource)
        const codeDocument = parseDocument(codeSource)

        expect(nbspDocument.slides[0].rank).toBe(1)
        expect(renderPublicSlide(renderer, nbspDocument.slides[0])).toBe(renderNativeMarkdown(nbspSource))
        expect(codeDocument.slides[0].renderedMarkdown).toBe(codeSource)
        expect(renderPublicSlide(renderer, codeDocument.slides[0])).toBe(renderNativeMarkdown(codeSource))

        expect(leadingNotes.slides.map(slide => slide.reference)).toEqual(['1', '2'])
        expect(leadingNotes.slides[0].notes).toEqual([{ location: { line: 1 }, info: 'notes', markdown: '' }])
        expect(renderPublicSlide(renderer, leadingNotes.slides[0])).toBe('')
        expect(trailingNotes.slides.map(slide => slide.reference)).toEqual(['1', '2'])
        expect(trailingNotes.slides[1].notes).toEqual([{ location: { line: 3 }, info: 'notes', markdown: '' }])
        expect(renderPublicSlide(renderer, trailingNotes.slides[1])).toBe('')
        expect(leadingNotes.diagnostics).toEqual([])
        expect(trailingNotes.diagnostics).toEqual([])
    })
})