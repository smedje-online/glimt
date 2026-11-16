import { describe, expect, it } from 'vitest'
import { parseDocument, stripHtmlComments } from './document'

describe('parseDocument', () => {
    it('returns one slide when the document has no separator', () => {
        expect(parseDocument('# Introduction\n\nSome content').slides).toEqual([
            { index: 0, markdown: '# Introduction\n\nSome content', renderedMarkdown: '# Introduction\n\nSome content' }
        ])
    })

    it('splits on a top-level thematic break', () => {
        expect(parseDocument('# First\n\n---\n\n# Second').slides).toEqual([
            { index: 0, markdown: '# First', renderedMarkdown: '# First' },
            { index: 1, markdown: '# Second', renderedMarkdown: '# Second' }
        ])
    })

    it('splits on multiple thematic breaks', () => {
        expect(parseDocument('First\n\n---\n\nSecond\n\n***\n\nThird').slides).toEqual([
            { index: 0, markdown: 'First', renderedMarkdown: 'First' },
            { index: 1, markdown: 'Second', renderedMarkdown: 'Second' },
            { index: 2, markdown: 'Third', renderedMarkdown: 'Third' }
        ])
    })

    it('does not split on a Setext heading underline', () => {
        const markdown = 'A heading\n---\n\nBody text'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('does not split on a thematic break inside a fenced code block', () => {
        const markdown = 'Before\n\n```\n---\n```\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('does not split on a thematic break inside an indented code block', () => {
        const markdown = 'Before\n\n    ---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('does not split on a thematic break indented with a tab', () => {
        const markdown = 'Before\n\n\t---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('keeps multiple separator-like lines in an indented code block', () => {
        const markdown = 'Before\n\n    ---\n    ***\n    ___\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('recognizes a thematic break indented with three spaces', () => {
        expect(parseDocument('Before\n\n   ---\n\nAfter').slides).toEqual([
            { index: 0, markdown: 'Before', renderedMarkdown: 'Before' },
            { index: 1, markdown: 'After', renderedMarkdown: 'After' }
        ])
    })

    it('splits on a thematic break after an indented code block', () => {
        expect(parseDocument('Before\n\n    code\n\n---\n\nAfter').slides).toEqual([
            { index: 0, markdown: 'Before\n\n    code', renderedMarkdown: 'Before\n\n    code' },
            { index: 1, markdown: 'After', renderedMarkdown: 'After' }
        ])
    })

    it('does not split on a thematic break inside a blockquote', () => {
        const markdown = 'Before\n\n> Quoted text\n>\n> ---\n\nAfter'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('ignores empty slides around consecutive thematic breaks', () => {
        expect(parseDocument('---\n\nFirst\n\n---\n---\n\nSecond\n\n---').slides).toEqual([
            { index: 0, markdown: 'First', renderedMarkdown: 'First' },
            { index: 1, markdown: 'Second', renderedMarkdown: 'Second' }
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
            { index: 0, markdown: 'First', renderedMarkdown: 'First' },
            { index: 1, markdown: 'Second', renderedMarkdown: 'Second' }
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
            { index: 0, markdown: '# First', renderedMarkdown: '# First' },
            { index: 1, markdown: '# Second', renderedMarkdown: '# Second' }
        ])
    })

    it('uses separator as the default strategy', () => {
        const markdown = '## First\n\n## Second\n\n---\n\n## Third'

        expect(parseDocument(markdown).slides).toEqual([
            { index: 0, markdown: '## First\n\n## Second', renderedMarkdown: '## First\n\n## Second' },
            { index: 1, markdown: '## Third', renderedMarkdown: '## Third' }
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
            { index: 0, markdown: '# First\n\n## Second', renderedMarkdown: '# First\n\n## Second' },
            { index: 1, markdown: '# Third', renderedMarkdown: '# Third' }
        ])
    })

    it('uses H2 headings by default for the heading strategy', () => {
        expect(parseDocument('# Intro\n\n## First\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '# Intro', renderedMarkdown: '# Intro' },
            { index: 1, markdown: '## First\n\nContent', renderedMarkdown: '## First\n\nContent' },
            { index: 2, markdown: '## Second', renderedMarkdown: '## Second' }
        ])
    })

    it('uses H1 headings when headingLevel is 1', () => {
        expect(parseDocument('## Intro\n\n# First\n\nContent\n\n# Second', {
            slideBreak: 'heading',
            headingLevel: 1
        }).slides).toEqual([
            { index: 0, markdown: '## Intro', renderedMarkdown: '## Intro' },
            { index: 1, markdown: '# First\n\nContent', renderedMarkdown: '# First\n\nContent' },
            { index: 2, markdown: '# Second', renderedMarkdown: '# Second' }
        ])
    })

    it('does not split on headings at non-matching levels', () => {
        const markdown = '# First\n\n### Middle\n\n## Boundary\n\n#### Last'

        expect(parseDocument(markdown, {
            slideBreak: 'heading',
            headingLevel: 2
        }).slides).toEqual([
            { index: 0, markdown: '# First\n\n### Middle', renderedMarkdown: '# First\n\n### Middle' },
            { index: 1, markdown: '## Boundary\n\n#### Last', renderedMarkdown: '## Boundary\n\n#### Last' }
        ])
    })

    it('recognizes ATX and Setext headings at the configured level', () => {
        expect(parseDocument('## ATX\n\nContent\n\nSetext\n---\n\nEnd', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## ATX\n\nContent', renderedMarkdown: '## ATX\n\nContent' },
            { index: 1, markdown: 'Setext\n---\n\nEnd', renderedMarkdown: 'Setext\n---\n\nEnd' }
        ])
    })

    it('places content before the first matching heading on its own slide', () => {
        expect(parseDocument('Introductory content\n\n## First\n\nSlide content', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: 'Introductory content', renderedMarkdown: 'Introductory content' },
            { index: 1, markdown: '## First\n\nSlide content', renderedMarkdown: '## First\n\nSlide content' }
        ])
    })

    it('does not create an empty slide when a matching heading is first', () => {
        expect(parseDocument('## First\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## First\n\nContent', renderedMarkdown: '## First\n\nContent' },
            { index: 1, markdown: '## Second', renderedMarkdown: '## Second' }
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
            { index: 0, markdown, renderedMarkdown: markdown }
        ])
    })

    it('keeps thematic breaks in slide content for the heading strategy', () => {
        expect(parseDocument('## First\n\n---\n\nContent\n\n## Second', {
            slideBreak: 'heading'
        }).slides).toEqual([
            { index: 0, markdown: '## First\n\n---\n\nContent', renderedMarkdown: '## First\n\n---\n\nContent' },
            { index: 1, markdown: '## Second', renderedMarkdown: '## Second' }
        ])
    })

    it('uses both thematic breaks and matching headings as boundaries', () => {
        expect(parseDocument('Intro\n\n## First\n\nContent\n\n---\n\n## Second', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: 'Intro', renderedMarkdown: 'Intro' },
            { index: 1, markdown: '## First\n\nContent', renderedMarkdown: '## First\n\nContent' },
            { index: 2, markdown: '## Second', renderedMarkdown: '## Second' }
        ])
    })

    it('does not create an empty slide for a thematic break before a matching heading', () => {
        expect(parseDocument('## First\n\n---\n\n## Second', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: '## First', renderedMarkdown: '## First' },
            { index: 1, markdown: '## Second', renderedMarkdown: '## Second' }
        ])
    })

    it('ignores empty slides around consecutive combined boundaries', () => {
        expect(parseDocument('---\n## First\n---\n---\n## Second\n---', {
            slideBreak: 'both'
        }).slides).toEqual([
            { index: 0, markdown: '## First', renderedMarkdown: '## First' },
            { index: 1, markdown: '## Second', renderedMarkdown: '## Second' }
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
            { index: 0, markdown: '## First\n\nContent', renderedMarkdown: '## First\n\nContent' },
            { index: 1, markdown: '## Second', renderedMarkdown: '## Second' }
        ])
    })
})

