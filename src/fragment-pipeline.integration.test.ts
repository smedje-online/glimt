/**
 * @vitest-environment jsdom
 */
import MarkdownIt from 'markdown-it'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudienceView } from './audience-view'
import { parseDocument, projectPublicSlides } from './document'
import { resolveFragmentDefinition } from './fragment-definition'
import { resolveFragmentPlans } from './fragment-resolution'
import {
    ACCEPTANCE_DECK,
    FRONTEND_RECOVERY,
    NESTED_LIST_QUOTE_RECOVERY,
    NESTED_QUOTE_RECOVERY
} from './fragment-fixtures'
import { MarkdownItRenderer, renderPublicSlideWithFragmentTargets } from './renderer'
import { PresentationRuntime } from './runtime'

let fragmentStyle: HTMLStyleElement

function prepare(markdown: string, documentPath: string, definitionSource: string) {
    const documentModel = parseDocument(markdown)
    const definition = resolveFragmentDefinition(
        definitionSource,
        `${documentPath.slice(0, -'.md'.length)}.glimt.yaml`,
        documentPath,
        documentModel.slides
    )
    const slides = projectPublicSlides(documentModel.slides)
    const resolution = resolveFragmentPlans(slides, definition.definition)
    const renderer = new MarkdownItRenderer()
    const renderBlocks = vi.spyOn(renderer, 'renderBlocks')
    const html = renderPublicSlideWithFragmentTargets(renderer, slides[0])
    const slide = documentElement(`<section class="glimt-slide" hidden>${html}</section>`)
    const slideContainer = document.createElement('div')
    slideContainer.append(slide)
    const status = document.createElement('div')
    document.body.append(slideContainer, status)
    const runtime = new PresentationRuntime(1, undefined, [resolution.plans[0].groups.length])
    const view = new AudienceView(runtime, slideContainer, status, resolution.plans)
    return { documentModel, definition, resolution, renderer, renderBlocks, runtime, view, slide }
}

function documentElement(html: string): HTMLElement {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = html
    return wrapper.firstElementChild as HTMLElement
}

