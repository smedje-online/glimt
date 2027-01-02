import { describe, expect, it } from 'vitest'
import { parseDocument, projectPublicSlides } from './document'
import { resolveFragmentDefinition } from './fragment-definition'
import { resolveFragmentPlans } from './fragment-resolution'
import type { PublicTarget } from './public-structure'
import {
    ACCEPTANCE_DECK,
    FRONTEND_RECOVERY,
    MIXED_QUOTE_LIST_RECOVERY,
    NESTED_QUOTE_RECOVERY,
    THREE_ITEM_LIST
} from './fragment-fixtures'

function resolve(markdown: string, fragments: string, documentName = 'deck.md') {
    const document = parseDocument(markdown)
    const definition = resolveFragmentDefinition(
        `source: ${documentName}\nslides:\n  "1":\n    fragments:\n${fragments}`,
        'deck.glimt.yaml',
        documentName,
        document.slides
    )
    const result = resolveFragmentPlans(projectPublicSlides(document.slides), definition.definition)
    return { document, definition, result }
}

function groupContent(markdown: string, groups: readonly (readonly string[])[]): string[][] {
    const blocks = parseDocument(markdown).slides[0].blocks!
    const targets = new Map<string, { type: string; tokenIndex: number; inline: boolean; children: readonly unknown[] }>()
    const visit = (nodes: typeof blocks.targets) => {
        for (const target of nodes) {
            targets.set(target.id, target)
            visit(target.children)
        }
    }
    visit(blocks.targets)
    const contentFor = (id: string): string => {
        const target = targets.get(id)!
        if (target.type === 'code') return blocks.tokens[target.tokenIndex].content.trim()
        const tokenIndex = target.inline
            ? target.tokenIndex
            : blocks.tokens.findIndex((token, index) => index > target.tokenIndex && token.type === 'inline')
        return blocks.tokens[tokenIndex]?.content.replace(/\s+/g, ' ').trim() ?? target.type
    }
    return groups.map(group => group.map(contentFor))
}

