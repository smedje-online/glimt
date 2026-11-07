
import MarkdownIt from 'markdown-it'

// ---------------------------------------------------------------------------
// Internal helpers for HTML comment stripping
// ---------------------------------------------------------------------------

interface StripLineState {
    line: string
    insideMultilineComment: boolean
}

interface Segment {
    text: string
    isCode: boolean
}

/**
 * Split a line into alternating code/non-code segments based on inline code spans.
 * Handles both single backtick and multi-backtick delimiters.
 */
function splitInlineCode(line: string): Segment[] {
    const segments: Segment[] = []
    let pos = 0

    while (pos < line.length) {
        const btIdx = line.indexOf('`', pos)
        if (btIdx < 0) {
            segments.push({ text: line.slice(pos), isCode: false })
            break
        }

        if (btIdx > pos) {
            segments.push({ text: line.slice(pos, btIdx), isCode: false })
        }

        let btStart = btIdx
        while (btStart < line.length && line[btStart] === '`') {
            btStart++
        }
        const btLen = btStart - btIdx

        const closingPattern = '`'.repeat(btLen)
        const closeIdx = line.indexOf(closingPattern, btStart)

        if (closeIdx >= 0) {
            const codeText = line.slice(btStart, closeIdx)
            segments.push({ text: closingPattern + codeText + closingPattern, isCode: true })
            pos = closeIdx + btLen
        } else {
            segments.push({ text: '`'.repeat(btLen), isCode: false })
            pos = btStart
        }
    }

    return segments
}

/**
 * Strip HTML comments from a non-code text segment, handling both single-line
 * and the start/end of multiline comments. Returns the cleaned text and whether
 * a multiline comment remains open.
 *
 * After a multiline comment closes (-->), the remaining text is re-processed
 * so that additional comments on the same line are also removed.
 */
function stripCommentsFromText(
    text: string,
    state: { insideMultilineComment: boolean }
): { text: string; insideMultilineComment: boolean } {
    let result = ''
    let insideComment = state.insideMultilineComment

    if (insideComment) {
        const closeIdx = text.indexOf('-->')
        if (closeIdx >= 0) {
            insideComment = false
            // Re-process text after --> to catch additional comments
            const afterClose = text.slice(closeIdx + 3)
            const reprocessed = stripCommentsFromText(afterClose, { insideMultilineComment: false })
            return { text: reprocessed.text, insideMultilineComment: reprocessed.insideMultilineComment }
        }
        // Still inside comment; discard everything on this line
        return { text: '', insideMultilineComment: true }
    }

    let remaining = text
    while (remaining.length > 0) {
        const openIdx = remaining.indexOf('<!--')
        if (openIdx < 0) {
            result += remaining
            break
        }

        result += remaining.slice(0, openIdx)
        remaining = remaining.slice(openIdx + 4)

        const closeIdx = remaining.indexOf('-->')
        if (closeIdx >= 0) {
            remaining = remaining.slice(closeIdx + 3)
        } else {
            insideComment = true
            break
        }
    }

    return { text: result, insideMultilineComment: insideComment }
}

/**
 * Strip HTML comments from a single line, tracking multiline comment state.
 * Preserves text before and after comments, and handles inline code spans.
 * Returns the processed line and whether a multiline comment is still open.
 */
function stripLineComments(
    line: string,
    state: { insideMultilineComment: boolean }
): StripLineState {
    const segments = splitInlineCode(line)

    let result = ''
    let insideComment = state.insideMultilineComment

    for (const seg of segments) {
        if (seg.isCode) {
            result += seg.text
            continue
        }

        const cleaned = stripCommentsFromText(seg.text, { insideMultilineComment: insideComment })
        result += cleaned.text
        insideComment = cleaned.insideMultilineComment
    }

    return { line: result, insideMultilineComment: insideComment }
}

/**
 * Process lines to strip HTML comments, joining text around multiline comments
 * that start and end mid-line so that "Before <!-- comment\n--> After" becomes
 * "Before  After" on a single line.
 *
 * Returns both the cleaned lines and a set of output line indices that originated
 * from code blocks, so that downstream cleanup can preserve code block formatting.
 */
