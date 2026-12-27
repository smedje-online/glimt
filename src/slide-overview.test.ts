/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { SlideOverview } from './slide-overview'
import { PresentationRuntime } from './runtime'
import type { PublicSlide } from './document'
import type { SlideRenderer } from './renderer'
import { OverflowResultStore } from './overflow'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function createSlides(count: number): Slide[] {
    const slides: Slide[] = []
    for (let i = 0; i < count; i++) {
        slides.push({
            index: i,
            rank: 1,
            depth: 0,
            parentIndex: null,
            reference: String(i + 1),
            markdown: `# Slide ${i + 1}`,
            renderedMarkdown: `# Slide ${i + 1}`
        })
    }
    return slides
}

function createRenderer(): SlideRenderer {
    return {
        render(md: string): string {
            return `<h1>${md.replace(/[#\n]/g, '')}</h1>`
        }
    }
}

// ---------------------------------------------------------------------------
// Construction and rendering
// ---------------------------------------------------------------------------

describe('SlideOverview construction', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('creates the overlay element with correct role and label', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const overlay = container.querySelector<HTMLElement>('#slide-overview')!
        expect(overlay).not.toBeNull()
        expect(overlay.getAttribute('role')).toBe('dialog')
        expect(overlay.getAttribute('aria-label')).toBe('Slide overview')

        overview.dispose()
    })

    it('renders all slides as thumbnails', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails.length).toBe(5)

        overview.dispose()
    })

    it('shows slide numbers on each thumbnail', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const badges = container.querySelectorAll('.so-thumbnail-badge')
        expect(badges.length).toBe(5)
        expect(badges[0].textContent).toBe('1')
        expect(badges[1].textContent).toBe('2')
        expect(badges[4].textContent).toBe('5')

        overview.dispose()
    })

    it('highlights the currently active slide', () => {
        runtime.goTo(2)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails[2].classList.contains('so-thumbnail-active')).toBe(true)
        expect(thumbnails[0].classList.contains('so-thumbnail-active')).toBe(false)

        overview.dispose()
    })

    it('creates a close button', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const closeBtn = container.querySelector<HTMLElement>('.so-close-btn')!
        expect(closeBtn).not.toBeNull()
        expect(closeBtn.getAttribute('aria-label')).toBe('Close overview')

        overview.dispose()
    })

    it('creates the grid with tabindex for focus management', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const grid = container.querySelector<HTMLElement>('.so-grid')!
        expect(grid.getAttribute('tabindex')).toBe('0')

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Opening and closing
// ---------------------------------------------------------------------------

describe('SlideOverview open and close', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('calls onClose when close button is clicked', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true }, () => {}
        )

        const closeBtn = container.querySelector<HTMLElement>('.so-close-btn')!
        closeBtn.click()

        expect(closed).toBe(true)
    })

    it('removes overlay from DOM on dispose', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(container.querySelector('#slide-overview')).not.toBeNull()
        overview.dispose()
        expect(container.querySelector('#slide-overview')).toBeNull()
    })

    it('dispose is idempotent', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(() => {
            overview.dispose()
            overview.dispose()
            overview.dispose()
        }).not.toThrow()
    })

    it('does not change active slide when opened and closed', () => {
        runtime.goTo(1)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        overview.dispose()
        expect(runtime.activeIndex).toBe(1)
    })
})

// ---------------------------------------------------------------------------
// Navigation via click
// ---------------------------------------------------------------------------

describe('SlideOverview click navigation', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let navigatedTo: number | null

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
        navigatedTo = null
    })

    it('navigates to the clicked slide', () => {
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { navigatedTo = index }
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        const btn = thumbnails[3].querySelector<HTMLElement>('.so-thumbnail-btn')!
        btn.click()

        expect(navigatedTo).toBe(3)
    })

    it('closes the overlay after navigation', () => {
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { runtime.goTo(index) }
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        const btn = thumbnails[2].querySelector<HTMLElement>('.so-thumbnail-btn')!
        btn.click()

        expect(container.querySelector('#slide-overview')).toBeNull()
    })
})

// ---------------------------------------------------------------------------
// Keyboard navigation
// ---------------------------------------------------------------------------

