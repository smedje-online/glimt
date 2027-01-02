
export type SlideChangeListener = (index: number) => void
export type VisibilityChangeListener = () => void

export interface SlideNavigation {
    parentIndex: number | null
    reference: string
}

export class PresentationRuntime {
    private currentIndex = 0
    private readonly listeners = new Set<SlideChangeListener>()
    private readonly visibilityListeners = new Set<VisibilityChangeListener>()
    private readonly slideCount: number
    private readonly hiddenSlides = new Set<number>()
    private readonly navigation: readonly SlideNavigation[]
    private readonly roots: readonly number[]
    private readonly fragmentGroupCounts: readonly number[]
    private readonly fragmentProgress: number[]

    constructor(
        slideCount: number,
        navigation?: readonly SlideNavigation[],
        fragmentGroupCounts?: readonly number[]
    ) {
        if (!Number.isInteger(slideCount) || slideCount < 1) {
            throw new Error('Presentation must contain at least one slide')
        }

        this.slideCount = slideCount
        this.navigation = navigation ?? Array.from({ length: slideCount }, (_, index) => ({
            parentIndex: null,
            reference: String(index + 1)
        }))

        if (this.navigation.length !== slideCount) {
            throw new Error('Slide navigation structure must match the slide count')
        }
        this.fragmentGroupCounts = fragmentGroupCounts ?? Array.from({ length: slideCount }, () => 0)
        if (this.fragmentGroupCounts.length !== slideCount ||
            this.fragmentGroupCounts.some(count => !Number.isInteger(count) || count < 0)) {
            throw new Error('Fragment group counts must be nonnegative integers and match the slide count')
        }
        this.fragmentProgress = Array.from({ length: slideCount }, () => 0)
        for (let index = 0; index < this.navigation.length; index++) {
            const parentIndex = this.navigation[index].parentIndex
            if (parentIndex !== null && (!Number.isInteger(parentIndex) || parentIndex < 0 || parentIndex >= index)) {
                throw new Error('Slide parents must precede their children')
            }
        }
        this.roots = this.navigation
            .map((slide, index) => slide.parentIndex === null ? index : -1)
            .filter(index => index >= 0)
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

    get currentFragmentProgress(): number {
        return this.fragmentProgress[this.currentIndex]
    }

    get currentFragmentGroupCount(): number {
        return this.fragmentGroupCounts[this.currentIndex]
    }

    get totalFragmentSteps(): number {
        return this.fragmentGroupCounts.reduce((total, count) => total + count, 0)
    }

    fragmentProgressAt(index: number): number {
        return this.fragmentProgress[index] ?? 0
    }

    fragmentGroupCountAt(index: number): number {
        return this.fragmentGroupCounts[index] ?? 0
    }

    get fragmentProgressBySlide(): number[] {
        return [...this.fragmentProgress]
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

    isSlideEffectivelyHidden(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) return true
        return this.hiddenSlides.has(index) || this.isSlideHiddenByAncestor(index)
    }

    isSlideHiddenByAncestor(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) return false
        let current = this.navigation[index].parentIndex
        while (current !== null) {
            if (this.hiddenSlides.has(current)) return true
            current = this.navigation[current].parentIndex
        }
        return false
    }

    referenceFor(index: number): string | null {
        return this.navigation[index]?.reference ?? null
    }

