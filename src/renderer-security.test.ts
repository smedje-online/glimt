/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { MarkdownItRenderer } from './renderer'

/**
 * Helper: render Markdown and inject into a DOM element for inspection.
 */
function renderToDom(markdown: string): HTMLDivElement {
    const renderer = new MarkdownItRenderer()
    const html = renderer.render(markdown)
    const div = document.createElement('div')
    div.innerHTML = html
    return div
}

/**
 * Helper: assert that no anchor in the DOM has a dangerous href scheme.
 */
function assertNoDangerousAnchors(div: HTMLDivElement) {
    const anchors = div.querySelectorAll('a')
    for (const anchor of anchors) {
        const href = anchor.getAttribute('href')
        expect(href).not.toMatch(/^(javascript|vbscript|file):/i)
        expect(href).not.toMatch(/^data:text\/html/i)
    }
}

/**
 * Helper: assert that no image in the DOM has a dangerous src scheme.
 */
function assertNoDangerousImages(div: HTMLDivElement) {
    const imgs = div.querySelectorAll('img')
    for (const img of imgs) {
        const src = img.getAttribute('src')
        expect(src).not.toMatch(/^(javascript|vbscript|file):/i)
        expect(src).not.toMatch(/^data:text\/html/i)
    }
}

describe('MarkdownItRenderer security', () => {
    let renderer: MarkdownItRenderer

    beforeEach(() => {
        renderer = new MarkdownItRenderer()
    })

    it('escapes raw HTML script tags', () => {
        const html = renderer.render('<script>alert(1)</script>')
        const div = document.createElement('div')
        div.innerHTML = html

        // No <script> element should exist in the DOM
        const scripts = div.querySelectorAll('script')
        expect(scripts.length).toBe(0)

        // The output should contain escaped text
        expect(html).toContain('&lt;script&gt;')
    })

    it('blocks event handler injection in raw HTML', () => {
        const html = renderer.render('<img onerror="alert(1)" src="x">')
        const div = document.createElement('div')
        div.innerHTML = html

        // No <img> element should exist — raw HTML is disabled
        const imgs = div.querySelectorAll('img')
        expect(imgs.length).toBe(0)

        // Even if an <img> were somehow created, it should not have an onerror attribute
        // (This verifies the DOM, not the escaped text string)
        for (const img of imgs) {
            expect(img.getAttribute('onerror')).toBeNull()
        }
    })

    it('rejects javascript: links in Markdown link syntax', () => {
        const div = renderToDom('[click](javascript:alert(1))')
        assertNoDangerousAnchors(div)
    })

    it('rejects vbscript: links in Markdown link syntax', () => {
        const div = renderToDom('[click](vbscript:msgbox(1))')
        assertNoDangerousAnchors(div)
    })

    it('rejects file: links in Markdown link syntax', () => {
        const div = renderToDom('[click](file:///etc/passwd)')
        assertNoDangerousAnchors(div)
    })

    it('rejects data:text/html links in Markdown link syntax', () => {
        const div = renderToDom('[click](data:text/html,<script>alert(1)</script>)')
        assertNoDangerousAnchors(div)
    })

    it('rejects case-varied javascript: links (JAVASCRIPT:, JavaScript:)', () => {
        // markdown-it normalizes URLs to lowercase, but verify the DOM is safe regardless
        const div1 = renderToDom('[click](JAVASCRIPT:alert(1))')
        assertNoDangerousAnchors(div1)

        const div2 = renderToDom('[click](JavaScript:alert(1))')
        assertNoDangerousAnchors(div2)
    })

    it('rejects case-varied data: links (DATA:, Data:)', () => {
        const div1 = renderToDom('[click](DATA:text/html,<script>alert(1)</script>)')
        assertNoDangerousAnchors(div1)

        const div2 = renderToDom('[click](Data:text/html,<script>alert(1)</script>)')
        assertNoDangerousAnchors(div2)
    })

    it('does not linkify bare javascript: URLs into dangerous anchors', () => {
        const div = renderToDom('javascript:alert(1)')
        assertNoDangerousAnchors(div)
    })

    it('does not linkify bare JAVASCRIPT: URLs into dangerous anchors', () => {
        const div = renderToDom('JAVASCRIPT:alert(1)')
        assertNoDangerousAnchors(div)
    })

    it('allows normal HTTPS links', () => {
        const html = renderer.render('[example](https://example.com)')
        const div = document.createElement('div')
        div.innerHTML = html

        const anchor = div.querySelector('a')
        expect(anchor).not.toBeNull()
        expect(anchor?.getAttribute('href')).toBe('https://example.com')
    })

    it('rejects images with javascript: URL', () => {
        const div = renderToDom('![img](javascript:alert(1))')
        assertNoDangerousImages(div)
    })

    it('rejects images with data:text/html URL', () => {
        const div = renderToDom('![img](data:text/html,<script>alert(1)</script>)')
        assertNoDangerousImages(div)
    })

    it('rejects images with case-varied javascript: URL (JAVASCRIPT:)', () => {
        const div = renderToDom('![img](JAVASCRIPT:alert(1))')
        assertNoDangerousImages(div)
    })
})
