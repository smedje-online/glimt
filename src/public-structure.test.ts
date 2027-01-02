import { describe, expect, it } from 'vitest'
import { parseDocument, type PublicSlide } from './document'
import { MarkdownItRenderer, renderPublicSlideWithFragmentTargets } from './renderer'
import type { PublicTarget } from './public-structure'

const renderer = new MarkdownItRenderer()

function flatten(targets: readonly PublicTarget[]): PublicTarget[] {
    return targets.flatMap(target => [target, ...flatten(target.children)])
}

function publicSlide(markdown: string): PublicSlide {
    return parseDocument(markdown).slides[0]
}

describe('public structural identities', () => {
    it('assigns deterministic slide-local identities independently of private notes', () => {
        const first = publicSlide('# Heading\n\nSame paragraph.\n\nSame paragraph.')
        const withNotes = publicSlide('# Heading\n\nSame paragraph.\n\n~~~notes\n# private heading\n\nPrivate paragraph.\n~~~\n\nSame paragraph.')
        const firstTargets = flatten(first.blocks!.targets)
        const noteTargets = flatten(withNotes.blocks!.targets)

        expect(firstTargets.map(target => [target.id, target.type, target.parentId])).toEqual(
            noteTargets.map(target => [target.id, target.type, target.parentId])
        )
        expect(firstTargets.map(target => target.id)).toEqual(['f0', 'f1', 'f2'])
        expect(new Set(firstTargets.map(target => target.id)).size).toBe(firstTargets.length)
        expect(withNotes.notes[0].markdown).toContain('Private paragraph.')
        expect(renderPublicSlideWithFragmentTargets(renderer, withNotes)).not.toContain('Private paragraph')
    })

    it('classifies paragraphs, standalone images, and linked standalone images from tokens', () => {
        const slide = publicSlide([
            '# Heading',
            '',
            'A paragraph with ![an inline image](/inline.png).',
            '',
            '![Standalone](/standalone.png)',
            '',
            '[![Linked](/linked.png)](/target)',
            '',
            '![First](/first.png) ![Second](/second.png)',
            '',
            '![Captioned](/captioned.png) caption text',
            '',
            'Text with ![an inline image](/inline.png)',
            ''
        ].join('\n'))
        const targets = flatten(slide.blocks!.targets)

        expect(targets.map(target => target.type)).toEqual([
            'heading', 'paragraph', 'image', 'image', 'paragraph', 'paragraph', 'paragraph'
        ])
        const html = renderPublicSlideWithFragmentTargets(renderer, slide)
        expect(html).toContain('<p data-fragment-id="f2"><img src="/standalone.png" alt="Standalone"></p>')
        expect(html).toContain('<p data-fragment-id="f3"><a href="/target"><img src="/linked.png" alt="Linked"></a></p>')
        expect(html).toContain('<p data-fragment-id="f4"><img src="/first.png" alt="First"> <img src="/second.png" alt="Second"></p>')
        expect(html).toContain('<p data-fragment-id="f5"><img src="/captioned.png" alt="Captioned"> caption text</p>')
        expect(html).toContain('<img src="/inline.png" alt="an inline image">')
    })

    it('preserves tight-list rendering and identities for linked image content', () => {
        const slide = publicSlide('- [![Alt](/image.png)](/target)\n- Text')
        const list = slide.blocks!.targets[0]

        expect(list.type).toBe('list')
        expect(list.children.map(item => item.type)).toEqual(['item', 'item'])
        expect(list.children[0].children[0].type).toBe('image')
        const html = renderPublicSlideWithFragmentTargets(renderer, slide)
        expect(html).toContain('<li data-fragment-id="f1"><span data-fragment-id="f2"><a href="/target"><img src="/image.png" alt="Alt"></a></span></li>')
        expect(html).toContain('<li data-fragment-id="f3"><span data-fragment-id="f4">Text</span></li>')
        expect(html).not.toContain('<p>')
    })

    it.each([
        ['tight', '- First\n- [![Alt](/image.png)](/target)\n  - Child'],
        ['loose', '- First\n\n- [![Alt](/image.png)](/target)\n  - Child']
    ])('preserves %s list item paragraph structure while marking a linked image', (_kind, markdown) => {
        const slide = publicSlide(markdown)
        const html = renderPublicSlideWithFragmentTargets(renderer, slide)
        const targets = flatten(slide.blocks!.targets)

        expect(targets.map(target => target.type)).toEqual([
            'list', 'item', 'paragraph', 'item', 'image', 'list', 'item', 'paragraph'
        ])
        expect(html).toContain('href="/target"')
        expect(html).toContain('src="/image.png"')
        expect(html).toContain('>Child</span>')
        expect(html).not.toContain('<li><a href="/target">')
    })

    it('models hierarchical list and quote targets and identifies complete code and table blocks', () => {
        const slide = publicSlide([
            '- Parent',
            '  - Child',
            '',
            '> A quote',
            '',
            '~~~ts',
            'const x = 1',
            '~~~',
            '',
            '| A | B |',
            '|---|---|',
            '| C | D |'
        ].join('\n'))
        const targets = flatten(slide.blocks!.targets)
        const html = renderPublicSlideWithFragmentTargets(renderer, slide)

        expect(targets.map(target => target.type)).toEqual([
            'list', 'item', 'paragraph', 'list', 'item', 'paragraph',
            'quote', 'paragraph', 'code', 'table'
        ])
        expect(targets.filter(target => target.contentBearing).map(target => target.type)).toEqual([
            'paragraph', 'paragraph', 'paragraph', 'code', 'table'
        ])
        expect(html).toContain('<blockquote data-fragment-id="f6">')
        expect(html).toContain('<pre><code data-fragment-id="f8" class="language-ts">')
        expect(html).toContain('<table data-fragment-id="f9">')
    })

    it('preserves empty structural identities without treating empty leaves as content', () => {
        const slide = publicSlide('#\n\n~~~\n~~~\n\n- Parent\n  - Child')
        const targets = flatten(slide.blocks!.targets)

        expect(targets.map(target => [target.id, target.type])).toEqual([
            ['f0', 'heading'],
            ['f1', 'code'],
            ['f2', 'list'],
            ['f3', 'item'],
            ['f4', 'paragraph'],
            ['f5', 'list'],
            ['f6', 'item'],
            ['f7', 'paragraph']
        ])
        expect(targets.filter(target => target.contentBearing).map(target => target.id)).toEqual(['f4', 'f7'])
    })
})