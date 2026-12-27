
import { PresentationRuntime } from './runtime'
import { SLIDE_WIDTH, SLIDE_HEIGHT } from './overflow'

export class AudienceView {
    private readonly runtime: PresentationRuntime
    private readonly slideContainer: HTMLElement
    private readonly slides: HTMLElement[]
    private readonly status: HTMLElement
    private readonly unsubscribeRuntime: () => void
    private readonly unsubscribeVisibility: () => void
    private resizeObserver: ResizeObserver | null = null
    private pendingScaleFrame: number | null = null
    private disposed = false

    constructor(
        runtime: PresentationRuntime,
        slideContainer: HTMLElement,
        statusElement: HTMLElement
    ) {
        this.runtime = runtime
        this.slideContainer = slideContainer
        this.status = statusElement

        this.slides = Array.from(
            slideContainer.querySelectorAll<HTMLElement>(
                '.glimt-slide'
            )
        )

        if (this.slides.length !== runtime.totalSlides) {
            throw new Error('Slide count mismatch')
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
