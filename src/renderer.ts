
import MarkdownIt from 'markdown-it'

export interface SlideRenderer {
    render(markdown: string): string
}

export class MarkdownItRenderer implements SlideRenderer {
    private readonly parser: InstanceType<typeof MarkdownIt>

    constructor() {
        this.parser = new MarkdownIt({
            html: false,
            linkify: true,
            typographer: false
        })
    }

    render(markdown: string): string {
        return this.parser.render(markdown)
    }
}