describe('fragment public pipeline integration', () => {
    beforeEach(() => {
        class MockResizeObserver {
            observe() {}
            disconnect() {}
        }
        ;(globalThis as any).ResizeObserver = MockResizeObserver
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
        fragmentStyle = document.createElement('style')
        fragmentStyle.textContent = '.glimt-fragment-hidden, .glimt-fragment-hidden * { visibility: hidden !important; }'
        document.head.append(fragmentStyle)
    })

    afterEach(() => {
        vi.restoreAllMocks()
        fragmentStyle.remove()
        document.body.innerHTML = ''
    })

    it('reuses checkpoint-one deck targets through plan, shared render, and local playback without reparsing', () => {
        const markdownParse = vi.spyOn(MarkdownIt.prototype, 'parse')
        const result = prepare(
            ACCEPTANCE_DECK,
            'course/deck.md',
            `source: deck.md\nslides:\n  "1":\n    fragments:\n      - showEach: lists.items\n`
        )

        expect(markdownParse).toHaveBeenCalledTimes(2)
        expect(result.definition.diagnostics).toEqual([])
        expect(result.resolution.plans[0].groups).toEqual([['f2'], ['f9'], ['f12']])
        expect(result.slide.textContent).toContain('Start')
        expect(result.slide.textContent).toContain('End')

        const itemA = result.slide.querySelector<HTMLElement>('[data-fragment-id="f2"]')!
        const itemB = result.slide.querySelector<HTMLElement>('[data-fragment-id="f9"]')!
        const itemC = result.slide.querySelector<HTMLElement>('[data-fragment-id="f12"]')!
        expect(window.getComputedStyle(itemA).visibility).toBe('hidden')
        expect(window.getComputedStyle(itemB).visibility).toBe('hidden')
        expect(window.getComputedStyle(itemC).visibility).toBe('hidden')

        const parseCount = markdownParse.mock.calls.length
        const renderCount = result.renderBlocks.mock.calls.length
        result.runtime.next()
        expect(window.getComputedStyle(itemA).visibility).toBe('visible')
        expect(window.getComputedStyle(itemB).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(itemB).visibility).toBe('visible')
        expect(window.getComputedStyle(itemC).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(itemC).visibility).toBe('visible')
        result.runtime.previous()
        expect(window.getComputedStyle(itemC).visibility).toBe('hidden')
        result.runtime.previous()
        expect(window.getComputedStyle(itemB).visibility).toBe('hidden')
        expect(markdownParse).toHaveBeenCalledTimes(parseCount)
        expect(result.renderBlocks).toHaveBeenCalledTimes(renderCount)

        result.view.dispose()
        result.slide.parentElement?.remove()
    })

    it('keeps recovered content under its surviving hidden list-item ancestor in both directions', () => {
        const result = prepare(
            FRONTEND_RECOVERY,
            'recovery.md',
            `source: recovery.md\nslides:\n  "1":\n    fragments:\n      - show: list.item[1]\n      - show: list.item[1].list.item[1].list.item[1]\n      - show: list.item[1].list.item[1]\n      - show: list.item[2]\n`
        )
        const frontend = result.slide.querySelector<HTMLElement>('[data-fragment-id="f1"]')!
        const reactParagraph = result.slide.querySelector<HTMLElement>('[data-fragment-id="f8"]')!
        const backend = result.slide.querySelector<HTMLElement>('[data-fragment-id="f13"]')!
        const end = result.slide.querySelector<HTMLElement>('[data-fragment-id="f20"]')!

        expect(result.resolution.plans[0].groups).toEqual([['f1'], ['f13']])
        expect(result.resolution.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
        expect(window.getComputedStyle(frontend).visibility).toBe('hidden')
        expect(window.getComputedStyle(reactParagraph).visibility).toBe('hidden')
        expect(window.getComputedStyle(backend).visibility).toBe('hidden')
        expect(window.getComputedStyle(end).visibility).toBe('visible')

        result.runtime.next()
        expect(window.getComputedStyle(frontend).visibility).toBe('visible')
        expect(window.getComputedStyle(reactParagraph).visibility).toBe('visible')
        expect(window.getComputedStyle(backend).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(backend).visibility).toBe('visible')
        result.runtime.previous()
        expect(window.getComputedStyle(backend).visibility).toBe('hidden')
        result.runtime.previous()
        expect(window.getComputedStyle(frontend).visibility).toBe('hidden')
        expect(window.getComputedStyle(reactParagraph).visibility).toBe('hidden')

        result.view.dispose()
        result.slide.parentElement?.remove()
    })

    it('recovers a mixed nested quote/list plan without an independent quote reveal condition', () => {
        const result = prepare(
            NESTED_LIST_QUOTE_RECOVERY,
            'mixed.md',
            `source: mixed.md\nslides:\n  "1":\n    fragments:\n      - show: list.item\n      - show: list.item.quote.list.item\n      - show: list.item.quote\n      - show: paragraph\n`
        )

        expect(result.resolution.plans[0].groups).toEqual([['f1'], ['f10']])
        expect(result.resolution.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
        const outerItem = result.slide.querySelector<HTMLElement>('[data-fragment-id="f1"]')!
        const nestedQuote = result.slide.querySelector<HTMLElement>('[data-fragment-id="f2"]')!
        const end = result.slide.querySelector<HTMLElement>('[data-fragment-id="f10"]')!

        expect(window.getComputedStyle(outerItem).visibility).toBe('hidden')
        expect(window.getComputedStyle(nestedQuote).visibility).toBe('hidden')
        expect(window.getComputedStyle(end).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(outerItem).visibility).toBe('visible')
        expect(window.getComputedStyle(nestedQuote).visibility).toBe('visible')
        expect(window.getComputedStyle(end).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(end).visibility).toBe('visible')

        result.view.dispose()
        result.slide.parentElement?.remove()
    })

    it('keeps a recovered nested quote under its surviving outer quote reveal', () => {
        const result = prepare(
            NESTED_QUOTE_RECOVERY,
            'quotes.md',
            `source: quotes.md\nslides:\n  "1":\n    fragments:\n      - show: quote\n      - show: quote.quote.paragraph\n      - show: quote.quote\n      - show: paragraph\n`
        )
        const outerQuote = result.slide.querySelector<HTMLElement>('[data-fragment-id="f0"]')!
        const innerQuote = result.slide.querySelector<HTMLElement>('[data-fragment-id="f2"]')!
        const end = result.slide.querySelector<HTMLElement>('[data-fragment-id="f5"]')!

        expect(result.resolution.plans[0].groups).toEqual([['f0'], ['f5']])
        expect(result.resolution.diagnostics.map(item => item.code)).toEqual(['FRAGMENT_ORDER_CONFLICT'])
        expect(window.getComputedStyle(outerQuote).visibility).toBe('hidden')
        expect(window.getComputedStyle(innerQuote).visibility).toBe('hidden')
        expect(window.getComputedStyle(end).visibility).toBe('hidden')

        result.runtime.next()
        expect(window.getComputedStyle(outerQuote).visibility).toBe('visible')
        expect(window.getComputedStyle(innerQuote).visibility).toBe('visible')
        expect(window.getComputedStyle(end).visibility).toBe('hidden')
        result.runtime.next()
        expect(window.getComputedStyle(end).visibility).toBe('visible')
        result.runtime.previous()
        expect(window.getComputedStyle(end).visibility).toBe('hidden')
        result.runtime.previous()
        expect(window.getComputedStyle(outerQuote).visibility).toBe('hidden')
        expect(window.getComputedStyle(innerQuote).visibility).toBe('hidden')

        result.view.dispose()
        result.slide.parentElement?.remove()
    })
})