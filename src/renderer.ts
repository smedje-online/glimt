
import MarkdownIt from 'markdown-it'
import type { PublicMarkdownBlocks, PublicSlide } from './document'

export interface SlideRenderer {
    render(markdown: string): string
    renderBlocks?(blocks: PublicMarkdownBlocks): string
}

export function renderPublicSlide(renderer: SlideRenderer, slide: PublicSlide): string {
    if (!slide.blocks) return renderer.render(slide.renderedMarkdown)
    if (!renderer.renderBlocks) throw new Error('The configured renderer cannot render public Markdown blocks.')
    return renderer.renderBlocks(slide.blocks)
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

    renderBlocks(blocks: PublicMarkdownBlocks): string {
        return this.parser.renderer.render([...blocks.tokens], this.parser.options, {})
    }
}
