
import MarkdownIt from 'markdown-it'

export interface Slide {
    index: number
    markdown: string
}

export interface PresentationDocument {
    slides: Slide[]
}

export interface DocumentOptions {
    slideBreak?: 'separator' | 'heading' | 'both'
    headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
}

export function parseDocument(
    source: string,
    options: DocumentOptions = {},
): PresentationDocument {
    const parser = new MarkdownIt({
        html: false
    })

    const lines = source.split(/\r\n|\n|\r/)
    const tokens = parser.parse(source, {})
    const slideBreak = options.slideBreak ?? 'separator'
    const headingLevel = slideBreak === 'separator'
        ? undefined
        : options.headingLevel ?? 2

    const boundaries: Array<{ start: number, end: number }> = []

    for (const token of tokens) {
        if (token.level !== 0 || token.map === null) {
            continue
        }

        if ((slideBreak === 'separator' || slideBreak === 'both') && token.type === 'hr') {
            boundaries.push({
                start: token.map[0],
                end: token.map[1]
            })
        }

        if (
            headingLevel !== undefined &&
            (slideBreak === 'heading' || slideBreak === 'both') &&
            token.type === 'heading_open' &&
            token.tag === `h${headingLevel}`
        ) {
            boundaries.push({
                start: token.map[0],
                end: token.map[0]
            })
        }
    }

    boundaries.sort((first, second) => first.start - second.start)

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

    for (const boundary of boundaries) {
        addSlide(boundary.start)
        start = boundary.end
    }

    addSlide(lines.length)

    return { slides }
}
