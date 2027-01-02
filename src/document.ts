
import MarkdownIt from 'markdown-it'
import { buildPublicTargets, type PublicTarget } from './public-structure'

type MarkdownItParser = InstanceType<typeof MarkdownIt>
type MarkdownToken = ReturnType<MarkdownItParser['parse']>[number]
type HeadingRank = 1 | 2 | 3 | 4 | 5 | 6

interface FenceOpening {
    marker: string
    info: string
}

interface NoteRange {
    startLine: number
    endLine: number
}

interface SlideSegment {
    startLine: number
    endLine: number
    blocks: MarkdownToken[]
    publicBlocks: PublicMarkdownBlocks
    hasNonWhitespaceSource: boolean
    notes: PrivateNote[]
    noteRanges: NoteRange[]
    markdown?: string
}

export interface PrivateNote {
    location: {
        line: number
    }
    info: string
    markdown: string
}

export interface PublicSlide {
    index: number
    rank: HeadingRank
    depth: number
    parentIndex: number | null
    reference: string
    markdown: string
    renderedMarkdown: string
    blocks?: PublicMarkdownBlocks
}

export interface PublicMarkdownBlocks {
    readonly tokens: readonly MarkdownToken[]
    readonly targets: readonly PublicTarget[]
}

export interface Slide extends PublicSlide {
    notes: PrivateNote[]
}

export interface PresentationDocument {
    readonly source: string
    slides: Slide[]
    diagnostics: DocumentDiagnostic[]
}

export interface DocumentDiagnostic {
    code: 'EMPTY_DOCUMENT' | 'RANK_GAP' | 'UNCLOSED_NOTE' | 'NESTED_NOTE'
    severity: 'warning' | 'error'
    message: string
    location?: {
        line: number
    }
}

function lineOffsets(lines: readonly string[]): number[] {
    const offsets = new Array<number>(lines.length)
    let offset = 0
    for (let index = 0; index < lines.length; index++) {
        offsets[index] = offset
        offset += lines[index].length + 1
    }
    return offsets
}

function fenceOpening(line: string): FenceOpening | undefined {
    const match = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)$/.exec(line)
    if (!match) return undefined
    return { marker: match[1], info: match[2] }
}

function isNotesInfo(info: string): boolean {
    return /^[Nn][Oo][Tt][Ee][Ss](?:$|[ \t])/.test(info.replace(/^[ \t]*/, ''))
}

function hasMarkdownClosingFence(
    lines: readonly string[],
    token: MarkdownToken,
    opening: FenceOpening | undefined
): boolean {
    if (!opening || !token.map || opening.marker !== token.markup) return false
    const closingLineIndex = token.map[1] - 1
    if (closingLineIndex <= token.map[0]) return false
    const closing = /^ {0,3}(`+|~+)[ \t]*$/.exec(lines[closingLineIndex] ?? '')
    return Boolean(closing &&
        closing[1][0] === opening.marker[0] &&
        closing[1].length >= opening.marker.length)
}

function createSegment(startLine: number): SlideSegment {
    return {
        startLine,
        endLine: startLine,
        blocks: [],
        publicBlocks: { tokens: [], targets: [] },
        hasNonWhitespaceSource: false,
        notes: [],
        noteRanges: []
    }
}

function publicMarkdownFor(segment: SlideSegment, lines: readonly string[]): string {
    if (segment.blocks.length === 0) return ''

    const protectedLines = new Uint8Array(segment.endLine - segment.startLine)
    for (const token of segment.blocks) {
        if (!token.map) continue
        const start = Math.max(token.map[0], segment.startLine) - segment.startLine
        const end = Math.min(token.map[1], segment.endLine) - segment.startLine
        for (let line = start; line < end; line++) protectedLines[line] = 1

        if (token.type === 'fence') {
            const lastMappedLine = lines[token.map[1] - 1] ?? ''
            const closingFence = /^ {0,3}(`+|~+)[ \t]*$/.exec(lastMappedLine)
            const isClosed = closingFence && closingFence[1][0] === token.markup[0] &&
                closingFence[1].length >= token.markup.length
            if (!isClosed) {
                const trailingStart = Math.max(0, token.map[1] - segment.startLine)
                for (let line = trailingStart; line < protectedLines.length; line++) protectedLines[line] = 1
            }
        }
    }

    const publicLines: { text: string; protected: boolean }[] = []
    let noteIndex = 0
    for (let sourceLine = segment.startLine; sourceLine < segment.endLine;) {
        const range = segment.noteRanges[noteIndex]
        if (range && sourceLine === range.startLine) {
            publicLines.push({ text: '', protected: false })
            sourceLine = range.endLine
            noteIndex++
        } else {
            const lineIndex = sourceLine - segment.startLine
            publicLines.push({ text: lines[sourceLine], protected: protectedLines[lineIndex] === 1 })
            sourceLine++
        }
    }

    let first = 0
    let last = publicLines.length
    while (first < last && !publicLines[first].protected && /^[ \t]*$/.test(publicLines[first].text)) first++
    while (last > first && !publicLines[last - 1].protected && /^[ \t]*$/.test(publicLines[last - 1].text)) last--
    return publicLines.slice(first, last).map(line => line.text).join('\n').replace(/\n{3,}/g, '\n\n')
}

