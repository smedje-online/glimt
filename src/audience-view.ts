
import { PresentationRuntime } from './runtime'

export class AudienceView {
    private readonly runtime: PresentationRuntime
    private readonly slides: HTMLElement[]
    private readonly status: HTMLElement
    private readonly unsubscribeRuntime: () => void
    private disposed = false

    constructor(
        runtime: PresentationRuntime,
        slideContainer: HTMLElement,
        statusElement: HTMLElement
    ) {
        this.runtime = runtime
        this.status = statusElement

        this.slides = Array.from(
            slideContainer.querySelectorAll<HTMLElement>(
                '.glimt-slide'
            )
        )

        if (this.slides.length !== runtime.totalSlides) {
            throw new Error('Slide count mismatch')
        }

        this.render(runtime.activeIndex)

        this.unsubscribeRuntime = runtime.subscribe(index => {
            if (!this.disposed) {
                this.render(index)
            }
        })
    }

    private render(index: number): void {
        this.slides.forEach((slide, slideIndex) => {
            const active = slideIndex === index

            slide.classList.toggle('is-active', active)
            slide.hidden = !active
        })

        this.status.textContent =
            `${this.runtime.currentSlide} / ${this.runtime.totalSlides}`
    }

    /**
     * Dispose the view, unsubscribing from the runtime and releasing references.
     */
    dispose(): void {
        if (this.disposed) return
        this.disposed = true
        this.unsubscribeRuntime()
    }
}
