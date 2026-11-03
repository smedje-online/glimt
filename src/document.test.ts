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

    it('uses separator as the default strategy', () => {
        const markdown = '## First\n\n## Second\n\n---\n\n## Third'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown: '## First\n\n## Second' },
            { index: 1, markdown: '## Third' }
        ])
    })

    it('produces the same result for the explicit separator strategy', () => {
        const markdown = '## First\n\n## Second\n\n---\n\n## Third'

        expect(parseDocument(markdown, { slideBreak: 'separator' })).toEqual(parseDocument(markdown))
    })

    it('ignores headingLevel when using the separator strategy', () => {
        const markdown = '# First\n\n## Second\n\n---\n\n# Third'

        expect(parseDocument(markdown, {
            slideBreak: 'separator',
            headingLevel: 1
        }).slides).toEqual([
            { index: 0, markdown: '# First\n\n## Second' },
            { index: 1, markdown: '# Third' }
        ])
    })

    it('uses H2 headings by default for the heading strategy', () => {
        expect(parseDocument('# Intro\n\n## First\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '# Intro' },
            { index: 1, markdown: '## First\n\nContent' },
            { index: 2, markdown: '## Second' }
        ])
    })

    it('uses H1 headings when headingLevel is 1', () => {
        expect(parseDocument('## Intro\n\n# First\n\nContent\n\n# Second', {
            slideBreak: 'heading',
            headingLevel: 1
        }).slides).toEqual([
            { index: 0, markdown: '## Intro' },
            { index: 1, markdown: '# First\n\nContent' },
            { index: 2, markdown: '# Second' }
        ])
    })

    it('does not split on headings at non-matching levels', () => {
        const markdown = '# First\n\n### Middle\n\n## Boundary\n\n#### Last'

        expect(parseDocument(markdown, {
            slideBreak: 'heading',
            headingLevel: 2
        }).slides).toEqual([
            { index: 0, markdown: '# First\n\n### Middle' },
            { index: 1, markdown: '## Boundary\n\n#### Last' }
        ])
    })

    it('recognizes ATX and Setext headings at the configured level', () => {
        expect(parseDocument('## ATX\n\nContent\n\nSetext\n---\n\nEnd', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## ATX\n\nContent' },
            { index: 1, markdown: 'Setext\n---\n\nEnd' }
        ])
    })

    it('places content before the first matching heading on its own slide', () => {
        expect(parseDocument('Introductory content\n\n## First\n\nSlide content', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: 'Introductory content' },
            { index: 1, markdown: '## First\n\nSlide content' }
        ])
    })

    it('does not create an empty slide when a matching heading is first', () => {
        expect(parseDocument('## First\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## First\n\nContent' },
            { index: 1, markdown: '## Second' }
        ])
    })

    it('does not split on headings inside blockquotes, list items, or code blocks', () => {
        const markdown = [
            'Before',
            '',
            '> ## Quoted heading',
            '',
            '- List item',
            '',
            '  ## List heading',
            '',
            '```md',
            '## Fenced code heading',
            '```',
            '',
            '    ## Indented code heading',
            '',
            'After'
        ].join('\n')

        expect(parseDocument(markdown, { slideBreak: 'heading' }).slides).toEqual([
            { index: 0, markdown }
        ])
    })

    it('keeps thematic breaks in slide content for the heading strategy', () => {
        expect(parseDocument('## First\n\n---\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## First\n\n---\n\nContent' },
            { index: 1, markdown: '## Second' }
        ])
    })

    it('uses both thematic breaks and matching headings as boundaries', () => {
        expect(parseDocument('Intro\n\n## First\n\nContent\n\n---\n\n## Second', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: 'Intro' },
            { index: 1, markdown: '## First\n\nContent' },
            { index: 2, markdown: '## Second' }
        ])
    })

    it('does not create an empty slide for a thematic break before a matching heading', () => {
        expect(parseDocument('## First\n\n---\n\n## Second', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: '## First' },
            { index: 1, markdown: '## Second' }
        ])
    })

    it('ignores empty slides around consecutive combined boundaries', () => {
        expect(parseDocument('---\n## First\n---\n---\n## Second\n---', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: '## First' },
            { index: 1, markdown: '## Second' }
        ])
    })

    it('assigns sequential zero-based indices for heading boundaries', () => {
        const slides = parseDocument('## One\n\n## Two\n\n## Three', {
            slideBreak: 'heading'
        }).slides

        expect(slides.map(slide => slide.index)).toEqual([0, 1, 2])
    })

    it.each([
        { name: 'LF', lineEnding: '\n' },
        { name: 'CRLF', lineEnding: '\r\n' }
    ])('splits on headings with $name line endings', ({ lineEnding }) => {
        const markdown = ['## First', '', 'Content', '', '## Second'].join(lineEnding)

        expect(parseDocument(markdown, { slideBreak: 'heading' }).slides).toEqual([
            { index: 0, markdown: '## First\n\nContent' },
            { index: 1, markdown: '## Second' }
        ])
    })
})