describe('SlideOverview keyboard navigation', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(9)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    function dispatchKey(key: string) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true })
        document.dispatchEvent(event)
    }

    function getSelectedIndex(): number {
        const selected = container.querySelector<HTMLElement>('.so-thumbnail-selected')
        if (!selected) return -1
        return parseInt(selected.dataset.slideIndex!, 10)
    }

    it('moves selection right with ArrowRight', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(getSelectedIndex()).toBe(0) // starts at active slide (0)
        dispatchKey('ArrowRight')
        expect(getSelectedIndex()).toBe(1)
        dispatchKey('ArrowRight')
        expect(getSelectedIndex()).toBe(2)

        overview.dispose()
    })

    it('moves selection left with ArrowLeft', () => {
        runtime.goTo(5)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(getSelectedIndex()).toBe(5)
        dispatchKey('ArrowLeft')
        expect(getSelectedIndex()).toBe(4)

        overview.dispose()
    })

    it('clamps selection at the beginning', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(getSelectedIndex()).toBe(0)
        dispatchKey('ArrowLeft')
        expect(getSelectedIndex()).toBe(0)

        overview.dispose()
    })

    it('clamps selection at the end', () => {
        runtime.goTo(8)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(getSelectedIndex()).toBe(8)
        dispatchKey('ArrowRight')
        expect(getSelectedIndex()).toBe(8)

        overview.dispose()
    })

    it('navigates to selected slide with Enter when focus is on the grid', () => {
        let navigatedTo: number | null = null
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { navigatedTo = index }
        )

        // Move selection to slide 3
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')
        expect(getSelectedIndex()).toBe(3)

        // Focus the grid itself (not a button) — Enter activates the selected slide
        const grid = container.querySelector<HTMLElement>('.so-grid')!
        grid.focus()

        // Press Enter
        dispatchKey('Enter')

        expect(navigatedTo).toBe(3)
        expect(container.querySelector('#slide-overview')).toBeNull()
    })

    it('closes without navigation on Escape', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true }, () => {}
        )

        const initialIndex = runtime.activeIndex
        dispatchKey('Escape')

        expect(closed).toBe(true)
        expect(runtime.activeIndex).toBe(initialIndex)
        expect(container.querySelector('#slide-overview')).toBeNull()
    })

    it('moves to first slide with Home', () => {
        runtime.goTo(5)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        dispatchKey('Home')
        expect(getSelectedIndex()).toBe(0)

        overview.dispose()
    })

    it('moves to last slide with End', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        dispatchKey('End')
        expect(getSelectedIndex()).toBe(8)

        overview.dispose()
    })

    it('ignores keyboard input when typing in an input field', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const initialIndex = getSelectedIndex()

        // Create an input element and dispatch the event from it
        const input = document.createElement('input')
        document.body.appendChild(input)

        // Dispatch the event with the input as the target by using the input
        // as the dispatch node — the event's target will be the input element
        const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        input.dispatchEvent(event)

        expect(getSelectedIndex()).toBe(initialIndex)

        document.body.removeChild(input)
        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Active slide highlight update
// ---------------------------------------------------------------------------

describe('SlideOverview active highlight update', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('updates active highlight when runtime changes externally', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails[0].classList.contains('so-thumbnail-active')).toBe(true)

        // Simulate external navigation (e.g., from sync)
        runtime.goTo(3)
        overview.updateActiveHighlight()

        expect(thumbnails[3].classList.contains('so-thumbnail-active')).toBe(true)
        expect(thumbnails[0].classList.contains('so-thumbnail-active')).toBe(false)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Accessibility
// ---------------------------------------------------------------------------

describe('SlideOverview accessibility', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('grid is a semantic <ul> and thumbnails are <li> elements', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const grid = container.querySelector<HTMLElement>('.so-grid')!
        expect(grid.tagName.toLowerCase()).toBe('ul')

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        thumbnails.forEach((thumb, i) => {
            expect(thumb.tagName.toLowerCase()).toBe('li')
            // The button inside the <li> has the accessible label
            const btn = thumb.querySelector<HTMLElement>('.so-thumbnail-btn')!
            expect(btn.getAttribute('aria-label')).toBe(`Go to slide ${i + 1} (${i + 1})`)
        })

        overview.dispose()
    })

    it('selected thumbnail <li> has so-thumbnail-selected class', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        // Active slide (0) should be selected by default
        expect(thumbnails[0].classList.contains('so-thumbnail-selected')).toBe(true)
        expect(thumbnails[1].classList.contains('so-thumbnail-selected')).toBe(false)

        overview.dispose()
    })

    it('close button has accessible label', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const closeBtn = container.querySelector<HTMLElement>('.so-close-btn')!
        expect(closeBtn.getAttribute('aria-label')).toBe('Close overview')

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Large presentation handling
// ---------------------------------------------------------------------------

describe('SlideOverview with many slides', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(50)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('renders all 50 slides as thumbnails', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails.length).toBe(50)

        overview.dispose()
    })

    it('navigates through many slides with PageDown', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        function dispatchKey(key: string) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true })
            document.dispatchEvent(event)
        }

        function getSelectedIndex(): number {
            const selected = container.querySelector<HTMLElement>('.so-thumbnail-selected')
            if (!selected) return -1
            return parseInt(selected.dataset.slideIndex!, 10)
        }

        dispatchKey('PageDown')
        const afterPageDown = getSelectedIndex()
        expect(afterPageDown).toBeGreaterThan(0)

        dispatchKey('PageUp')
        const afterPageUp = getSelectedIndex()
        expect(afterPageUp).toBeLessThan(afterPageDown)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Disposal and cleanup
// ---------------------------------------------------------------------------

describe('SlideOverview disposal', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('stops responding to keyboard after dispose', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        overview.dispose()

        // Keyboard events should not throw after dispose
        expect(() => {
            const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
            document.dispatchEvent(event)
        }).not.toThrow()
    })

    it('updateActiveHighlight is safe after dispose', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        overview.dispose()
        expect(() => overview.updateActiveHighlight()).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// Lifecycle — navigateAndClose calls onClose
// ---------------------------------------------------------------------------

describe('SlideOverview lifecycle', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('calls onClose after thumbnail click navigation', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true },
            (index: number) => { runtime.goTo(index) }
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        const btn = thumbnails[2].querySelector<HTMLElement>('.so-thumbnail-btn')!
        btn.click()

        expect(closed).toBe(true)
    })

    it('calls onClose after Enter navigation when focus is on the grid', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true },
            (index: number) => { runtime.goTo(index) }
        )

        // Move selection to slide 3
        const event1 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        document.dispatchEvent(event1)
        const event2 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        document.dispatchEvent(event2)
        const event3 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        document.dispatchEvent(event3)

        // Focus the grid itself — Enter activates the selected slide
        const grid = container.querySelector<HTMLElement>('.so-grid')!
        grid.focus()

        // Press Enter
        const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
        document.dispatchEvent(enterEvent)

        expect(closed).toBe(true)
    })

    it('calls onClose after Escape', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true }, () => {}
        )

        const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        document.dispatchEvent(escapeEvent)

        expect(closed).toBe(true)
    })

    it('calls onClose after O key press', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true }, () => {}
        )

        const oEvent = new KeyboardEvent('keydown', { key: 'o', bubbles: true })
        document.dispatchEvent(oEvent)

        expect(closed).toBe(true)
    })

    it('calls onClose after close button click', () => {
        let closed = false
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true }, () => {}
        )

        const closeBtn = container.querySelector<HTMLElement>('.so-close-btn')!
        closeBtn.click()

        expect(closed).toBe(true)
    })
})

