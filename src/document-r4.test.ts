import { describe, expect, it } from 'vitest'
import MarkdownIt from 'markdown-it'
import { parseDocument, projectPublicSlides } from './document'
import { MarkdownItRenderer, renderPublicSlide } from './renderer'

const markdownIt = new MarkdownIt({ html: false, linkify: true, typographer: false })
const renderer = new MarkdownItRenderer()

function renderOriginalPublicTokens(source: string): string {
    const environment: Record<string, unknown> = {}
    const lines = source.split(/\r\n?|\n/)
    const noteOpeners = new Set<number>()

    for (let index = 0; index < lines.length; index++) {
        if (/^ {0,3}(?:`{3,}|~{3,})[ \t]*notes(?:$|[ \t])/i.test(lines[index])) {
            noteOpeners.add(index)
        }
    }

    const publicTokens = markdownIt.parse(source, environment).filter(token =>
        token.type !== 'fence' || token.level !== 0 || !token.map || !noteOpeners.has(token.map[0])
    )
    return markdownIt.renderer.render(publicTokens, markdownIt.options, environment)
}

describe('R4 public Markdown structure and fidelity', () => {
    it.each([
        ['ordered', '1. A\n~~~notes\nSECRET\n~~~\n1. B'],
        ['bullet', '- A\n~~~notes\nSECRET\n~~~\n- B'],
        ['codeList', '- A\n~~~notes\nSECRET\n~~~\n    B'],
        ['continuation', '- A\n~~~notes\nSECRET\n~~~\n  continuation'],
        ['code', '    A\n~~~notes\nSECRET\n~~~\n    B'],
        ['adjacent', '# Root\n~~~notes FIRST\none\n~~~\n~~~notes SECOND\ntwo\n~~~\n## Child'],
        ['nested', '- outer A\n  - inner A\n~~~notes\nSECRET\n~~~\n- outer B\n  - inner B']
    ])('preserves original public blocks for %s', (id, source) => {
        const document = parseDocument(source)
        const actual = renderPublicSlide(renderer, document.slides[0])

        expect(actual).toBe(renderOriginalPublicTokens(source))
        expect(JSON.stringify(projectPublicSlides(document.slides))).not.toContain('SECRET')

        if (id === 'ordered') expect(actual.match(/<ol>/g)).toHaveLength(2)
        if (id === 'bullet') expect(actual.match(/<ul>/g)).toHaveLength(2)
        if (id === 'codeList') expect(actual).toContain('<pre><code>B\n</code></pre>')
        if (id === 'continuation') expect(actual).toContain('<p>continuation</p>')
        if (id === 'code') expect(actual.match(/<pre><code>/g)).toHaveLength(2)
        if (id === 'adjacent') expect(document.slides[0].notes).toHaveLength(2)
        if (id === 'nested') expect(actual.match(/<ul>/g)).toHaveLength(4)

        const verifyMetadata = (tokens: typeof document.slides[number]['blocks'] extends { tokens: infer Tokens } ? Tokens : never): void => {
            for (const token of tokens) {
                expect(token.meta).toBeNull()
                if (token.children) verifyMetadata(token.children)
            }
        }
        verifyMetadata(document.slides[0].blocks!.tokens)
    })

    it('keeps public rendering independent of private note length', () => {
        const shortSource = '    A\n~~~notes\nx\n~~~\n    B'
        const longSource = `    A\n~~~notes\n${Array.from({ length: 60 }, (_, index) => `SECRET${index}`).join('\n')}\n~~~\n    B`
        const shortDocument = parseDocument(shortSource)
        const longDocument = parseDocument(longSource)
        const shortHtml = renderPublicSlide(renderer, shortDocument.slides[0])
        const longHtml = renderPublicSlide(renderer, longDocument.slides[0])

        expect(shortHtml).toBe(renderOriginalPublicTokens(shortSource))
        expect(longHtml).toBe(renderOriginalPublicTokens(longSource))
        expect(longHtml).toBe(shortHtml)
        expect(JSON.stringify(projectPublicSlides(longDocument.slides))).not.toContain('SECRET')
    })

    it.each([
        ['tilde-U+2028', '~', '\u2028'],
        ['tilde-U+2029', '~', '\u2029'],
        ['backtick-U+2028', '`', '\u2028'],
        ['backtick-U+2029', '`', '\u2029']
    ])('recognizes complete note fences with valid %s parameters', (_id, marker, separator) => {
        const info = `notes ignored${separator}parameter`
        const delimiter = marker.repeat(3)
        const document = parseDocument(`${delimiter}${info}\nSECRET\n${delimiter}`)

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].renderedMarkdown).toBe('')
        expect(document.slides[0].notes).toEqual([
            { location: { line: 1 }, info, markdown: 'SECRET\n' }
        ])
        expect(document.diagnostics).toEqual([])
    })

    it('preserves native code text including trailing whitespace', () => {
        const code = '~~~js\nx\n    '
        const codeDocument = parseDocument(code)
        expect(codeDocument.slides[0].renderedMarkdown).toBe(code)
        expect(renderPublicSlide(renderer, codeDocument.slides[0])).toBe(renderOriginalPublicTokens(code))
    })

    it('preserves an initial nonbreaking-space paragraph before a later heading', () => {
        const nbsp = '\u00a0\n## H'
        const nbspDocument = parseDocument(nbsp)
        expect(nbspDocument.slides[0].rank).toBe(1)
        expect(nbspDocument.slides[0].renderedMarkdown).toBe(nbsp)
        expect(renderPublicSlide(renderer, nbspDocument.slides[0])).toBe(renderOriginalPublicTokens(nbsp))
    })

    it('keeps linkification, HTML escaping, and slide-local reference resolution', () => {
        const source = 'https://example.test\n\n<script>alert(1)</script>\n\n[local][target]\n\n[target]: https://local.test'
        const document = parseDocument(source)
        const html = renderPublicSlide(renderer, document.slides[0])

        expect(html).toContain('<a href="https://example.test">https://example.test</a>')
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
        expect(html).toContain('<a href="https://local.test">local</a>')

        const crossSlide = parseDocument('[remote][target]\n\n---\n\n[target]: https://remote.test')
        expect(renderPublicSlide(renderer, crossSlide.slides[0])).toContain('[remote][target]')
    })

    it('preserves the exact T04 notes-only edge slides and inherited references', () => {
        const note = '~~~notes\nSECRET\n~~~'
        const source = `---\n${note}\n---\n## B\n---\n---\n${note}\n---`
        const document = parseDocument(source)

        expect(document.slides.map(slide => [slide.rank, slide.reference])).toEqual([
            [1, '1'], [2, '1.1'], [2, '1.2'], [2, '1.3']
        ])
        expect(document.slides.map(slide => slide.notes.length)).toEqual([1, 0, 0, 1])
        expect(document.slides.map(slide => renderPublicSlide(renderer, slide))).toEqual([
            '', renderOriginalPublicTokens('## B'), '', ''
        ])
        expect(JSON.stringify(projectPublicSlides(document.slides))).not.toContain('SECRET')
    })

    it('keeps exact T11 duplicate paragraphs public and note data private', () => {
        const source = 'Same\n~~~notes META42\nBODY42\n~~~\nSame'
        const document = parseDocument(source)
        const html = renderPublicSlide(renderer, document.slides[0])
        const projection = projectPublicSlides(document.slides)

        expect(document.slides[0].notes).toEqual([
            { location: { line: 2 }, info: 'notes META42', markdown: 'BODY42\n' }
        ])
        expect(html).toBe(renderOriginalPublicTokens(source))
        expect(html.match(/<p>Same<\/p>/g)).toHaveLength(2)
        expect(JSON.stringify(projection)).not.toContain('META42')
        expect(JSON.stringify(projection)).not.toContain('BODY42')
        expect(JSON.stringify(projection)).not.toContain('notes')
    })

    it.each([
        ['direct', '1. A\n1. B'],
        ['empty', '1. A\n\n1. B'],
        ['different markers', '1. A\n1) B'],
        ['different bullets', '- A\n* B'],
        ['Setext', 'A\n---'],
        ['table', '| A | B |\n| --- | --- |\n| x | y |'],
        ['quote', '> A\n> ---\n> B'],
        ['same-slide reference', '[x][target]\n\n[target]: https://example.test'],
        ['public fence example', '````markdown\n~~~notes\nPUBLIC\n~~~\n````']
    ])('preserves the original %s control', (id, source) => {
        const document = parseDocument(source)
        const html = renderPublicSlide(renderer, document.slides[0])

        expect(document.slides).toHaveLength(1)
        expect(html).toBe(renderOriginalPublicTokens(source))
        if (id === 'direct') {
            expect(html.match(/<ol>/g)).toHaveLength(1)
            expect(html).not.toContain('<p>')
        }
        if (id === 'empty') {
            expect(html.match(/<ol>/g)).toHaveLength(1)
            expect(html.match(/<p>/g)).toHaveLength(2)
        }
        if (id === 'different markers') expect(html.match(/<ol>/g)).toHaveLength(2)
        if (id === 'different bullets') expect(html.match(/<ul>/g)).toHaveLength(2)
        if (id === 'Setext') expect(html).toContain('<h2>A</h2>')
        if (id === 'table') expect(html).toContain('<table>')
        if (id === 'quote') expect(html).toContain('<blockquote>')
        if (id === 'same-slide reference') expect(html).toContain('href="https://example.test"')
        if (id === 'public fence example') expect(html).toContain('~~~notes')
    })

    it('matches the literal T13 six-block sequence with five private notes', () => {
        const blocks = [
            '![alt](url "title")',
            '[label](url)',
            'A \\| B\n--- \\| ---\nx \\| y',
            '- item',
            'End list',
            '    code'
        ]
        const note = '~~~notes\nSECRET\n~~~'
        const source = blocks.join(`\n\n${note}\n\n`)
        const document = parseDocument(source)
        const html = renderPublicSlide(renderer, document.slides[0])

        expect(document.slides[0].notes).toHaveLength(5)
        expect(html).toBe(renderOriginalPublicTokens(source))
        expect(html).toContain('alt="alt"')
        expect(html).toContain('title="title"')
        expect(html).toContain('href="url"')
        expect(html).toContain('<p>A | B\n--- | ---\nx | y</p>')
        expect(html).toContain('<pre><code>code\n</code></pre>')
        expect(html).not.toContain('SECRET')
    })

    it.each(['\n', '\r\n'])('preserves T14 source and normalized body for %s line endings', newline => {
        const lines = [
            '~~~~notes',
            '## Q',
            '',
            '- item',
            '',
            '~~~notes',
            'example',
            '~~~',
            '~~~~',
            '# A'
        ]
        const source = lines.join(newline)
        const document = parseDocument(source)

        expect(document.source).toBe(source)
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].rank).toBe(1)
        expect(document.slides[0].notes).toEqual([{
            location: { line: 1 },
            info: 'notes',
            markdown: '## Q\n\n- item\n\n~~~notes\nexample\n~~~\n'
        }])
        expect(renderPublicSlide(renderer, document.slides[0])).toBe(renderOriginalPublicTokens(source))
        expect(renderPublicSlide(renderer, document.slides[0])).toContain('<h1>A</h1>')
        expect(JSON.stringify(projectPublicSlides(document.slides))).not.toContain('example')
    })

    it('preserves inline code and escaped punctuation with raw HTML disabled', () => {
        const source = '`literal` and \\*escaped\\* <script>\n\n~~~notes\nPRIVATE\n~~~'
        const document = parseDocument(source)
        const html = renderPublicSlide(renderer, document.slides[0])

        expect(html).toBe(renderOriginalPublicTokens(source))
        expect(html).toContain('<code>literal</code>')
        expect(html).toContain('*escaped*')
        expect(html).toContain('&lt;script&gt;')
        expect(html).not.toContain('PRIVATE')
    })
})