function sanitizePublicToken(token: MarkdownToken): MarkdownToken {
    token.meta = null
    token.children?.forEach(sanitizePublicToken)
    return token
}

function publicBlocksFor(segment: SlideSegment, lines: readonly string[], parser: MarkdownItParser): PublicMarkdownBlocks {
    const source = lines.slice(segment.startLine, segment.endLine).join('\n')
    const privateOpeners = new Set(segment.noteRanges.map(range => range.startLine - segment.startLine))

    const tokens = parser.parse(source, {}).filter(token =>
        token.type !== 'fence' || token.level !== 0 || !token.map || !privateOpeners.has(token.map[0])
    ).map(sanitizePublicToken)
    return { tokens, targets: buildPublicTargets(tokens) }
}

function segmentHasNonWhitespaceSource(segment: SlideSegment, lines: readonly string[]): boolean {
    for (let line = segment.startLine; line < segment.endLine; line++) {
        if (lines[line].trim().length > 0) return true
    }
    return false
}

function emptyDocument(source: string, diagnostics: DocumentDiagnostic[]): PresentationDocument {
    diagnostics.push({
        code: 'EMPTY_DOCUMENT',
        severity: 'error',
        message: 'The presentation contains no slides.'
    })
    return { source, slides: [], diagnostics }
}

export function projectPublicSlides(slides: readonly Slide[]): PublicSlide[] {
    return slides.map(({ index, rank, depth, parentIndex, reference, markdown, renderedMarkdown, blocks }) => ({
        index,
        rank,
        depth,
        parentIndex,
        reference,
        markdown,
        renderedMarkdown,
        blocks
    }))
}

