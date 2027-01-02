/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudienceView } from './audience-view'
import { PresentationRuntime } from './runtime'
import type { FragmentPlan } from './fragment-resolution'

describe('AudienceView fragment playback', () => {
    let container: HTMLElement
    let slideContainer: HTMLElement
    let status: HTMLElement
    let runtime: PresentationRuntime

    beforeEach(() => {
        class MockResizeObserver {
            observe() {}
            disconnect() {}
        }
        ;(globalThis as any).ResizeObserver = MockResizeObserver
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

        container = document.createElement('main')
        container.innerHTML = `
            <div id="slides">
                <section class="glimt-slide" hidden>
                    <h1>Complete slide</h1>
                    <p data-fragment-id="f0">First paragraph</p>
                    <ul data-fragment-id="f1">
                        <li data-fragment-id="f2"><span data-fragment-id="f3">A</span></li>
                        <li data-fragment-id="f4"><span data-fragment-id="f5">B</span></li>
                    </ul>
                </section>
                <section class="glimt-slide" hidden><p>Second slide</p></section>
            </div>
            <div id="status"></div>
        `
        document.body.appendChild(container)
        slideContainer = container.querySelector<HTMLElement>('#slides')!
        status = container.querySelector<HTMLElement>('#status')!
        runtime = new PresentationRuntime(2, undefined, [2, 0])
    })

    afterEach(() => {
        vi.restoreAllMocks()
        document.body.innerHTML = ''
    })

    it('keeps full content and node references while applying reversible visibility groups', () => {
        const plans: FragmentPlan[] = [
            { reference: '1', groups: [['f0'], ['f1']] },
            { reference: '2', groups: [] }
        ]
        const view = new AudienceView(runtime, slideContainer, status, plans)
        const slide = slideContainer.querySelector<HTMLElement>('.glimt-slide')!
        const originalParagraph = slide.querySelector('[data-fragment-id="f0"]')
        const originalList = slide.querySelector('[data-fragment-id="f1"]')
        const originalItems = Array.from(slide.querySelectorAll('li'))
        const mutations: MutationRecord[] = []
        const observer = new MutationObserver(records => mutations.push(...records))
        observer.observe(slide, { childList: true, subtree: true })

        expect(slide.textContent).toContain('First paragraph')
        expect(slide.textContent).toContain('A')
        expect(slide.textContent).toContain('B')
        expect(originalParagraph?.classList.contains('glimt-fragment-hidden')).toBe(true)
        expect(originalList?.classList.contains('glimt-fragment-hidden')).toBe(true)

        runtime.next()
        expect(originalParagraph?.classList.contains('glimt-fragment-hidden')).toBe(false)
        expect(originalList?.classList.contains('glimt-fragment-hidden')).toBe(true)
        runtime.next()
        expect(originalList?.classList.contains('glimt-fragment-hidden')).toBe(false)
        runtime.previous()
        expect(originalList?.classList.contains('glimt-fragment-hidden')).toBe(true)
        runtime.previous()
        expect(originalParagraph?.classList.contains('glimt-fragment-hidden')).toBe(true)

        expect(slide.textContent).toContain('First paragraph')
        expect(slide.textContent).toContain('A')
        expect(slide.textContent).toContain('B')
        expect(slide.querySelector('[data-fragment-id="f0"]')).toBe(originalParagraph)
        expect(slide.querySelector('[data-fragment-id="f1"]')).toBe(originalList)
        expect(Array.from(slide.querySelectorAll('li'))).toEqual(originalItems)
        expect(mutations).toEqual([])

        observer.disconnect()
        view.dispose()
    })

    it('retains per-slide visibility progress through navigation and blackout', () => {
        const plans: FragmentPlan[] = [
            { reference: '1', groups: [['f0'], ['f1']] },
            { reference: '2', groups: [] }
        ]
        const view = new AudienceView(runtime, slideContainer, status, plans)
        const firstSlide = slideContainer.querySelector<HTMLElement>('.glimt-slide')!

        runtime.next()
        runtime.next()
        runtime.next()
        expect(runtime.activeIndex).toBe(1)
        runtime.goTo(0)
        expect(firstSlide.querySelector('[data-fragment-id="f0"]')?.classList.contains('glimt-fragment-hidden')).toBe(false)
        runtime.hideSlide(0)
        expect(slideContainer.style.background).toBe('black')
        runtime.next()
        expect(runtime.activeIndex).toBe(1)
        runtime.showSlide(0)
        runtime.goTo(0)
        expect(runtime.currentFragmentProgress).toBe(2)
        expect(firstSlide.querySelector('[data-fragment-id="f1"]')?.classList.contains('glimt-fragment-hidden')).toBe(false)

        view.dispose()
    })
})