
import { PresentationRuntime } from './runtime'

export class AudienceView {

    private readonly runtime: PresentationRuntime
    private readonly slides: Element[]
    private readonly status: HTMLElement

    constructor(
        runtime: PresentationRuntime,
        slideContainer: HTMLElement,
        statusElement: HTMLElement
    ) {
        this.runtime = runtime

        this.slides = Array.from(
            slideContainer.querySelectorAll('svg[data-marpit-svg]')
        )

        this.status = statusElement

        this.render(runtime.activeIndex)

        runtime.subscribe((index) => {
            this.render(index)
        })
    }


    private render(index: number): void {
        this.slides.forEach((slide, slideIndex) => {
            slide.classList.toggle('is-active', slideIndex === index)
        })

        this.status.textContent =
            `${this.runtime.currentSlide} / ${this.runtime.totalSlides}`
    }
}
