
import MarkdownIt from 'markdown-it'
import type { PublicMarkdownBlocks, PublicSlide } from './document'

type MarkdownToken = ReturnType<InstanceType<typeof MarkdownIt>['parse']>[number]

function cloneToken(token: MarkdownToken): MarkdownToken {
    const clone = Object.assign(Object.create(Object.getPrototypeOf(token)), token) as MarkdownToken
    clone.attrs = token.attrs?.map(([name, value]) => [name, value] as [string, string]) ?? null
    clone.children = token.children?.map(cloneToken) ?? null
    return clone
}

function fragmentMarker(token: MarkdownToken, id: string, opening: boolean): MarkdownToken {
    const TokenConstructor = token.constructor as new (type: string, tag: string, nesting: number) => MarkdownToken
    const marker = new TokenConstructor('html_inline', '', 0)
    marker.content = opening ? `<span data-fragment-id="${id}">` : '</span>'
    marker.level = token.level
    return marker
}

function renderTokens(
    blocks: PublicMarkdownBlocks,
    parser: InstanceType<typeof MarkdownIt>,
    includeFragmentTargets: boolean
): string {
    if (!includeFragmentTargets) {
        return parser.renderer.render([...blocks.tokens], parser.options, {})
    }

    const tokens = blocks.tokens.map(cloneToken)
    const addMarker = (target: PublicMarkdownBlocks['targets'][number]) => {
        const token = tokens[target.tokenIndex]
        if (!token) return
        if (target.inline) {
            if (!token.children) return
            token.children.unshift(fragmentMarker(token, target.id, true))
            token.children.push(fragmentMarker(token, target.id, false))
        } else {
            token.attrSet('data-fragment-id', target.id)
        }
    }
    const visit = (targets: PublicMarkdownBlocks['targets']) => {
        for (const target of targets) {
            addMarker(target)
            visit(target.children)
        }
    }
    visit(blocks.targets)
    return parser.renderer.render(tokens, parser.options, {})
}

export interface SlideRenderer {
    render(markdown: string): string
    renderBlocks?(blocks: PublicMarkdownBlocks, includeFragmentTargets?: boolean): string
}

export function renderPublicSlide(
    renderer: SlideRenderer,
    slide: PublicSlide,
    includeFragmentTargets = false
): string {
    if (!slide.blocks) return renderer.render(slide.renderedMarkdown)
    if (!renderer.renderBlocks) throw new Error('The configured renderer cannot render public Markdown blocks.')
    return renderer.renderBlocks(slide.blocks, includeFragmentTargets)
}

export function renderPublicSlideWithFragmentTargets(renderer: SlideRenderer, slide: PublicSlide): string {
    return renderPublicSlide(renderer, slide, true)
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

    renderBlocks(blocks: PublicMarkdownBlocks, includeFragmentTargets = false): string {
        return renderTokens(blocks, this.parser, includeFragmentTargets)
    }
}