function stripCommentsFromLines(
    lines: string[],
    codeLines: Set<number>
): { lines: string[]; outputCodeLines: Set<number> } {
    const result: string[] = []
    const outputCodeLines = new Set<number>()
    let insideMultilineComment = false
    // Buffer for text before a multiline comment that started mid-line
    let pendingBeforeComment = ''

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const isCode = codeLines.has(i)

        if (isCode) {
            // Flush any pending text before code block
            if (pendingBeforeComment) {
                result.push(pendingBeforeComment)
                pendingBeforeComment = ''
            }
            result.push(line)
            outputCodeLines.add(result.length - 1)
            continue
        }

        const stripped = stripLineComments(line, { insideMultilineComment })
        insideMultilineComment = stripped.insideMultilineComment

        if (insideMultilineComment) {
            // Check if the comment started mid-line (there's text before <!--)
            const hadOpenTag = !pendingBeforeComment && line.includes('<!--')
            if (hadOpenTag) {
                // Text before the comment start on this line
                pendingBeforeComment = stripped.line
            }
            // If we're still inside a comment that started on a previous line,
            // the stripped.line contains only text after --> if it closed,
            // or empty if it didn't close.
            if (!hadOpenTag && !pendingBeforeComment) {
                // Comment started on a previous line; if this line has text after -->,
                // it's in stripped.line. We'll join it with pendingBeforeComment later.
                if (stripped.line) {
                    // Comment closed on this line with text after
                    result.push(pendingBeforeComment + stripped.line)
                    pendingBeforeComment = ''
                }
                // If stripped.line is empty, the comment didn't close; skip the line.
            } else if (hadOpenTag) {
                // Comment started on this line; pendingBeforeComment has the text before <!--
                // If the comment didn't close on this line, we keep pending and wait.
            }
        } else {
            // Not inside a multiline comment
            if (pendingBeforeComment) {
                // Comment closed on this line; join pending text with current line
                result.push(pendingBeforeComment + stripped.line)
                pendingBeforeComment = ''
            } else {
                result.push(stripped.line)
            }
        }
    }

    // Flush any remaining pending text (unclosed comment at end)
    if (pendingBeforeComment) {
        result.push(pendingBeforeComment)
    }

    return { lines: result, outputCodeLines }
}

/**
 * Clean up excessive blank lines left by removed comments, collapsing
 * three or more consecutive newlines into two, and trimming trailing whitespace.
 * Skips lines that belong to code blocks so that code examples are not modified.
 */
function cleanupBlankLines(text: string, codeLines: Set<number>): string {
    const lines = text.split('\n')
    const result: string[] = []
    let consecutiveBlank = 0

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]

        if (codeLines.has(i)) {
            // Inside a code block — preserve exactly, reset blank counter
            result.push(line)
            consecutiveBlank = 0
            continue
        }

        if (line.trim().length === 0) {
            consecutiveBlank++
            // Limit to one blank line (Markdown paragraph separator) outside code blocks
            if (consecutiveBlank <= 1) {
                result.push(line)
            }
            // Skip additional blank lines
        } else {
            consecutiveBlank = 0
            // Trim trailing whitespace from non-code lines — trailing spaces are
            // meaningless in Markdown and can cause rendering artifacts.
            result.push(line.replace(/\s+$/, ''))
        }
    }

    // Trim trailing blank lines
    while (result.length > 0 && result[result.length - 1].trim().length === 0) {
        result.pop()
    }

    return result.join('\n')
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Remove HTML comments from Markdown content while preserving comment-like text
 * inside Markdown code constructs (fenced blocks, indented blocks, inline code).
 *
 * Uses markdown-it to detect code block structure, then strips comments from
 * the remaining text while preserving surrounding content.
 */
export function stripHtmlComments(markdown: string): string {
    const parser = new MarkdownIt({ html: false })
    const tokens = parser.parse(markdown, {})

    // Build a set of line ranges that are inside code blocks
    const codeLines = new Set<number>()
    for (const token of tokens) {
        if (token.type === 'fence' && token.map) {
            for (let i = token.map[0]; i < token.map[1]; i++) {
                codeLines.add(i)
            }
        } else if (token.type === 'code_block' && token.map) {
            for (let i = token.map[0]; i < token.map[1]; i++) {
                codeLines.add(i)
            }
        }
    }

    const lines = markdown.split('\n')
    const { lines: resultLines, outputCodeLines } = stripCommentsFromLines(lines, codeLines)

    return cleanupBlankLines(resultLines.join('\n'), outputCodeLines)
}

export interface Slide {
    index: number
    /** The original Markdown source for this slide (preserves HTML comments for future speaker note extraction). */
    markdown: string
    /** Markdown with HTML comments removed, safe for rendering. */
    renderedMarkdown: string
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
                markdown,
                renderedMarkdown: stripHtmlComments(markdown)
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
