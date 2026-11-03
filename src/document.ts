
import MarkdownIt from 'markdown-it'

export interface Slide {
    index: number
    markdown: string
}

export interface PresentationDocument {
    slides: Slide[]
}

export function parseDocument(
    source: string
): PresentationDocument {
    const parser = new MarkdownIt({
        html: false
    })

    const lines = source.split(/\r\n|\n|\r/)
    const tokens = parser.parse(source, {})

    const boundaries = tokens
        .filter(token =>
            token.type === 'hr' &&
            token.level === 0 &&
            token.map !== null
        )
        .map(token => token.map!)

    const slides: Slide[] = []
    let start = 0

    function addSlide(end: number): void {
        const markdown = lines
            .slice(start, end)
            .join('\n')
            .trim()

        if (markdown.length > 0) {
            slides.push({
                index: slides.length,
                markdown
            })
        }
    }

    for (const [breakStart, breakEnd] of boundaries) {
        addSlide(breakStart)
        start = breakEnd
    }

    addSlide(lines.length)

    return { slides }
}