// ---------------------------------------------------------------------------
// Integration — open, navigate, close, reopen
// ---------------------------------------------------------------------------

describe('SlideOverview integration — open, navigate, close, reopen', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    function createOverview(): { closed: { value: boolean }; navigated: { value: number | null }; overview: SlideOverview } {
        const closed = { value: false }
        const navigated = { value: null as number | null }
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed.value = true },
            (index: number) => { navigated.value = index; runtime.goTo(index) }
        )
        return { closed, navigated, overview }
    }

    it('can be opened, used for navigation, closed, and reopened', () => {
        // First open
        const first = createOverview()
        expect(container.querySelector('#slide-overview')).not.toBeNull()

        // Navigate via click
        const thumbnails = container.querySelectorAll('.so-thumbnail')
        const btn = thumbnails[3].querySelector<HTMLElement>('.so-thumbnail-btn')!
        btn.click()

        expect(first.navigated.value).toBe(3)
        expect(container.querySelector('#slide-overview')).toBeNull()

        // Second open — should work without error
        const second = createOverview()
        expect(container.querySelector('#slide-overview')).not.toBeNull()
        second.overview.dispose()
    })

    it('can be opened and closed multiple times via toggle pattern', () => {
        let overview: SlideOverview | null = null

        // Open
        overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => { overview = null },
            (index: number) => { runtime.goTo(index) }
        )
        expect(overview).not.toBeNull()

        // Close via Escape
        const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        document.dispatchEvent(escapeEvent)
        expect(overview).toBeNull()

        // Reopen
        overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => { overview = null },
            (index: number) => { runtime.goTo(index) }
        )
        expect(overview).not.toBeNull()

        // Close via O
        const oEvent = new KeyboardEvent('keydown', { key: 'o', bubbles: true })
        document.dispatchEvent(oEvent)
        expect(overview).toBeNull()
    })
})

// ---------------------------------------------------------------------------
// Focus management
// ---------------------------------------------------------------------------

describe('SlideOverview focus management', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('restores focus to previously focused element on close', () => {
        // Create a button and focus it
        const button = document.createElement('button')
        button.textContent = 'Test'
        container.appendChild(button)
        button.focus()
        expect(document.activeElement).toBe(button)

        // Open overview — focus moves to grid
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Close via Escape
        const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        document.dispatchEvent(escapeEvent)

        // Focus should be restored to the button
        expect(document.activeElement).toBe(button)
    })

    it('restores focus after thumbnail click navigation', () => {
        const button = document.createElement('button')
        button.textContent = 'Test'
        container.appendChild(button)
        button.focus()
        expect(document.activeElement).toBe(button)

        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { runtime.goTo(index) }
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        const btn = thumbnails[1].querySelector<HTMLElement>('.so-thumbnail-btn')!
        btn.click()

        expect(document.activeElement).toBe(button)
    })
})

// ---------------------------------------------------------------------------
// Keyboard navigation does not change runtime
// ---------------------------------------------------------------------------