describe('fragment resolution', () => {
    it('expands hierarchical selectors in parent/document order into exact reveal groups', () => {
        const { result } = resolve(ACCEPTANCE_DECK, `      - showEach: [paragraph, lists.items, heading]\n`)

        expect(result.plans[0].groups).toEqual([['f20'], ['f2'], ['f9'], ['f12'], ['f0']])
        expect(groupContent(ACCEPTANCE_DECK, result.plans[0].groups)).toEqual([
            ['End'], ['A'], ['B'], ['C'], ['Start']
        ])
        expect(result.effectiveStepCount).toBe(5)
        expect(result.diagnostics).toEqual([])
    })

    it.each([
        ['list.items', [['A'], ['B']]],
        ['lists.items', [['A'], ['B'], ['C']]],
        ['lists.item[1]', [['A'], ['C']]],
        ['list.items.list.items', [['a'], ['b']]],
        ['quotes.paragraphs', [['X'], ['Y'], ['Z']]],
        ['lists.item[2]', [['B']]]
    ])('expands %s without warning for unmatched intermediate parents', (selector, expected) => {
        const { result } = resolve(ACCEPTANCE_DECK, `      - showEach: ${selector}\n`)

        expect(groupContent(ACCEPTANCE_DECK, result.plans[0].groups)).toEqual(expected)
        expect(result.diagnostics).toEqual([])
    })

    it('preserves ordered grouped show contributions and keeps public content outside fragments visible', () => {
        const { result } = resolve(ACCEPTANCE_DECK, `      - show: [paragraph, lists.items, heading]\n`)

        expect(result.plans[0].groups).toEqual([['f20', 'f2', 'f9', 'f12', 'f0']])
        expect(groupContent(ACCEPTANCE_DECK, result.plans[0].groups)).toEqual([
            ['End', 'A', 'B', 'C', 'Start']
        ])
    })

    it('resolves every approved block type in hierarchical document order', () => {
        const markdown = `# Heading

Root paragraph

- First
- Second

~~~js
const value = 1
~~~

> Quoted paragraph

| A | B |
|---|---|
| x | y |

![Image](/pic.png)`
        const { document, result } = resolve(markdown, `      - showEach:\n          - headings\n          - paragraphs\n          - lists.items\n          - codes\n          - quotes.paragraphs\n          - tables\n          - images\n`)
        const targets = new Map<string, string>()
        const visit = (nodes: readonly PublicTarget[]) => {
            for (const target of nodes) {
                targets.set(target.id, target.type)
                visit(target.children)
            }
        }
        visit(document.slides[0].blocks!.targets)

        expect(result.plans[0].groups.map(group => group.map(id => targets.get(id)))).toEqual([
            ['heading'], ['paragraph'], ['item'], ['item'], ['code'], ['paragraph'], ['table'], ['image']
        ])
        expect(groupContent(markdown, result.plans[0].groups)).toEqual([
            ['Heading'], ['Root paragraph'], ['First'], ['Second'], ['const value = 1'],
            ['Quoted paragraph'], ['A'], ['![Image](/pic.png)']
        ])
        expect(result.diagnostics).toEqual([])
    })

    it.each([
        ['tight', '- First\n- Text\n  - Child'],
        ['loose', '- First\n\n- Text\n  - Child']
    ])('selects only the direct tight or loose list-item paragraph (%s)', (_kind, markdown) => {
        const { result } = resolve(markdown, `      - show: list.item[2].paragraph\n`)

        expect(groupContent(markdown, result.plans[0].groups)).toEqual([['Text']])
        expect(result.diagnostics).toEqual([])
    })

    it('keeps repeated nested structures separately addressable across private notes', () => {
        const markdown = '- Same\n  - Identical\n\n~~~notes\nPrivate structure\n~~~\n\n- Same\n  - Identical'
        const first = resolve(markdown, `      - show: list[1].item[1].list.item[1]\n`)
        const second = resolve(markdown, `      - show: list[2].item[1].list.item[1]\n`)

        expect(groupContent(markdown, first.result.plans[0].groups)).toEqual([['Identical']])
        expect(groupContent(markdown, second.result.plans[0].groups)).toEqual([['Identical']])
        expect(first.result.plans[0].groups[0][0]).not.toBe(second.result.plans[0].groups[0][0])
        expect(first.document.slides[0].notes[0].markdown).toContain('Private structure')
    })

    it('warns only when a valid selector expands to nothing and keeps independent matches', () => {
        const { result } = resolve(ACCEPTANCE_DECK, `      - show: ["lists.item[9]", image]\n      - showEach: lists.item[8]\n      - show: paragraph\n`)

        expect(groupContent(ACCEPTANCE_DECK, result.plans[0].groups)).toEqual([['[![I](/pic.png)](/go)'], ['End']])
        expect(result.diagnostics.map(item => item.code)).toEqual([
            'MISSING_FRAGMENT_TARGET', 'MISSING_FRAGMENT_TARGET'
        ])
        expect(result.diagnostics.every(item => item.severity === 'warning')).toBe(true)
    })

    it('uses first contribution, keeps nonduplicate members of a group and drops empty actions', () => {
        const { result } = resolve(`![I](/pic.png)\n\nText\n\nOther`, `      - show: image\n      - show: [image, paragraphs]\n      - show: paragraphs\n`)

        expect(groupContent(`![I](/pic.png)\n\nText\n\nOther`, result.plans[0].groups)).toEqual([
            ['![I](/pic.png)'], ['Text', 'Other']
        ])
        expect(result.plans[0].groups).toHaveLength(2)
        expect(result.diagnostics.map(item => item.code)).toEqual([
            'REDUNDANT_FRAGMENT_TARGET', 'REDUNDANT_FRAGMENT_TARGET', 'REDUNDANT_FRAGMENT_TARGET'
        ])
    })

    it('removes decoration-only ancestors before order recovery and retains an effective plan', () => {
        const { result } = resolve(THREE_ITEM_LIST, `      - showEach: list.items\n      - show: list\n`)

        expect(groupContent(THREE_ITEM_LIST, result.plans[0].groups)).toEqual([
            ['JavaScript'], ['TypeScript'], ['Python']
        ])
        expect(result.effectiveStepCount).toBe(3)
        expect(result.diagnostics.map(item => item.code)).toEqual(['REDUNDANT_FRAGMENT_ANCESTOR'])
    })

    it('keeps the first contribution and drops a redundant list after removing duplicate items', () => {
        const fragments = `      - show: list\n      - show: list.item[01]\n      - showEach: list.items\n`
        const unordered = resolve(THREE_ITEM_LIST, fragments)
        const orderedMarkdown = '1. JavaScript\n2. TypeScript\n3. Python'
        const ordered = resolve(orderedMarkdown, fragments)

        expect(groupContent(THREE_ITEM_LIST, unordered.result.plans[0].groups)).toEqual([
            ['JavaScript'], ['TypeScript'], ['Python']
        ])
        expect(groupContent(orderedMarkdown, ordered.result.plans[0].groups)).toEqual([
            ['JavaScript'], ['TypeScript'], ['Python']
        ])
        expect(unordered.result.diagnostics.map(item => item.code)).toEqual([
            'REDUNDANT_FRAGMENT_TARGET', 'REDUNDANT_FRAGMENT_ANCESTOR'
        ])
        expect(ordered.result.diagnostics.map(item => item.code)).toEqual([
            'REDUNDANT_FRAGMENT_TARGET', 'REDUNDANT_FRAGMENT_ANCESTOR'
        ])
    })

    it('recovers the smallest conflicting list and preserves grouped targets outside it', () => {
        const fragments = `      - show: ["list.item[1].list.item[1].list.item[1]", "list.item[2]"]\n      - show: list.item[1].list.item[1]\n      - show: list.item[1].list.item[2]\n      - show: paragraph\n`
        const { result } = resolve(FRONTEND_RECOVERY, fragments)

        expect(groupContent(FRONTEND_RECOVERY, result.plans[0].groups)).toEqual([
            ['Backend'], ['End']
        ])
        expect(result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
    })

    it('recovers the React/JavaScript ordering conflict while preserving the first End contribution', () => {
        const fragments = `      - show: ["list.item[1].list.item[1].list.item[1]", paragraph]\n      - show: list.item[1].list.item[1]\n      - show: paragraph\n`
        const { result } = resolve(FRONTEND_RECOVERY, fragments)

        expect(groupContent(FRONTEND_RECOVERY, result.plans[0].groups)).toEqual([['End']])
        expect(result.effectiveStepCount).toBe(1)
        expect(result.diagnostics.map(item => item.code)).toEqual([
            'REDUNDANT_FRAGMENT_TARGET', 'FRAGMENT_ORDER_CONFLICT'
        ])
    })

    it('recovers a nested quote without discarding the outer quote or following steps', () => {
        const fragments = `      - show: quote.quote.paragraph\n      - show: quote.quote\n      - show: quote.paragraph\n      - show: paragraph\n`
        const { result } = resolve(NESTED_QUOTE_RECOVERY, fragments)

        expect(groupContent(NESTED_QUOTE_RECOVERY, result.plans[0].groups)).toEqual([
            ['Outer'], ['End']
        ])
        expect(result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
    })

    it('keeps a recovered nested quote under its surviving outer quote reveal', () => {
        const fragments = `      - show: quote\n      - show: quote.quote.paragraph\n      - show: quote.quote\n      - show: paragraph\n`
        const { result } = resolve(NESTED_QUOTE_RECOVERY, fragments)

        expect(groupContent(NESTED_QUOTE_RECOVERY, result.plans[0].groups)).toEqual([
            ['Outer'], ['End']
        ])
        expect(result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
    })

    it('recovers a mixed quote/list subtree while preserving a grouped outside paragraph', () => {
        const fragments = `      - show: ["quote.list.item[1]", paragraph]\n      - show: quote\n`
        const { result } = resolve(MIXED_QUOTE_LIST_RECOVERY, fragments)

        expect(groupContent(MIXED_QUOTE_LIST_RECOVERY, result.plans[0].groups)).toEqual([['End']])
        expect(result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
    })

    it('keeps surviving outer reveal conditions over an independently recovered nested list', () => {
        const fragments = `      - show: list.item[1]\n      - show: list.item[1].list.item[1].list.item[1]\n      - show: list.item[1].list.item[1]\n      - show: list.item[2]\n`
        const { result } = resolve(FRONTEND_RECOVERY, fragments)

        expect(result.plans[0].groups).toEqual([['f1'], ['f13']])
        expect(groupContent(FRONTEND_RECOVERY, result.plans[0].groups)).toEqual([
            ['Frontend'], ['Backend']
        ])
        expect(result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
    })

    it('addresses repeated text by identity and keeps selector indices exact above safe integers', () => {
        const repeated = 'Same\n\nSame'
        const { result } = resolve(repeated, `      - show: paragraph[2]\n`)
        const huge = resolve(repeated, `      - show: paragraph[9007199254740993]\n`)

        expect(result.plans[0].groups).toEqual([['f1']])
        expect(groupContent(repeated, result.plans[0].groups)).toEqual([['Same']])
        expect(huge.result.plans[0].groups).toEqual([])
        expect(huge.result.effectiveStepCount).toBe(0)
        expect(huge.result.diagnostics.map(item => item.code)).toEqual(['MISSING_FRAGMENT_TARGET'])
    })

    it('normalizes multi-digit slide paths and selector indices without numeric conversion', () => {
        const markdown = [
            '# One',
            '# Two',
            '## Child 1',
            '### Grandchild 1',
            '### Grandchild 2',
            '### Grandchild 3\n\n- A\n- B\n- C',
            ...Array.from({ length: 8 }, (_, index) => `## Child ${index + 2}`),
            '## Child 10\n\nParagraph ten'
        ].join('\n\n---\n\n')
        const document = parseDocument(markdown)
        const definition = resolveFragmentDefinition(`source: multi.md
slides:
  "02.01": { fragments: [{ show: heading }] }
  "02.010": { fragments: [{ show: paragraph }] }
  "002.001.003": { fragments: [{ show: "list.item[003]" }] }
`, 'multi.glimt.yaml', 'multi.md', document.slides)
        const result = resolveFragmentPlans(projectPublicSlides(document.slides), definition.definition)
        const slides = new Map(document.slides.map(slide => [slide.reference, slide]))
        const thirdItem = slides.get('2.1.3')!.blocks!.targets[1].children[2]

        expect(definition.diagnostics).toEqual([])
        expect(result.diagnostics).toEqual([])
        expect(result.plans.find(plan => plan.reference === '2.1')?.groups).toEqual([['f0']])
        expect(result.plans.find(plan => plan.reference === '2.10')?.groups).toEqual([['f1']])
        expect(result.plans.find(plan => plan.reference === '2.1.3')?.groups).toEqual([[thirdItem.id]])
        expect(result.effectiveStepCount).toBe(3)
    })

    it('does not resolve private notes as code or expose them through targets', () => {
        const markdown = 'Public\n\n~~~~notes\n~~~js\nSECRET\n~~~\n~~~~'
        const { document, result } = resolve(markdown, `      - show: code\n`)

        expect(document.slides[0].notes[0].markdown).toContain('SECRET')
        expect(document.slides[0].blocks?.targets.map(target => target.type)).toEqual(['paragraph'])
        expect(result.plans[0].groups).toEqual([])
        expect(result.diagnostics.map(item => item.code)).toEqual(['MISSING_FRAGMENT_TARGET'])
    })

    it('creates deterministic zero-effective-step plans after recovery and for plain presentations', () => {
        const fragments = `      - showEach: list.item[1].list.items\n      - show: list.item[1]\n`
        const recovered = resolve(ACCEPTANCE_DECK, fragments)
        const plain = resolve(ACCEPTANCE_DECK, '')

        expect(recovered.result.plans[0].groups).toEqual([])
        expect(recovered.result.effectiveStepCount).toBe(0)
        expect(recovered.result.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
        expect(plain.result.plans[0].groups).toEqual([])
        expect(plain.result.effectiveStepCount).toBe(0)
        expect(plain.result.diagnostics).toEqual([])
    })

    it('removes empty targets from grouped steps while keeping meaningful descendants', () => {
        const markdown = '#\n\n~~~\n~~~\n\n- Parent\n  - Child'
        const { result } = resolve(markdown, `      - showEach: [heading, code, list.item]\n`)

        expect(result.plans[0].groups).toEqual([['f3']])
        expect(result.effectiveStepCount).toBe(1)
        expect(result.diagnostics.map(item => item.code)).toContain('REDUNDANT_FRAGMENT_ANCESTOR')
    })

    it('filters empty heading and code leaves nested in grouped quotes', () => {
        const markdown = '> #\n>\n> ~~~\n> ~~~\n>\n> Meaningful'
        const { document, result } = resolve(markdown, '      - show: [quote.heading, quote.code, quote.paragraph]\n')
        const quote = document.slides[0].blocks!.targets[0]
        const paragraph = quote.children.find(target => target.type === 'paragraph')!

        expect(quote.children.filter(target => target.type === 'heading' || target.type === 'code')
            .every(target => !target.contentBearing)).toBe(true)
        expect(result.plans[0].groups).toEqual([[paragraph.id]])
        expect(result.effectiveStepCount).toBe(1)
    })
})