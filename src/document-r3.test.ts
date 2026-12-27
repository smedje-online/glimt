import { describe, expect, it } from 'vitest'
import MarkdownIt from 'markdown-it'
import { parseDocument, projectPublicSlides } from './document'
import { PresentationRuntime } from './runtime'

const markdownIt = new MarkdownIt({ html: false, linkify: true, typographer: false })

function render(markdown: string): string {
    return markdownIt.render(markdown)
}

describe('R3 fenced-note contract', () => {
    it('recognizes notes fences and retains their original info, body, and line', () => {
        const source = '   ~~~ NoTeS\tpublic\r\nSECRET\r\n~~~~ \t'
        const document = parseDocument(source)

        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].renderedMarkdown).toBe('')
        expect(document.slides[0].notes).toEqual([
            { location: { line: 1 }, info: ' NoTeS\tpublic', markdown: 'SECRET\n' }
        ])
        expect(document.diagnostics).toEqual([])

        for (const indent of ['', ' ', '  ', '   ']) {
            for (const marker of ['~~~', '```']) {
                const indented = parseDocument(`${indent}${marker}\tNoTeS\tpublic\r\nSECRET\r\n${marker}`)
                expect(indented.slides[0].notes[0]).toMatchObject({
                    location: { line: 1 },
                    info: '\tNoTeS\tpublic',
                    markdown: 'SECRET\n'
                })
                expect(indented.slides[0].renderedMarkdown).toBe('')
            }
        }

        for (const [opening, closing] of [
            ['~~~', '~~~'], ['~~~~', '~~~~'], ['~~~~', '~~~~~'],
            ['```', '```'], ['````', '````'], ['````', '`````']
        ]) {
            const fenced = parseDocument(`${opening}\tnOtEs\tpublic\nSECRET\n${closing} \t`)
            expect(fenced.slides[0].notes[0]).toMatchObject({
                location: { line: 1 },
                info: '\tnOtEs\tpublic',
                markdown: 'SECRET\n'
            })
            expect(fenced.diagnostics).toEqual([])
        }
    })

    it('does not recognize notes lookalikes and accepts notes followed by parameters', () => {
        for (const info of ['notesbook', 'notes:', 'notes\u00a0public', 'n&#111;tes']) {
            const document = parseDocument(`~~~${info}\nA\n~~~\n## B`)
            expect(document.slides[0].notes).toEqual([])
            expect(document.slides[0].renderedMarkdown).toContain('A')
            expect(document.slides[0].rank).toBe(1)
        }

        const privateDocument = parseDocument('~~~notes public\nA\n~~~\n## B')
        expect(privateDocument.slides[0].notes).toEqual([
            { location: { line: 1 }, info: 'notes public', markdown: 'A\n' }
        ])
        expect(privateDocument.slides[0].renderedMarkdown).toBe('## B')
        expect(privateDocument.slides[0].rank).toBe(2)
    })

    it('retains empty and adjacent notes in source order without adding public blocks', () => {
        const empty = parseDocument('~~~notes\n~~~')
        expect(empty.slides).toHaveLength(1)
        expect(empty.slides[0].rank).toBe(1)
        expect(empty.slides[0].reference).toBe('1')
        expect(empty.slides[0].renderedMarkdown).toBe('')
        expect(empty.slides[0].notes).toEqual([
            { location: { line: 1 }, info: 'notes', markdown: '' }
        ])
        expect(empty.diagnostics).toEqual([])

        const source = '~~~notes\n~~~\n## B\n~~~notes\nSECRET\n~~~\nText\n~~~notes x\nlast\n~~~'
        const document = parseDocument(source)
        expect(document.slides).toHaveLength(1)
        expect(document.slides[0].rank).toBe(2)
        expect(document.slides[0].notes).toEqual([
            { location: { line: 1 }, info: 'notes', markdown: '' },
            { location: { line: 4 }, info: 'notes', markdown: 'SECRET\n' },
            { location: { line: 8 }, info: 'notes x', markdown: 'last\n' }
        ])
        expect(render(document.slides[0].renderedMarkdown)).toBe(render('## B\n\nText'))
    })

    it('keeps edge note slides and internal blank segments in the hierarchy', () => {
        const source = '---\n~~~notes\nfirst\n~~~\n---\n## B\n---\n---\n~~~notes\nlast\n~~~\n---'
        const document = parseDocument(source)

        expect(document.slides.map(({ rank, reference, renderedMarkdown }) => ({ rank, reference, renderedMarkdown })))
            .toEqual([
                { rank: 1, reference: '1', renderedMarkdown: '' },
                { rank: 2, reference: '1.1', renderedMarkdown: '## B' },
                { rank: 2, reference: '1.2', renderedMarkdown: '' },
                { rank: 2, reference: '1.3', renderedMarkdown: '' }
            ])
        expect(document.slides.map(slide => slide.notes.length)).toEqual([1, 0, 0, 1])
        expect(document.diagnostics).toEqual([])

        const runtime = new PresentationRuntime(document.slides.length)
        for (let index = 0; index < document.slides.length; index++) {
            expect(runtime.activeIndex).toBe(index)
            expect(document.slides[index].renderedMarkdown).toBe(index === 1 ? '## B' : '')
            if (index < document.slides.length - 1) runtime.next()
        }
        runtime.hideSlide(3)
        expect(runtime.activeIndex).toBe(3)
        expect(runtime.isSlideHidden(3)).toBe(true)
        runtime.showSlide(3)
        expect(runtime.isSlideHidden(3)).toBe(false)
    })

    it('blocks unclosed and nested notes without exposing partial slides or note text in diagnostics', () => {
        for (const [source, code, line] of [
            ['# A\n---\n~~~~notes\nPRIVATE', 'UNCLOSED_NOTE', 3],
            ['# A\n\n> ~~~notes\n> PRIVATE\n> ~~~', 'NESTED_NOTE', 3],
            ['# A\n\n- ~~~notes\n  PRIVATE\n  ~~~', 'NESTED_NOTE', 3]
        ] as const) {
            const document = parseDocument(source)
            expect(document.slides).toEqual([])
            expect(document.diagnostics).toContainEqual(expect.objectContaining({
                code,
                severity: 'error',
                location: { line }
            }))
            expect(JSON.stringify(document.diagnostics)).not.toContain('PRIVATE')
        }
    })

    it('keeps HTML comments public and lets them affect Markdown normally', () => {
        const document = parseDocument('<!-- public -->\n## B')
        const separated = parseDocument('<!--\n\n---\n## Next')

        expect(document.diagnostics).toEqual([])
        expect(document.slides.map(slide => slide.reference)).toEqual(['1'])
        expect(render(document.slides[0].renderedMarkdown)).toContain('&lt;!-- public --&gt;')
        expect(document.slides[0].rank).toBe(1)
        expect(separated.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
        expect(separated.diagnostics).toEqual([])
    })

    it('keeps a note between prose and a rule from turning the prose into a Setext heading', () => {
        const withNote = parseDocument('A\n~~~notes\nPRIVATE\n~~~\n---\n## B')
        const withoutNote = parseDocument('A\n---\n## B')

        expect(withNote.slides.map(slide => [slide.rank, slide.renderedMarkdown])).toEqual([
            [1, 'A'], [2, '## B']
        ])
        expect(withoutNote.slides).toHaveLength(1)
        expect(withoutNote.slides[0].rank).toBe(2)
        expect(render(withNote.slides[0].renderedMarkdown)).toBe(render('A'))

        const paragraphs = parseDocument('A\n~~~notes\nPRIVATE\n~~~\nB')
        expect(paragraphs.slides[0].notes[0].location.line).toBe(2)
        expect(render(paragraphs.slides[0].renderedMarkdown)).toBe(render('A\n\nB'))
    })

    it('uses the entire outer note body and reports rank gaps at original lines', () => {
        const source = '# A\n---\n~~~notes\n# Hidden <!-- literal note -->\n---\n~~~notes\ntext\n~~~\n#### B'
        const document = parseDocument(source)

        expect(document.slides.map(({ reference, rank, renderedMarkdown }) => ({ reference, rank, renderedMarkdown })))
            .toEqual([
                { reference: '1', rank: 1, renderedMarkdown: '# A' },
                { reference: '1.1', rank: 4, renderedMarkdown: '#### B' }
            ])
        expect(document.slides[1].notes).toEqual([
            { location: { line: 3 }, info: 'notes', markdown: '# Hidden <!-- literal note -->\n---\n~~~notes\ntext\n' }
        ])
        expect(document.diagnostics).toEqual([expect.objectContaining({
            code: 'RANK_GAP',
            severity: 'warning',
            location: { line: 9 }
        })])
    })

    it('rejects invalid note closers but preserves ordinary unclosed code', () => {
        const invalid = [
            '# A\n---\n~~~~notes\nSECRET',
            '# A\n---\n~~~~notes\nSECRET\n~~~',
            '# A\n---\n~~~~notes\nSECRET\n~~~\n---\n## Later public',
            '# A\n---\n~~~~notes\nSECRET\n````',
            '# A\n---\n~~~~notes\nSECRET\n~~~~ x',
            '~~~notes',
            '# A\n---\n```notes\nSECRET'
        ]
        for (const source of invalid) {
            const document = parseDocument(source)
            expect(document.slides).toEqual([])
            expect(document.diagnostics[0]).toMatchObject({
                code: 'UNCLOSED_NOTE',
                severity: 'error',
                location: { line: source.startsWith('# A') ? 3 : 1 }
            })
            expect(JSON.stringify(document.diagnostics)).not.toContain('SECRET')
        }

        const ordinaryCode = parseDocument('~~~js\nSECRET')
        expect(ordinaryCode.slides).toHaveLength(1)
        expect(ordinaryCode.slides[0].renderedMarkdown).toContain('SECRET')
        expect(ordinaryCode.diagnostics).toEqual([])
    })

    it('rejects recognized notes nested in quotes and lists without partial slides', () => {
        for (const source of [
            '# A\n\n> ~~~notes\n> X\n> ~~~',
            '# A\n\n- ~~~notes\n  X\n  ~~~'
        ]) {
            const document = parseDocument(source)
            expect(document.slides).toEqual([])
            expect(document.diagnostics).toEqual([expect.objectContaining({
                code: 'NESTED_NOTE',
                severity: 'error',
                location: { line: 3 }
            })])
        }
    })

    it('keeps note examples public inside ordinary fenced and indented code', () => {
        const fenced = parseDocument('~~~~md\n~~~notes\nSECRET\n~~~\n~~~~\n## B')
        expect(fenced.slides).toHaveLength(1)
        expect(fenced.slides[0].notes).toEqual([])
        expect(fenced.slides[0].rank).toBe(1)
        expect(fenced.slides[0].renderedMarkdown).toContain('~~~notes\nSECRET\n~~~')
        expect(render(fenced.slides[0].renderedMarkdown)).toContain('~~~notes')

        const indented = parseDocument('    ~~~notes\n    SECRET\n    ~~~\n## B')
        expect(indented.slides[0].notes).toEqual([])
        expect(indented.slides[0].renderedMarkdown).toContain('    ~~~notes')
        expect(render(indented.slides[0].renderedMarkdown)).toContain('<h2>B</h2>')
        expect(render(indented.slides[0].renderedMarkdown)).toContain('SECRET')
    })

    it('treats HTML comment markers as public text with ordinary boundaries', () => {
        for (const [source, escaped] of [
            ['<!-- public -->\n## B', '&lt;!-- public --&gt;'],
            ['<!-- open', '&lt;!-- open'],
            ['-->', '--&gt;']
        ]) {
            const document = parseDocument(source)
            expect(document.diagnostics).toEqual([])
            expect(render(document.slides[0].renderedMarkdown)).toContain(escaped)
        }

        const separated = parseDocument('<!--\n\n---\n## Next')
        expect(separated.slides.map(slide => slide.reference)).toEqual(['1', '1.1'])
        expect(separated.diagnostics).toEqual([])
    })

    it('excludes note metadata and body from public slide projections', () => {
        const source = 'Same\n~~~notes META42\nBODY42\n~~~\nSame'
        const document = parseDocument(source)
        const projection = projectPublicSlides(document.slides)

        expect(document.source).toBe(source)
        expect(document.slides[0].notes).toEqual([
            { location: { line: 2 }, info: 'notes META42', markdown: 'BODY42\n' }
        ])
        expect(render(document.slides[0].renderedMarkdown)).toBe(render('Same\n\nSame'))
        expect(JSON.stringify(projection)).not.toContain('META42')
        expect(JSON.stringify(projection)).not.toContain('BODY42')
        expect(projection[0]).not.toHaveProperty('notes')
    })

    it('preserves public Markdown rendering and attributes around notes', () => {
        const blocks = [
            '![alt](https://example.test/image.png "title")',
            '[label](https://example.test/page)',
            'A \\| B\n--- \\| ---\nx \\| y\n\nA | B\n--- | ---\nx | y',
            '- item',
            'End list',
            '    code'
        ]
        const note = '~~~notes\nSECRET\n~~~'
        const source = blocks.join(`\n\n${note}\n\n`)
        const document = parseDocument(source)
        const actual = render(document.slides[0].renderedMarkdown)
        const expected = render(blocks.join('\n\n'))

        expect(document.slides[0].notes).toHaveLength(5)
        expect(actual).toBe(expected)
        expect(actual).toContain('alt="alt"')
        expect(actual).toContain('title="title"')
        expect(actual).toContain('href="https://example.test/page"')
        expect(actual).toContain('<table>')
        expect(actual).not.toContain('SECRET')
    })

    it('keeps CRLF source and a normalized note body with literal inner fences', () => {
        const source = '~~~~notes\r\n## Q\r\n\r\n- item\r\n\r\n| A | B |\r\n| --- | --- |\r\n| x | y |\r\n\r\n~~~notes\r\nexample\r\n~~~\r\n~~~~\r\n# A'
        const document = parseDocument(source)

        expect(document.source).toBe(source)
        expect(document.slides.map(slide => slide.renderedMarkdown)).toEqual(['# A'])
        expect(document.slides[0].notes).toEqual([
            {
                location: { line: 1 },
                info: 'notes',
                markdown: '## Q\n\n- item\n\n| A | B |\n| --- | --- |\n| x | y |\n\n~~~notes\nexample\n~~~\n'
            }
        ])
        expect(document.diagnostics).toEqual([])
    })
})