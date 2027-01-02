
import { PresentationRuntime } from './runtime'
import { SLIDE_WIDTH, SLIDE_HEIGHT } from './overflow'
import type { FragmentPlan } from './fragment-resolution'

function hasVisibleListContent(node: Node, cache: WeakMap<Node, boolean>): boolean {
    const cached = cache.get(node)
    if (cached !== undefined) return cached

    if (node.nodeType === Node.TEXT_NODE) {
        const visible = (node.textContent ?? '').trim().length > 0
        cache.set(node, visible)
        return visible
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
        cache.set(node, false)
        return false
    }

    const element = node as HTMLElement
    if (window.getComputedStyle(element).visibility === 'hidden') {
        cache.set(node, false)
        return false
    }

    const tagName = element.tagName
    const visible = tagName === 'IMG' || tagName === 'SVG' ||
        ((tagName === 'PRE' || tagName === 'CODE') && (element.textContent ?? '').length > 0) ||
        Array.from(element.childNodes).some(child => hasVisibleListContent(child, cache))
    cache.set(node, visible)
    return visible
}

export class AudienceView {
    private readonly runtime: PresentationRuntime
    private readonly slideContainer: HTMLElement
    private readonly slides: HTMLElement[]
    private readonly status: HTMLElement
    private readonly fragmentPlans: readonly FragmentPlan[]
    private readonly unsubscribeRuntime: () => void
    private readonly unsubscribeVisibility: () => void
    private resizeObserver: ResizeObserver | null = null
    private pendingScaleFrame: number | null = null
    private disposed = false

    constructor(
        runtime: PresentationRuntime,
        slideContainer: HTMLElement,
        statusElement: HTMLElement,
        fragmentPlans: readonly FragmentPlan[] = []
    ) {
        this.runtime = runtime
        this.slideContainer = slideContainer
        this.status = statusElement
        this.fragmentPlans = fragmentPlans

        this.slides = Array.from(
            slideContainer.querySelectorAll<HTMLElement>(
                '.glimt-slide'
            )
        )

        if (this.slides.length !== runtime.totalSlides) {
            throw new Error('Slide count mismatch')
        }
        if (fragmentPlans.length > 0 && fragmentPlans.length !== this.slides.length) {
            throw new Error('Fragment plan count mismatch')
        }

        // Watch container size changes and rescale the active slide
        this.resizeObserver = new ResizeObserver(() => {
            this.scheduleScaleSlide()
        })
        this.resizeObserver.observe(slideContainer)

        this.render(runtime.activeIndex)

        this.unsubscribeRuntime = runtime.subscribe(index => {
            if (!this.disposed) {
                this.render(index)
            }
        })

        // Re-render when visibility changes (e.g., active slide is hidden/shown)
        this.unsubscribeVisibility = runtime.subscribeVisibility(() => {
            if (!this.disposed) {
                this.render(this.runtime.activeIndex)
            }
        })
    }

    private render(index: number): void {
        this.applyFragmentVisibility()
        const isBlackout = this.runtime.isSlideEffectivelyHidden(index)

        if (isBlackout) {
            // Hide all slides and show black screen
            this.slides.forEach(slide => {
                slide.classList.remove('is-active')
                slide.hidden = true
            })

            // Apply black background to the slide container
            this.slideContainer.style.background = 'black'
        } else {
            // Normal slide display
            this.slideContainer.style.background = 'white'

            this.slides.forEach((slide, slideIndex) => {
                const active = slideIndex === index

                slide.classList.toggle('is-active', active)
                slide.hidden = !active
            })
        }

        this.status.textContent =
            `${this.runtime.currentSlide} / ${this.runtime.totalSlides}`

        // Schedule scaling after visibility changes
        this.scheduleScaleSlide()
    }

    private applyFragmentVisibility(): void {
        if (this.fragmentPlans.length === 0) return

        this.slides.forEach((slide, slideIndex) => {
            const revealedGroups = new Map<string, number>()
            this.fragmentPlans[slideIndex]?.groups.forEach((group, groupIndex) => {
                for (const id of group) revealedGroups.set(id, groupIndex)
            })
            const progress = this.runtime.fragmentProgressAt(slideIndex)
            slide.querySelectorAll<HTMLElement>('[data-fragment-id]').forEach(target => {
                const id = target.dataset.fragmentId
                const groupIndex = id === undefined ? undefined : revealedGroups.get(id)
                target.classList.toggle('glimt-fragment-hidden', groupIndex !== undefined && progress <= groupIndex)
            })

            const hiddenItems = new Set<HTMLLIElement>()
            slide.querySelectorAll<HTMLElement>('.glimt-fragment-hidden').forEach(target => {
                let item = target.closest<HTMLLIElement>('li')
                while (item && !hiddenItems.has(item)) {
                    hiddenItems.add(item)
                    item = item.parentElement?.closest<HTMLLIElement>('li') ?? null
                }
            })
            const contentCache = new WeakMap<Node, boolean>()
            slide.querySelectorAll<HTMLLIElement>('li').forEach(item => {
                const hasVisibleContent = Array.from(item.childNodes)
                    .some(child => hasVisibleListContent(child, contentCache))
                item.classList.toggle('glimt-fragment-marker-hidden', hiddenItems.has(item) && !hasVisibleContent)
            })
        })
    }

    /**
     * Schedule a single coalesced layout update that scales the active slide.
     */
    private scheduleScaleSlide(): void {
        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }

        this.pendingScaleFrame = requestAnimationFrame(() => {
            if (this.disposed) return
            this.pendingScaleFrame = null
            this.scaleActiveSlide()
        })
    }

    /**
     * Scale the active slide to fit the container.
     * Uses offset dimensions which exclude CSS transforms, ensuring idempotent scaling.
     */
    private scaleActiveSlide(): void {
        const containerWidth = this.slideContainer.offsetWidth
        const containerHeight = this.slideContainer.offsetHeight

        if (containerWidth === 0 || containerHeight === 0) return

        const scaleX = containerWidth / SLIDE_WIDTH
        const scaleY = containerHeight / SLIDE_HEIGHT
        const scale = Math.min(scaleX, scaleY)

        this.slides.forEach(slide => {
            slide.style.transform = `scale(${scale})`
        })
    }

    /**
     * Dispose the view, unsubscribing from the runtime and releasing references.
     */
    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        this.unsubscribeRuntime()
        this.unsubscribeVisibility()

        if (this.resizeObserver) {
            this.resizeObserver.disconnect()
            this.resizeObserver = null
        }
        if (this.pendingScaleFrame !== null) {
            cancelAnimationFrame(this.pendingScaleFrame)
            this.pendingScaleFrame = null
        }
    }
}
