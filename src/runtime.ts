
export type SlideChangeListener = (index: number) => void

export class PresentationRuntime {
    private currentIndex = 0
    private readonly listeners = new Set<SlideChangeListener>()
    private readonly slideCount: number

    constructor(slideCount: number) {
        if (!Number.isInteger(slideCount) || slideCount < 1) {
            throw new Error('Presentation must contain at least one slide')
        }

        this.slideCount = slideCount
    }

    get currentSlide(): number {
        return this.currentIndex + 1
    }

    get activeIndex(): number {
        return this.currentIndex
    }

    get totalSlides(): number {
        return this.slideCount
    }

    next(): void {
        this.goTo(this.currentIndex + 1)
    }

    previous(): void {
        this.goTo(this.currentIndex - 1)
    }

    goTo(index: number): void {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return
        }

        if (index === this.currentIndex) {
            return
        }

        this.currentIndex = index
        this.notify()
    }

    subscribe(listener: SlideChangeListener): () => void {
        this.listeners.add(listener)

        // Return an unsubscribe function
        return () => {
            this.listeners.delete(listener)
        }
    }

    private notify(): void {
        for (const listener of this.listeners) {
            listener(this.currentIndex)
        }
    }
}