export function parseDocument(source: string): PresentationDocument {
    const normalized = source.replace(/\r\n?/g, '\n')
    const lines = normalized.split('\n')
    const offsets = lineOffsets(lines)
    const parser = new MarkdownIt({ html: false, linkify: true, typographer: false })
    const tokens = parser.parse(normalized, {})
    const diagnostics: DocumentDiagnostic[] = []
    const segments: SlideSegment[] = []
    let segment = createSegment(0)

    for (const token of tokens) {
        if (token.type === 'fence' && token.map) {
            const opening = fenceOpening(lines[token.map[0]] ?? '')
            const info = token.level === 0 ? opening?.info ?? token.info : token.info
            if (isNotesInfo(info)) {
                const line = token.map[0] + 1
                if (token.level !== 0) {
                    diagnostics.push({
                        code: 'NESTED_NOTE',
                        severity: 'error',
                        message: 'A private notes fence cannot be nested in a list or quote.',
                        location: { line }
                    })
                    continue
                }

                if (!hasMarkdownClosingFence(lines, token, opening)) {
                    diagnostics.push({
                        code: 'UNCLOSED_NOTE',
                        severity: 'error',
                        message: 'A private notes fence is not closed by a valid matching fence.',
                        location: { line }
                    })
                    continue
                }

                const closingLine = token.map[1] - 1
                const bodyStart = offsets[token.map[0] + 1] ?? normalized.length
                const bodyEnd = offsets[closingLine] ?? normalized.length
                segment.notes.push({
                    location: { line },
                    info: opening?.info ?? token.info,
                    markdown: normalized.slice(bodyStart, bodyEnd)
                })
                segment.noteRanges.push({ startLine: token.map[0], endLine: token.map[1] })
                continue
            }
        }

        if (token.type === 'hr' && token.level === 0 && token.map &&
            /^ {0,3}---[ \t]*$/.test(lines[token.map[0]] ?? '')) {
            segment.endLine = token.map[0]
            segments.push(segment)
            segment = createSegment(token.map[1])
            continue
        }

        if (token.level === 0 && token.map) segment.blocks.push(token)
    }

    segment.endLine = lines.length
    segments.push(segment)

    if (diagnostics.some(diagnostic => diagnostic.severity === 'error')) {
        return { source, slides: [], diagnostics }
    }

    for (const candidate of segments) {
        candidate.hasNonWhitespaceSource = segmentHasNonWhitespaceSource(candidate, lines)
        candidate.markdown = publicMarkdownFor(candidate, lines)
        candidate.publicBlocks = candidate.hasNonWhitespaceSource ? publicBlocksFor(candidate, lines, parser) : { tokens: [], targets: [] }
    }
    const hasContent = (candidate: SlideSegment) => candidate.hasNonWhitespaceSource || candidate.notes.length > 0
    const firstContent = segments.findIndex(hasContent)
    let lastContent = -1
    for (let index = segments.length - 1; index >= 0; index--) {
        if (hasContent(segments[index])) {
            lastContent = index
            break
        }
    }

    if (firstContent < 0) return emptyDocument(source, diagnostics)

    const slides: Slide[] = []
    const siblingCounts = new Map<number | null, number>()
    const parentStack: number[] = []
    let previousRank: HeadingRank = 1

    for (let segmentIndex = firstContent; segmentIndex <= lastContent; segmentIndex++) {
        const candidate = segments[segmentIndex]
        const firstBlock = candidate.blocks[0]
        const heading = firstBlock?.type === 'heading_open' ? firstBlock : undefined
        const explicitRank = heading?.tag.match(/^h([1-6])$/)?.[1]
        const rank = (explicitRank ? Number(explicitRank) : previousRank) as HeadingRank

        while (parentStack.length > 0 && slides[parentStack[parentStack.length - 1]].rank >= rank) {
            parentStack.pop()
        }
        const parentIndex = parentStack.length > 0 ? parentStack[parentStack.length - 1] : null
        const parent = parentIndex === null ? undefined : slides[parentIndex]
        const siblingNumber = (siblingCounts.get(parentIndex) ?? 0) + 1
        siblingCounts.set(parentIndex, siblingNumber)
        const reference = parent ? `${parent.reference}.${siblingNumber}` : String(siblingNumber)

        if (explicitRank && slides.length > 0 && rank > previousRank + 1 && heading?.map) {
            diagnostics.push({
                code: 'RANK_GAP',
                severity: 'warning',
                message: `Heading rank descends from H${previousRank} to H${rank}; missing heading ranks do not create slides.`,
                location: { line: heading.map[0] + 1 }
            })
        }

        const markdown = candidate.markdown!
        const slide: Slide = {
            index: slides.length,
            rank,
            depth: parent ? parent.depth + 1 : 0,
            parentIndex,
            reference,
            markdown,
            renderedMarkdown: markdown,
            blocks: candidate.publicBlocks,
            notes: candidate.notes
        }
        slides.push(slide)
        parentStack.push(slide.index)
        previousRank = rank
    }

    return { source, slides, diagnostics }
}