describe('stripHtmlComments', () => {
    it('removes single-line HTML comments', () => {
        const input = 'Hello\n\n<!-- This is a comment -->\n\nWorld'
        expect(stripHtmlComments(input)).toBe('Hello\n\nWorld')
    })

    it('removes multiline HTML comments', () => {
        const input = 'Hello\n\n<!-- Line one\nLine two -->\n\nWorld'
        expect(stripHtmlComments(input)).toBe('Hello\n\nWorld')
    })

    it('removes multiple comments', () => {
        const input = 'A\n\n<!-- comment 1 -->\n\nB\n\n<!-- comment 2 -->\n\nC'
        expect(stripHtmlComments(input)).toBe('A\n\nB\n\nC')
    })

    it('preserves comment-like text inside fenced code blocks', () => {
        const input = 'Before\n\n```\n<!-- not a comment -->\n```\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n```\n<!-- not a comment -->\n```\n\nAfter')
    })

    it('preserves comment-like text inside fenced code blocks with language identifier', () => {
        const input = 'Before\n\n```html\n<!-- not a comment -->\n```\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n```html\n<!-- not a comment -->\n```\n\nAfter')
    })

    it('preserves normal Markdown content', () => {
        const input = '# Heading\n\n- Item 1\n- Item 2\n\n**Bold** and *italic*'
        expect(stripHtmlComments(input)).toBe('# Heading\n\n- Item 1\n- Item 2\n\n**Bold** and *italic*')
    })

    it('handles Underviser-note comments', () => {
        const input = 'Slide content\n\n<!-- Underviser-note: This is a speaker note -->'
        expect(stripHtmlComments(input)).toBe('Slide content')
    })

    it('handles multiline Underviser-note comments', () => {
        const input = 'Slide content\n\n<!-- Underviser-note: First line\nSecond line of note -->'
        expect(stripHtmlComments(input)).toBe('Slide content')
    })

    it('preserves original markdown in slide.markdown while renderedMarkdown is cleaned', () => {
        const input = '# Slide\n\nContent\n\n<!-- Underviser-note: hidden -->'
        const doc = parseDocument(input)
        expect(doc.slides[0].markdown).toBe(input)
        expect(doc.slides[0].renderedMarkdown).toBe('# Slide\n\nContent')
    })

    it('handles empty input', () => {
        expect(stripHtmlComments('')).toBe('')
    })

    it('handles input with only comments', () => {
        expect(stripHtmlComments('<!-- only comment -->')).toBe('')
    })

    it('handles nested fenced code blocks toggling correctly', () => {
        const input = '```\ncode1\n```\n\n<!-- comment -->\n\n```\ncode2\n<!-- inside code -->\n```\n\nEnd'
        expect(stripHtmlComments(input)).toBe('```\ncode1\n```\n\n```\ncode2\n<!-- inside code -->\n```\n\nEnd')
    })

    it('preserves comment-like text in indented code blocks', () => {
        // Indented code blocks (4 spaces) are detected by markdown-it and preserved
        const input = 'Before\n\n    <!-- indented code -->\n\nAfter'
        const result = stripHtmlComments(input)
        expect(result).toBe('Before\n\n    <!-- indented code -->\n\nAfter')
    })

    it('handles comment on same line as content', () => {
        const input = 'Text before <!-- comment --> text after'
        expect(stripHtmlComments(input)).toBe('Text before  text after')
    })

    it('handles multiple comments on same line', () => {
        const input = 'A <!-- c1 --> B <!-- c2 --> C'
        expect(stripHtmlComments(input)).toBe('A  B  C')
    })

    // --- New regression tests ---

    it('preserves text before and after multiline comments', () => {
        const input = 'Before <!-- comment\ncontinues --> After'
        expect(stripHtmlComments(input)).toBe('Before  After')
    })

    it('preserves text before and after multiline comments with surrounding content', () => {
        const input = 'Hello\n\nBefore <!-- comment\ncontinues --> After\n\nWorld'
        expect(stripHtmlComments(input)).toBe('Hello\n\nBefore  After\n\nWorld')
    })

    it('preserves comment-like text in tilde fenced code blocks', () => {
        const input = 'Before\n\n~~~\n<!-- not a comment -->\n~~~\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n~~~\n<!-- not a comment -->\n~~~\n\nAfter')
    })

    it('preserves comment-like text in tilde fenced code blocks with language', () => {
        const input = 'Before\n\n~~~html\n<!-- not a comment -->\n~~~\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n~~~html\n<!-- not a comment -->\n~~~\n\nAfter')
    })

    it('preserves comment-like text in fences with four or more backticks', () => {
        const input = 'Before\n\n````\n<!-- not a comment -->\n````\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n````\n<!-- not a comment -->\n````\n\nAfter')
    })

    it('preserves comment-like text in inline code spans', () => {
        const input = 'Use `<!-- not a comment -->` in HTML'
        expect(stripHtmlComments(input)).toBe('Use `<!-- not a comment -->` in HTML')
    })

    it('preserves comment-like text in multi-backtick inline code spans', () => {
        const input = 'Use ``<!-- not a comment -->`` in HTML'
        expect(stripHtmlComments(input)).toBe('Use ``<!-- not a comment -->`` in HTML')
    })

    it('handles teaching notes at end of slide', () => {
        const input = '# Slide Title\n\nContent here.\n\n<!-- Underviser-note: Spørg klassen om deres erfaringer. -->'
        expect(stripHtmlComments(input)).toBe('# Slide Title\n\nContent here.')
    })

    it('preserves original Markdown unchanged in parseDocument', () => {
        const input = '# Slide\n\nContent\n\n<!-- Underviser-note: hidden -->'
        const doc = parseDocument(input)
        expect(doc.slides[0].markdown).toBe('# Slide\n\nContent\n\n<!-- Underviser-note: hidden -->')
        expect(doc.slides[0].renderedMarkdown).toBe('# Slide\n\nContent')
    })

    // --- Final corrections: Issue 1 — process comments after multiline closure ---

    it('removes second comment after multiline comment closes', () => {
        const input = 'Before <!-- first comment\ncontinues --> After <!-- second comment -->'
        expect(stripHtmlComments(input)).toBe('Before  After')
    })

    it('removes multiple comments after multiline comment closes', () => {
        const input = 'A <!-- c1\nstill --> B <!-- c2 --> C <!-- c3 --> D'
        expect(stripHtmlComments(input)).toBe('A  B  C  D')
    })

    it('handles multiline comment closure followed by inline code with comment syntax', () => {
        const input = 'Start <!-- note\nend --> `<!-- preserved -->` End'
        expect(stripHtmlComments(input)).toBe('Start  `<!-- preserved -->` End')
    })

    // --- Final corrections: Issue 2 — preserve whitespace inside code blocks ---

    it('preserves blank lines inside fenced code blocks', () => {
        const input = 'Before\n\n```\nline1\n\nline2\n\nline3\n```\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n```\nline1\n\nline2\n\nline3\n```\n\nAfter')
    })

    it('preserves three or more blank lines inside fenced code blocks', () => {
        // cleanupBlankLines must not collapse blank lines inside code blocks
        const input = 'Before\n\n```\nline1\n\n\n\nline2\n```\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n```\nline1\n\n\n\nline2\n```\n\nAfter')
    })

    it('preserves blank lines inside fenced code blocks with language', () => {
        const input = 'Before\n\n```json\n{\n  "key": "value"\n}\n```\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n```json\n{\n  "key": "value"\n}\n```\n\nAfter')
    })

    it('preserves blank lines inside indented code blocks', () => {
        const input = 'Before\n\n    line1\n\n    line2\n\nAfter'
        expect(stripHtmlComments(input)).toBe('Before\n\n    line1\n\n    line2\n\nAfter')
    })

    it('preserves blank lines in code blocks even when comments are removed elsewhere', () => {
        const input = 'Title\n\n<!-- comment -->\n\n```\nline1\n\nline2\n```\n\nEnd'
        expect(stripHtmlComments(input)).toBe('Title\n\n```\nline1\n\nline2\n```\n\nEnd')
    })

    it('does not introduce unwanted blank lines when removing standalone comments', () => {
        const input = 'Hello\n\n<!-- comment -->\n\nWorld'
        expect(stripHtmlComments(input)).toBe('Hello\n\nWorld')
    })

    it('preserves ordinary Markdown formatting when no comments are present', () => {
        const input = '# Title\n\nParagraph one.\n\nParagraph two.\n\n- Item\n- Item'
        expect(stripHtmlComments(input)).toBe('# Title\n\nParagraph one.\n\nParagraph two.\n\n- Item\n- Item')
    })
})