    getContainingRootIndex(index: number): number | null {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) return null
        let root = index
        while (this.navigation[root].parentIndex !== null) {
            root = this.navigation[root].parentIndex!
        }
        return root
    }

    /**
     * Check if there is a visible slide in the forward direction from the current position.
     * Used by UI components to disable/enable the Next button.
     */
    canGoNext(): boolean {
        return this.canRevealNextFragment() || this.getNextDestination() !== null
    }

    /**
     * Check if there is a visible slide in the backward direction from the current position.
     * Used by UI components to disable/enable the Previous button.
     */
    canGoPrevious(): boolean {
        return this.canHidePreviousFragment() || this.getPreviousDestination() !== null
    }

    getNextDestination(): number | null {
        return this.findVisibleSlide(this.currentIndex + 1, 1)
    }

    getPreviousDestination(): number | null {
        return this.findVisibleSlide(this.currentIndex - 1, -1)
    }

    getNextSectionDestination(): number | null {
        const currentRoot = this.getContainingRootIndex(this.currentIndex)
        if (currentRoot === null) return null
        const rootPosition = this.roots.indexOf(currentRoot)
        for (let index = rootPosition + 1; index < this.roots.length; index++) {
            if (!this.isSlideEffectivelyHidden(this.roots[index])) return this.roots[index]
        }
        return null
    }

    getPreviousSectionDestination(): number | null {
        const currentRoot = this.getContainingRootIndex(this.currentIndex)
        if (currentRoot === null) return null
        const rootPosition = this.roots.indexOf(currentRoot)
        for (let index = rootPosition - 1; index >= 0; index--) {
            if (!this.isSlideEffectivelyHidden(this.roots[index])) return this.roots[index]
        }
        return null
    }

    getFirstSectionDestination(): number | null {
        return this.roots.find(index => !this.isSlideEffectivelyHidden(index)) ?? null
    }

    getLastSectionDestination(): number | null {
        for (let index = this.roots.length - 1; index >= 0; index--) {
            if (!this.isSlideEffectivelyHidden(this.roots[index])) return this.roots[index]
        }
        return null
    }

    canGoNextSection(): boolean {
        return this.getNextSectionDestination() !== null
    }

    canGoPreviousSection(): boolean {
        return this.getPreviousSectionDestination() !== null
    }

    /**
     * Hide a slide explicitly. Hiding every slide is permitted.
     */
    hideSlide(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return false
        }

        // Already hidden
        if (this.hiddenSlides.has(index)) {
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
        if (this.canRevealNextFragment()) {
            this.fragmentProgress[this.currentIndex]++
            this.notify()
            return
        }
        this.navigateTo(this.getNextDestination())
    }

    previous(): void {
        if (this.canHidePreviousFragment()) {
            this.fragmentProgress[this.currentIndex]--
            this.notify()
            return
        }
        this.navigateTo(this.getPreviousDestination())
    }

    nextSection(): void {
        this.navigateTo(this.getNextSectionDestination())
    }

    previousSection(): void {
        this.navigateTo(this.getPreviousSectionDestination())
    }

    goToFirstSection(): void {
        this.navigateTo(this.getFirstSectionDestination())
    }

    goToLastSection(): void {
        this.navigateTo(this.getLastSectionDestination())
    }

    resetCurrentSlide(): boolean {
        if (this.fragmentProgress[this.currentIndex] === 0) return false
        this.fragmentProgress[this.currentIndex] = 0
        this.notify()
        return true
    }

    restartPresentation(): boolean {
        let changed = false
        for (let index = 0; index < this.fragmentProgress.length; index++) {
            if (this.fragmentProgress[index] > 0) {
                this.fragmentProgress[index] = 0
                changed = true
            }
        }

        const firstVisibleRoot = this.getFirstSectionDestination()
        if (firstVisibleRoot !== null && firstVisibleRoot !== this.currentIndex) {
            this.currentIndex = firstVisibleRoot
            changed = true
        }
        if (changed) this.notify()
        return changed
    }

    goTo(index: number): void {
        if (!Number.isInteger(index) || index < 0 || index >= this.slideCount) {
            return
        }

        if (this.isSlideEffectivelyHidden(index)) {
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

        // Build the target explicit hidden set.
        const targetHidden = new Set<number>()
        for (const idx of hiddenIndices) {
            if (Number.isInteger(idx) && idx >= 0 && idx < this.slideCount) {
                targetHidden.add(idx)
            }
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

    private findVisibleSlide(start: number, direction: 1 | -1): number | null {
        for (let index = start; index >= 0 && index < this.slideCount; index += direction) {
            if (!this.isSlideEffectivelyHidden(index)) return index
        }
        return null
    }

    private canRevealNextFragment(): boolean {
        return !this.isSlideEffectivelyHidden(this.currentIndex) &&
            this.fragmentProgress[this.currentIndex] < this.fragmentGroupCounts[this.currentIndex]
    }

    private canHidePreviousFragment(): boolean {
        return !this.isSlideEffectivelyHidden(this.currentIndex) &&
            this.fragmentProgress[this.currentIndex] > 0
    }

    private navigateTo(destination: number | null): void {
        if (destination === null || destination === this.currentIndex) return
        this.currentIndex = destination
        this.notify()
    }
}
