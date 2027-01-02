import MarkdownIt from 'markdown-it'
import type { FragmentTargetType } from './fragment-selector'

type MarkdownToken = ReturnType<InstanceType<typeof MarkdownIt>['parse']>[number]

export interface PublicTarget {
    readonly id: string
    readonly type: FragmentTargetType
    readonly parentId: string | null
    readonly children: readonly PublicTarget[]
    readonly contentBearing: boolean
    readonly tokenIndex: number
    readonly inline: boolean
}

interface MutableTarget {
    id: string
    type: FragmentTargetType
    parentId: string | null
    children: MutableTarget[]
    contentBearing: boolean
    tokenIndex: number
    inline: boolean
}

interface TokenFrame {
    tag: string
    tokenType: string
    token: MarkdownToken
    tokenIndex: number
    target?: MutableTarget
}

const targetForOpenToken: Readonly<Record<string, FragmentTargetType>> = {
    heading_open: 'heading',
    bullet_list_open: 'list',
    ordered_list_open: 'list',
    list_item_open: 'item',
    blockquote_open: 'quote',
    table_open: 'table'
}

function isStandaloneImage(children: readonly MarkdownToken[] | null | undefined): boolean {
    if (!children) return false
    const meaningful = children.filter(token => token.type !== 'text' || token.content.trim().length > 0)
    if (meaningful.length === 1) return meaningful[0].type === 'image'
    return meaningful.length === 3 &&
        meaningful[0].type === 'link_open' && meaningful[0].nesting === 1 &&
        meaningful[1].type === 'image' &&
        meaningful[2].type === 'link_close' && meaningful[2].nesting === -1
}

function hasMeaningfulInlineContent(children: readonly MarkdownToken[] | null | undefined): boolean {
    return children?.some(token => {
        if (token.type === 'image') return true
        if (token.type === 'text' || token.type === 'code_inline' || token.type === 'html_inline') {
            return token.content.trim().length > 0
        }
        return hasMeaningfulInlineContent(token.children)
    }) ?? false
}

function tableHasMeaningfulContent(tokens: readonly MarkdownToken[], startIndex: number): boolean {
    let depth = 0
    for (let index = startIndex; index < tokens.length; index++) {
        const token = tokens[index]
        if (token.type === 'table_open') depth++
        if (token.type === 'inline' && hasMeaningfulInlineContent(token.children)) return true
        if (token.type === 'table_close' && --depth === 0) return false
    }
    return false
}

function addTarget(
    type: FragmentTargetType,
    parent: MutableTarget | undefined,
    targets: MutableTarget[],
    nextId: () => string,
    tokenIndex: number,
    inline = false,
    contentBearing = false
): MutableTarget {
    const target: MutableTarget = {
        id: nextId(),
        type,
        parentId: parent?.id ?? null,
        children: [],
        contentBearing,
        tokenIndex,
        inline
    }
    if (parent) parent.children.push(target)
    else targets.push(target)
    return target
}

export function buildPublicTargets(tokens: readonly MarkdownToken[]): PublicTarget[] {
    const roots: MutableTarget[] = []
    const frames: TokenFrame[] = []
    let targetIndex = 0
    const nextId = () => `f${targetIndex++}`

    for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index]
        if (token.nesting === 1) {
            const parentFrame = [...frames].reverse().find(frame => frame.target)
            const type = targetForOpenToken[token.type]
            const insideTable = frames.some(frame => frame.tokenType === 'table_open')
            const target = type && !insideTable
                ? addTarget(
                    type,
                    parentFrame?.target,
                    roots,
                    nextId,
                    index,
                    false,
                    type === 'table' && tableHasMeaningfulContent(tokens, index)
                )
                : undefined
            frames.push({ tag: token.tag, tokenType: token.type, token, tokenIndex: index, target })
            continue
        }

        if (token.type === 'inline') {
            const heading = [...frames].reverse().find(frame => frame.tokenType === 'heading_open')
            if (heading?.target) heading.target.contentBearing = hasMeaningfulInlineContent(token.children)
            const paragraph = [...frames].reverse().find(frame => frame.tokenType === 'paragraph_open')
            const insideTable = frames.some(frame => frame.tokenType === 'table_open')
            if (!paragraph || insideTable) continue
            const type = isStandaloneImage(token.children) ? 'image' : 'paragraph'
            const parentFrame = [...frames].reverse().find(frame => frame.target)
            const targetTokenIndex = paragraph.token.hidden ? index : paragraph.tokenIndex
            const target = addTarget(
                type,
                parentFrame?.target,
                roots,
                nextId,
                targetTokenIndex,
                paragraph.token.hidden,
                hasMeaningfulInlineContent(token.children)
            )
            paragraph.target = target
            continue
        }

        if ((token.type === 'fence' || token.type === 'code_block') &&
            !frames.some(frame => frame.tokenType === 'table_open')) {
            const parentFrame = [...frames].reverse().find(frame => frame.target)
            addTarget('code', parentFrame?.target, roots, nextId, index, false, token.content.trim().length > 0)
        }

        if (token.nesting === -1) {
            for (let frameIndex = frames.length - 1; frameIndex >= 0; frameIndex--) {
                if (frames[frameIndex].tag === token.tag) {
                    frames.length = frameIndex
                    break
                }
            }
        }
    }

    return roots
}