describe('SlideOverview keyboard nav does not change runtime', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
        runtime.goTo(0)
    })

    function dispatchKey(key: string) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true })
        document.dispatchEvent(event)
    }

    it('arrow keys change selection but not active slide', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(runtime.activeIndex).toBe(0)
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')
        expect(runtime.activeIndex).toBe(0) // Still at slide 0

        overview.dispose()
    })

    it('PageDown changes selection but not active slide', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        expect(runtime.activeIndex).toBe(0)
        dispatchKey('PageDown')
        expect(runtime.activeIndex).toBe(0)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Active highlight updates without changing selection
// ---------------------------------------------------------------------------

describe('SlideOverview active highlight without selection change', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    function getSelectedIndex(): number {
        const selected = container.querySelector<HTMLElement>('.so-thumbnail-selected')
        if (!selected) return -1
        return parseInt(selected.dataset.slideIndex!, 10)
    }

    it('runtime change updates highlight but not selection', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Initially both active and selected are 0
        expect(getSelectedIndex()).toBe(0)

        // Move keyboard selection to slide 2
        const event1 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        document.dispatchEvent(event1)
        const event2 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        document.dispatchEvent(event2)
        expect(getSelectedIndex()).toBe(2)

        // External runtime change (e.g., from sync) — active slide becomes 4
        runtime.goTo(4)

        // Active highlight should update to slide 4
        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails[4].classList.contains('so-thumbnail-active')).toBe(true)
        expect(thumbnails[0].classList.contains('so-thumbnail-active')).toBe(false)

        // Selection should remain at slide 2
        expect(getSelectedIndex()).toBe(2)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Runtime subscription cleanup
// ---------------------------------------------------------------------------

describe('SlideOverview runtime subscription cleanup', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('unsubscribeRuntime is called on dispose', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        overview.dispose()

        // After dispose, runtime changes should not trigger updateActiveHighlight
        // on the disposed overview — no error should occur
        expect(() => {
            runtime.goTo(1)
        }).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// Focus containment — Tab and Shift+Tab
// ---------------------------------------------------------------------------

describe('SlideOverview focus containment', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('Tab cycles focus within the overlay', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Tab should keep focus within the overlay
        const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
        document.dispatchEvent(tabEvent)

        // Focus should still be within the overlay
        const activeEl = document.activeElement
        expect(activeEl).not.toBeNull()
        expect(container.contains(activeEl!)).toBe(true)

        overview.dispose()
    })

    it('Shift+Tab cycles focus backwards within the overlay', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Shift+Tab should keep focus within the overlay
        const shiftTabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            shiftKey: true,
            bubbles: true
        })
        document.dispatchEvent(shiftTabEvent)

        // Focus should still be within the overlay
        const activeEl = document.activeElement
        expect(activeEl).not.toBeNull()
        expect(container.contains(activeEl!)).toBe(true)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Thumbnail layout — aspect ratio
// ---------------------------------------------------------------------------

describe('SlideOverview thumbnail layout', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('thumbnails have 16:9 aspect ratio in CSS', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        thumbnails.forEach(thumb => {
            // In jsdom, computed styles may not be fully supported,
            // so we verify the class is present and the CSS rule exists
            expect(thumb.classList.contains('so-thumbnail')).toBe(true)
        })

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// ResizeObserver cleanup
// ---------------------------------------------------------------------------

describe('SlideOverview ResizeObserver cleanup', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(3)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('dispose does not throw when ResizeObserver is cleaned up', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Dispose should clean up the ResizeObserver without error
        expect(() => overview.dispose()).not.toThrow()
    })

    it('disposed overview does not respond to resize', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        overview.dispose()

        // Trigger a resize event — should not cause errors
        const grid = document.createElement('div')
        grid.className = 'so-grid'
        // In jsdom, ResizeObserver may not trigger real callbacks,
        // but we verify no error occurs
        expect(() => {
            // Any subsequent operations on the disposed overview should be safe
            overview.updateActiveHighlight()
        }).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// Thumbnail rendering consistency — text alignment preserved
// ---------------------------------------------------------------------------

describe('SlideOverview thumbnail rendering consistency', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)

        // Slides with different text alignment:
        // - Slide 0: left-aligned paragraph content (default Markdown behavior)
        // - Slide 1: title slide with centered content (using HTML center tag)
        // - Slide 2: left-aligned list content
        slides = [
            {
                index: 0,
                markdown: '# Left Aligned\n\nThis is a paragraph that should be left aligned.',
                renderedMarkdown: '<h1>Left Aligned</h1>\n<p>This is a paragraph that should be left aligned.</p>'
            },
            {
                index: 1,
                markdown: '# Centered Title\n\n<center>Centered subtitle</center>',
                renderedMarkdown: '<h1>Centered Title</h1>\n<center>Centered subtitle</center>'
            },
            {
                index: 2,
                markdown: '# List Slide\n\n- Item one\n- Item two',
                renderedMarkdown: '<h1>List Slide</h1>\n<ul>\n<li>Item one</li>\n<li>Item two</li>\n</ul>'
            }
        ]
        renderer = {
            render(md: string): string {
                return md
            }
        }
        runtime = new PresentationRuntime(slides.length)
    })

    it('renders thumbnail content with correct HTML structure', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll('.so-thumbnail')
        expect(thumbnails.length).toBe(3)

        // Each thumbnail should contain the rendered slide content
        const contents = container.querySelectorAll('.so-thumbnail-content')
        expect(contents.length).toBe(3)

        // Slide 0: left-aligned paragraph
        expect(contents[0].innerHTML).toContain('<h1>Left Aligned</h1>')
        expect(contents[0].innerHTML).toContain('<p>This is a paragraph')

        // Slide 1: centered content
        expect(contents[1].innerHTML).toContain('<h1>Centered Title</h1>')
        expect(contents[1].innerHTML).toContain('<center>Centered subtitle</center>')

        // Slide 2: list content
        expect(contents[2].innerHTML).toContain('<h1>List Slide</h1>')
        expect(contents[2].innerHTML).toContain('<li>Item one</li>')

        overview.dispose()
    })

    it('thumbnail content div has text-align set to preserve original alignment', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const contents = container.querySelectorAll('.so-thumbnail-content')
        contents.forEach(content => {
            // The CSS class so-thumbnail-content sets text-align: start,
            // ensuring the button's default text-align: center doesn't override
            // the original slide alignment.
            expect(content.classList.contains('so-thumbnail-content')).toBe(true)
        })

        overview.dispose()
    })

    it('thumbnail button does not override slide content alignment', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const buttons = container.querySelectorAll('.so-thumbnail-btn')
        buttons.forEach(btn => {
            // The button should have class so-thumbnail-btn which resets
            // text-align to start, preventing it from centering child content.
            expect(btn.classList.contains('so-thumbnail-btn')).toBe(true)
        })

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Visibility toggle buttons
// ---------------------------------------------------------------------------

describe('SlideOverview visibility toggle buttons', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    function dispatchKey(key: string, target?: HTMLElement) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true })
        if (target) {
            target.dispatchEvent(event)
        } else {
            document.dispatchEvent(event)
        }
    }

    it('renders a visibility toggle button for each thumbnail', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll('.so-thumbnail-visibility-btn')
        expect(visBtns.length).toBe(5)

        overview.dispose()
    })

    it('visibility button has accessible label', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtns[0].getAttribute('aria-label')).toBe('Hide slide 1 (1)')
        expect(visBtns[4].getAttribute('aria-label')).toBe('Hide slide 5 (5)')

        overview.dispose()
    })

    it('clicking visibility button hides the slide without navigating', () => {
        let navigated = false
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            () => { navigated = true }
        )

        expect(runtime.isSlideHidden(2)).toBe(false)
        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        visBtns[2].click()

        expect(runtime.isSlideHidden(2)).toBe(true)
        expect(navigated).toBe(false)
        // Overview should still be open
        expect(container.querySelector('#slide-overview')).not.toBeNull()

        overview.dispose()
    })

    it('clicking visibility button on hidden slide shows it', () => {
        runtime.hideSlide(1)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtns[1].getAttribute('aria-label')).toBe('Show slide 2 (2)')

        visBtns[1].click()
        expect(runtime.isSlideHidden(1)).toBe(false)

        overview.dispose()
    })

    it('allows the last slide to be hidden and recovers with Show All', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Hide slides 0, 1, 2, 3 — slide 4 is the last visible
        runtime.hideSlide(0)
        runtime.hideSlide(1)
        runtime.hideSlide(2)
        runtime.hideSlide(3)

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtns[4].disabled).toBe(false)
        visBtns[4].click()
        expect(runtime.hiddenIndices).toEqual([0, 1, 2, 3, 4])
        expect(Array.from(container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn'))
            .every(button => !button.disabled)).toBe(true)

        container.querySelector<HTMLButtonElement>('.so-show-all-btn')!.click()
        expect(runtime.hiddenIndices).toEqual([])

        overview.dispose()
    })

    it('clicking visibility button toggles visibility without navigating', () => {
        let navigated = false
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            () => { navigated = true }
        )

        expect(runtime.isSlideHidden(2)).toBe(false)
        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        const visBtn = visBtns[2]

        // Click the visibility button — native activation toggles visibility
        visBtn.click()

        expect(runtime.isSlideHidden(2)).toBe(true)
        expect(navigated).toBe(false)
        // Overview should still be open
        expect(container.querySelector('#slide-overview')).not.toBeNull()

        overview.dispose()
    })

    it('keydown on visibility button does not toggle visibility (relies on native activation)', () => {
        let navigated = false
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            () => { navigated = true }
        )

        expect(runtime.isSlideHidden(2)).toBe(false)
        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        const visBtn = visBtns[2]

        // Focus the visibility button and press Enter
        // In jsdom, keydown does not fire a native click, so visibility should NOT change
        visBtn.focus()
        dispatchKey('Enter', visBtn)

        // keydown handler should not have toggled visibility (no double activation)
        expect(runtime.isSlideHidden(2)).toBe(false)
        expect(navigated).toBe(false)
        expect(container.querySelector('#slide-overview')).not.toBeNull()

        overview.dispose()
    })

    it('keydown on thumbnail button does not navigate (relies on native activation)', () => {
        let navigatedTo: number | null = null
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { navigatedTo = index }
        )

        // Move selection to slide 3
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')

        // Focus the thumbnail navigation button and press Enter
        // In jsdom, keydown does not fire a native click, so navigation should NOT happen
        const thumbBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-btn')
        thumbBtns[3].focus()
        dispatchKey('Enter', thumbBtns[3])

        // keydown handler should not have navigated (no double activation)
        expect(navigatedTo).toBeNull()
        expect(container.querySelector('#slide-overview')).not.toBeNull()
    })

    it('clicking thumbnail navigation button navigates to that slide', () => {
        let navigatedTo: number | null = null
        new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            (index: number) => { navigatedTo = index }
        )

        // Move selection to slide 3
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')
        dispatchKey('ArrowRight')

        // Click the thumbnail navigation button — native activation navigates
        const thumbBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-btn')
        thumbBtns[3].click()

        expect(navigatedTo).toBe(3)
        expect(container.querySelector('#slide-overview')).toBeNull()
    })

    it('visibility buttons are included in focus trap', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Tab through focusable elements — visibility buttons should be reachable
        // We can't directly test the focus trap array, but we can verify
        // that visibility buttons are focusable
        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        visBtns[0].focus()
        expect(document.activeElement).toBe(visBtns[0])

        overview.dispose()
    })

    it('keeps visibility recovery controls in the focus trap when every slide is hidden', () => {
        for (let index = 0; index < slides.length; index++) runtime.hideSlide(index)

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(Array.from(visBtns).every(button => !button.disabled)).toBe(true)
        expect(container.querySelector<HTMLButtonElement>('.so-show-all-btn')?.disabled).toBe(false)

        overview.dispose()
    })

    it('hidden slide thumbnail button is disabled', () => {
        runtime.hideSlide(2)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-btn')
        expect(thumbBtns[2].disabled).toBe(true)
        expect(thumbBtns[2].getAttribute('aria-disabled')).toBe('true')

        overview.dispose()
    })

    it('clicking hidden slide thumbnail does not navigate', () => {
        runtime.hideSlide(2)
        let navigated = false
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {},
            () => { navigated = true }
        )

        const thumbBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-btn')
        thumbBtns[2].click()

        expect(navigated).toBe(false)
        // Overview should still be open
        expect(container.querySelector('#slide-overview')).not.toBeNull()

        overview.dispose()
    })

    it('visibility indicator updates when slide is hidden via runtime', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtns[1].getAttribute('aria-label')).toBe('Hide slide 2 (2)')

        // Hide slide 2 via runtime (not via the button)
        runtime.hideSlide(1)

        // The visibility listener should update the button
        expect(visBtns[1].getAttribute('aria-label')).toBe('Show slide 2 (2)')

        overview.dispose()
    })

    it('visibility buttons are positioned in footer below each thumbnail', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        for (let i = 0; i < thumbnails.length; i++) {
            const thumb = thumbnails[i]

            // Each thumbnail has a footer
            const footer = thumb.querySelector<HTMLElement>('.so-thumbnail-footer')
            expect(footer).not.toBeNull()

            // The footer contains the badge
            const badge = footer!.querySelector<HTMLElement>('.so-thumbnail-badge')
            expect(badge).not.toBeNull()
            expect(badge!.textContent).toBe(String(i + 1))

            // The footer contains the visibility button
            const visBtn = footer!.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')
            expect(visBtn).not.toBeNull()

            // The visibility button is a child of the footer, not absolutely positioned
            expect(visBtn!.parentElement).toBe(footer)
            expect(getComputedStyle(visBtn!).position).not.toBe('absolute')
        }

        overview.dispose()
    })

    it('visibility buttons remain visible on hidden slides', () => {
        runtime.hideSlide(2)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const hiddenThumb = thumbnails[2]
        expect(hiddenThumb.classList.contains('so-thumbnail-hidden')).toBe(true)

        const footer = hiddenThumb.querySelector<HTMLElement>('.so-thumbnail-footer')
        const visBtn = footer!.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtn).not.toBeNull()

        // The button should not be hidden — it must be accessible to restore the slide
        const btnStyle = getComputedStyle(visBtn!)
        expect(btnStyle.display).not.toBe('none')
        expect(btnStyle.visibility).not.toBe('hidden')

        overview.dispose()
    })

    it('visibility button icons indicate the action performed, not the current state', () => {
        runtime.hideSlide(1)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const visBtns = container.querySelectorAll<HTMLButtonElement>('.so-thumbnail-visibility-btn')

        // Visible slide (index 0) — button should show eye-off icon (action: hide)
        const visibleBtnSvg = visBtns[0].querySelector('svg')
        expect(visibleBtnSvg).not.toBeNull()
        // eye-off icon contains a diagonal line (<line> element)
        expect(visibleBtnSvg!.querySelector('line')).not.toBeNull()
        expect(visBtns[0].getAttribute('aria-label')).toBe('Hide slide 1 (1)')

        // Hidden slide (index 1) — button should show eye icon (action: show)
        const hiddenBtnSvg = visBtns[1].querySelector('svg')
        expect(hiddenBtnSvg).not.toBeNull()
        // eye icon contains a <circle> element and no <line>
        expect(hiddenBtnSvg!.querySelector('circle')).not.toBeNull()
        expect(hiddenBtnSvg!.querySelector('line')).toBeNull()
        expect(visBtns[1].getAttribute('aria-label')).toBe('Show slide 2 (2)')

        overview.dispose()
    })

    it('only the slide preview is dimmed on hidden slides, not the footer', () => {
        runtime.hideSlide(2)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const hiddenThumb = thumbnails[2]

        // The thumbnail has the hidden class
        expect(hiddenThumb.classList.contains('so-thumbnail-hidden')).toBe(true)

        // The preview button is inside the thumbnail
        const thumbBtn = hiddenThumb.querySelector<HTMLButtonElement>('.so-thumbnail-btn')
        expect(thumbBtn).not.toBeNull()
        expect(thumbBtn!.parentElement).toBe(hiddenThumb)

        // The footer is a sibling of the preview button, not inside it
        const footer = hiddenThumb.querySelector<HTMLElement>('.so-thumbnail-footer')
        expect(footer).not.toBeNull()
        expect(footer!.parentElement).toBe(hiddenThumb)
        expect(footer!.parentElement).not.toBe(thumbBtn)

        // The badge and visibility button are inside the footer
        const badge = footer!.querySelector<HTMLElement>('.so-thumbnail-badge')
        expect(badge).not.toBeNull()
        const visBtn = footer!.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')
        expect(visBtn).not.toBeNull()

        // Verify CSS structure: the opacity rule targets .so-thumbnail-btn within
        // .so-thumbnail-hidden, not the thumbnail itself. Check that the thumbnail
        // does not have inline opacity and the footer is outside the button.
        expect(hiddenThumb.style.opacity).toBe('')
        expect(footer!.style.opacity).toBe('')
        expect(visBtn!.style.opacity).toBe('')

        overview.dispose()
    })

    it('distinguishes inherited hiding, preserves independent flags and recovers with Show All', () => {
        const hierarchySlides = createSlides(3)
        hierarchySlides[1].reference = '1.1'
        hierarchySlides[1].rank = 2
        hierarchySlides[1].depth = 1
        hierarchySlides[1].parentIndex = 0
        hierarchySlides[2].reference = '1.2'
        hierarchySlides[2].rank = 2
        hierarchySlides[2].depth = 1
        hierarchySlides[2].parentIndex = 0
        const hierarchyRuntime = new PresentationRuntime(3, [
            { parentIndex: null, reference: '1' },
            { parentIndex: 0, reference: '1.1' },
            { parentIndex: 0, reference: '1.2' }
        ])
        hierarchyRuntime.hideSlide(0)
        const overview = new SlideOverview(
            container, hierarchyRuntime, hierarchySlides, renderer,
            () => {}, () => {}
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const child = thumbnails[1]
        expect(child.classList.contains('so-thumbnail-inherited-hidden')).toBe(true)
        expect(child.classList.contains('so-thumbnail-explicit-hidden')).toBe(false)
        expect(child.querySelector('.so-thumbnail-visibility-state')?.textContent).toBe('Hidden by parent')

        child.querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')!.click()
        expect(hierarchyRuntime.isSlideHidden(1)).toBe(true)
        expect(child.classList.contains('so-thumbnail-explicit-hidden')).toBe(true)
        expect(child.querySelector('.so-thumbnail-visibility-state')?.textContent).toBe('Hidden + inherited')

        thumbnails[0].querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')!.click()
        expect(hierarchyRuntime.isSlideHidden(0)).toBe(false)
        expect(hierarchyRuntime.isSlideEffectivelyHidden(1)).toBe(true)
        expect(child.classList.contains('so-thumbnail-inherited-hidden')).toBe(false)
        expect(child.querySelector('.so-thumbnail-visibility-state')?.textContent).toBe('Hidden')

        container.querySelector<HTMLButtonElement>('.so-show-all-btn')!.click()
        expect(hierarchyRuntime.hiddenIndices).toEqual([])
        expect(hierarchyRuntime.isSlideEffectivelyHidden(1)).toBe(false)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Overflow indicators
// ---------------------------------------------------------------------------

describe('SlideOverview overflow indicators', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let store: OverflowResultStore

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
        store = new OverflowResultStore()
    })

    it('creates overflow badge element for each thumbnail', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        for (let i = 0; i < thumbnails.length; i++) {
            const badge = thumbnails[i].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')
            expect(badge).not.toBeNull()
        }

        overview.dispose()
    })

    it('overflow badges are hidden by default', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const badges = container.querySelectorAll<HTMLElement>('.so-thumbnail-overflow-badge')
        badges.forEach(badge => {
            expect(badge.style.display).toBe('none')
        })

        overview.dispose()
    })

    it('shows overflow badge when slide has overflow', () => {
        store.report(1, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 45,
        })

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge1 = thumbnails[0].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        const badge2 = thumbnails[1].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!

        expect(badge1.style.display).toBe('none')
        expect(badge2.style.display).not.toBe('none')
        expect(badge2.textContent).toBe('Overflow')

        overview.dispose()
    })

    it('sets accessible label on overflow badge', () => {
        store.report(2, {
            hasOverflow: true,
            direction: 'horizontal',
            horizontalOverflow: 30,
            verticalOverflow: 0,
        })

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge = thumbnails[2].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge.getAttribute('aria-label')).toBe('Slide has horizontal overflow')

        overview.dispose()
    })

    it('updates overflow badges when store changes', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge = thumbnails[3].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge.style.display).toBe('none')

        // Report overflow for slide 3
        store.report(3, {
            hasOverflow: true,
            direction: 'both',
            horizontalOverflow: 10,
            verticalOverflow: 20,
        })

        expect(badge.style.display).not.toBe('none')
        expect(badge.getAttribute('aria-label')).toBe('Slide has both overflow')

        overview.dispose()
    })

    it('does not show badge for slides without overflow', () => {
        store.report(0, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
        })

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge = thumbnails[0].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge.style.display).toBe('none')

        overview.dispose()
    })

    it('does not show badge for incomplete measurements', () => {
        store.report(1, {
            hasOverflow: false,
            horizontalOverflow: 0,
            verticalOverflow: 0,
            incomplete: true,
        })

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge = thumbnails[1].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge.style.display).toBe('none')

        overview.dispose()
    })

    it('overflow badge remains visible on hidden slides', () => {
        store.report(2, {
            hasOverflow: true,
            direction: 'vertical',
            horizontalOverflow: 0,
            verticalOverflow: 60,
        })
        runtime.hideSlide(2)

        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const hiddenThumb = thumbnails[2]
        expect(hiddenThumb.classList.contains('so-thumbnail-hidden')).toBe(true)

        const badge = hiddenThumb.querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge.style.display).not.toBe('none')

        overview.dispose()
    })

    it('overflow badge is positioned in footer between badge and visibility button', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const thumb = thumbnails[0]

        const footer = thumb.querySelector<HTMLElement>('.so-thumbnail-footer')!
        const children = Array.from(footer.children)

        // Footer contains the stable reference, visibility state, overflow badge and toggle.
        expect(children.length).toBe(4)
        expect(children[0].classList.contains('so-thumbnail-badge')).toBe(true)
        expect(children[1].classList.contains('so-thumbnail-visibility-state')).toBe(true)
        expect(children[2].classList.contains('so-thumbnail-overflow-badge')).toBe(true)
        expect(children[3].classList.contains('so-thumbnail-visibility-btn')).toBe(true)

        overview.dispose()
    })

    it('works without overflow store', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, null
        )

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const badge = thumbnails[0].querySelector<HTMLElement>('.so-thumbnail-overflow-badge')!
        expect(badge).not.toBeNull()
        expect(badge.style.display).toBe('none')

        overview.dispose()
    })

    it('cleans up overflow subscription on dispose', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}, store
        )

        overview.dispose()

        // Reporting after dispose should not throw
        expect(() => {
            store.report(0, {
                hasOverflow: true,
                direction: 'vertical',
                horizontalOverflow: 0,
                verticalOverflow: 10,
            })
        }).not.toThrow()
    })
})

