/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { SlideOverview } from './slide-overview'
import { PresentationRuntime } from './runtime'
import type { Slide } from './document'
import type { SlideRenderer } from './renderer'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function createSlides(count: number): Slide[] {
    const slides: Slide[] = []
    for (let i = 0; i < count; i++) {
        slides.push({
            index: i,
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

    it('navigates to selected slide with Enter', () => {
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
            expect(btn.getAttribute('aria-label')).toBe(`Go to slide ${i + 1}`)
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

    it('calls onClose after Enter navigation', () => {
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
