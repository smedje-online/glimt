
export type SlideChangeListener = (index: number) => void
export type VisibilityChangeListener = () => void

export class PresentationRuntime {
    private currentIndex = 0
    private readonly listeners = new Set<SlideChangeListener>()
    private readonly visibilityListeners = new Set<VisibilityChangeListener>()
    private readonly slideCount: number
    private readonly hiddenSlides = new Set<number>()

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

    /**
     * Returns a sorted array of hidden slide indices for serialization.
     */
    get hiddenIndices(): number[] {
        return Array.from(this.hiddenSlides).sort((a, b) => a - b)
    }

    /**
     * Check if a slide is hidden.
     */
    isSlideHidden(index: number): boolean {
        return this.hiddenSlides.has(index)
    }

    /**
     * Check if there is a visible slide in the forward direction from the current position.
     * Used by UI components to disable/enable the Next button.
     */
    canGoNext(): boolean {
        let next = this.currentIndex + 1
        while (next < this.slideCount) {
            if (!this.hiddenSlides.has(next)) {
                return true
            }
            next++
        }
        return false
    }

    /**
     * Check if there is a visible slide in the backward direction from the current position.
     * Used by UI components to disable/enable the Previous button.
     */
    canGoPrevious(): boolean {
        let prev = this.currentIndex - 1
        while (prev >= 0) {
            if (!this.hiddenSlides.has(prev)) {
                return true
            }
            prev--
        }
        return false
    }

    /**
     * Hide a slide. Returns true if the slide was hidden, false if rejected.
     * At least one slide must always remain visible.
     */
    hideSlide(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return false
        }

        // Already hidden
        if (this.hiddenSlides.has(index)) {
            return false
        }

        // Cannot hide the last visible slide
        const visibleCount = this.slideCount - this.hiddenSlides.size
        if (visibleCount <= 1) {
            return false
        }

        this.hiddenSlides.add(index)
        this.notifyVisibility()
        return true
    }

    /**
     * Show a previously hidden slide. Returns true if the slide was shown, false if it wasn't hidden.
     */
    showSlide(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return false
        }

        if (!this.hiddenSlides.has(index)) {
            return false
        }

        this.hiddenSlides.delete(index)
        this.notifyVisibility()
        return true
    }

    /**
     * Show all hidden slides.
     */
    showAllSlides(): void {
        if (this.hiddenSlides.size === 0) {
            return
        }
        this.hiddenSlides.clear()
        this.notifyVisibility()
    }

    next(): void {
        let next = this.currentIndex + 1

        // Search forward only, skipping hidden slides
        while (next < this.slideCount && this.hiddenSlides.has(next)) {
            next++
        }

        // If no visible slide exists forward, stay at current position
        if (next >= this.slideCount) {
            return
        }

        this.currentIndex = next
        this.notify()
    }

    previous(): void {
        let prev = this.currentIndex - 1

        // Search backward only, skipping hidden slides
        while (prev >= 0 && this.hiddenSlides.has(prev)) {
            prev--
        }

        // If no visible slide exists backward, stay at current position
        if (prev < 0) {
            return
        }

        this.currentIndex = prev
        this.notify()
    }

    goTo(index: number): void {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return
        }

        // Cannot navigate to a hidden slide
        if (this.hiddenSlides.has(index)) {
            return
        }

        if (index === this.currentIndex) {
            return
        }

        this.currentIndex = index
        this.notify()
    }

    /**
     * Subscribe to active slide changes.
     */
    subscribe(listener: SlideChangeListener): () => void {
        this.listeners.add(listener)

        // Return an unsubscribe function
        return () => {
            this.listeners.delete(listener)
        }
    }

    /**
     * Subscribe to visibility state changes (slides hidden/shown).
     */
    subscribeVisibility(listener: VisibilityChangeListener): () => void {
        this.visibilityListeners.add(listener)
        return () => {
            this.visibilityListeners.delete(listener)
        }
    }

    /**
     * Atomically apply a complete presentation state (visibility + active index).
     * Used by audience synchronization to apply received state without intermediate
     * updates. Unlike goTo(), this allows setting the active index to a hidden slide
     * so that audience blackout works correctly.
     *
     * @param hiddenIndices - Array of hidden slide indices to apply
     * @param activeIndex - The active slide index (may be hidden)
     */
    applyState(hiddenIndices: number[], activeIndex: number): void {
        // Validate active index
        if (!Number.isInteger(activeIndex) || activeIndex < 0 || activeIndex >= this.slideCount) {
            return
        }

        // Build the target hidden set, ensuring at least one slide remains visible
        const targetHidden = new Set<number>()
        for (const idx of hiddenIndices) {
            if (Number.isInteger(idx) && idx >= 0 && idx < this.slideCount) {
                targetHidden.add(idx)
            }
        }
        // Ensure at least one slide remains visible
        if (targetHidden.size >= this.slideCount) {
            // Fallback: clear all hidden slides
            targetHidden.clear()
        }

        // Apply visibility changes
        const oldHidden = new Set(this.hiddenSlides)
        this.hiddenSlides.clear()
        for (const idx of targetHidden) {
            this.hiddenSlides.add(idx)
        }

        // Apply active index
        this.currentIndex = activeIndex

        // Notify listeners if state actually changed
        const visibilityChanged = oldHidden.size !== this.hiddenSlides.size ||
            Array.from(this.hiddenSlides).some(i => !oldHidden.has(i))

        if (visibilityChanged) {
            this.notifyVisibility()
        }
        this.notify()
    }

    private notify(): void {
        for (const listener of this.listeners) {
            listener(this.currentIndex)
        }
    }

    private notifyVisibility(): void {
        for (const listener of this.visibilityListeners) {
            listener()
        }
    }
}