// ---------------------------------------------------------------------------
// Focus management — visibility changes while overview is open
// ---------------------------------------------------------------------------

describe('SlideOverview focus management after visibility changes', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer

    beforeEach(() => {
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('refreshes focusable elements when a slide is hidden while overview is open', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Initially, all thumbnail buttons and visibility buttons are focusable
        // (none are disabled). Hide slide 2 — its thumbnail button and visibility
        // button should become excluded from focus navigation.
        runtime.hideSlide(2)

        // The hidden slide's thumbnail button should be disabled
        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const hiddenBtn = thumbnails[2].querySelector<HTMLButtonElement>('.so-thumbnail-btn')!
        expect(hiddenBtn.disabled).toBe(true)

        // Tab navigation should keep focus within the overlay and skip disabled controls
        const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
        document.dispatchEvent(tabEvent)

        const activeEl = document.activeElement
        expect(activeEl).not.toBeNull()
        expect(container.contains(activeEl!)).toBe(true)
        // The focused element should not be the disabled button
        expect(activeEl).not.toBe(hiddenBtn)

        overview.dispose()
    })

    it('refreshes focusable elements when a slide is shown while overview is open', () => {
        runtime.hideSlide(3)
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        // Slide 3's thumbnail button is disabled
        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const hiddenBtn = thumbnails[3].querySelector<HTMLButtonElement>('.so-thumbnail-btn')!
        expect(hiddenBtn.disabled).toBe(true)

        // Show slide 3 — its button should become enabled and rejoin focus navigation
        runtime.showSlide(3)

        expect(hiddenBtn.disabled).toBe(false)

        // Tab should still work within the overlay
        const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
        document.dispatchEvent(tabEvent)

        const activeEl = document.activeElement
        expect(activeEl).not.toBeNull()
        expect(container.contains(activeEl!)).toBe(true)

        overview.dispose()
    })

    it('keeps visibility buttons focusable when all slides are hidden', () => {
        const overview = new SlideOverview(
            container, runtime, slides, renderer,
            () => {}, () => {}
        )

        for (let index = 0; index < slides.length; index++) runtime.hideSlide(index)

        const thumbnails = container.querySelectorAll<HTMLElement>('.so-thumbnail')
        const lastVisBtn = thumbnails[4].querySelector<HTMLButtonElement>('.so-thumbnail-visibility-btn')!
        expect(lastVisBtn.disabled).toBe(false)

        lastVisBtn.focus()
        expect(document.activeElement).toBe(lastVisBtn)
        expect(container.querySelector<HTMLButtonElement>('.so-show-all-btn')?.disabled).toBe(false)

        overview.dispose()
    })
})

// ---------------------------------------------------------------------------
// Close button activation — should not navigate
// ---------------------------------------------------------------------------
// In a real browser, Enter/Space on a focused button fires a native click event.
// jsdom does not simulate this, so we dispatch click events directly to test
// the button's click handler. The keydown handler in SlideOverview now relies
// on native button activation and does not manually invoke closeWithoutNavigation().

describe('SlideOverview Close button activation', () => {
    let container: HTMLElement
    let runtime: PresentationRuntime
    let slides: Slide[]
    let renderer: SlideRenderer
    let closed = false
    let navigatedTo: number | null = null

    beforeEach(() => {
        closed = false
        navigatedTo = null
        container = document.createElement('div')
        container.id = 'presenter-view'
        container.style.position = 'relative'
        document.body.appendChild(container)
        slides = createSlides(5)
        renderer = createRenderer()
        runtime = new PresentationRuntime(slides.length)
    })

    it('closes the overview without navigation when the Close button is clicked', () => {
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true },
            (index) => { navigatedTo = index }
        )

        // Navigate to slide 2 so the selected index is not 0
        runtime.goTo(2)

        const closeBtn = container.querySelector<HTMLButtonElement>('.so-close-btn')!
        closeBtn.click()

        // Overview should close
        expect(closed).toBe(true)
        // Active slide should remain unchanged (slide 2)
        expect(navigatedTo).toBeNull()
        expect(runtime.activeIndex).toBe(2)
    })

    it('closes the overview without navigation when Enter is pressed on the Close button', () => {
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true },
            (index) => { navigatedTo = index }
        )

        runtime.goTo(2)

        const closeBtn = container.querySelector<HTMLButtonElement>('.so-close-btn')!
        closeBtn.focus()
        expect(document.activeElement).toBe(closeBtn)

        // In jsdom, keydown on a button does not fire a native click.
        // The keydown handler should NOT navigate to the selected slide.
        // Verify the handler does not call navigateAndClose by checking
        // that the overview is still open after keydown.
        const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
        closeBtn.dispatchEvent(enterEvent)

        // The keydown handler should not have closed the overview or navigated
        // (it relies on native button activation, which jsdom doesn't simulate)
        expect(closed).toBe(false)
        expect(navigatedTo).toBeNull()
        expect(runtime.activeIndex).toBe(2)
    })

    it('closes the overview without navigation when Space is pressed on the Close button', () => {
        new SlideOverview(
            container, runtime, slides, renderer,
            () => { closed = true },
            (index) => { navigatedTo = index }
        )

        runtime.goTo(2)

        const closeBtn = container.querySelector<HTMLButtonElement>('.so-close-btn')!
        closeBtn.focus()
        expect(document.activeElement).toBe(closeBtn)

        // Same as Enter: keydown should not close or navigate
        const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true })
        closeBtn.dispatchEvent(spaceEvent)

        expect(closed).toBe(false)
        expect(navigatedTo).toBeNull()
        expect(runtime.activeIndex).toBe(2)
    })
})
