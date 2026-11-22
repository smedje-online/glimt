/**
 * Keyboard Shortcuts Help Dialog (v0.3C).
 *
 * Modal dialog that displays keyboard shortcuts grouped by category.
 * Follows the same pattern as `SlideOverview`: overlay with `role="dialog"`,
 * focus trapping, Escape to close, and focus restoration.
 *
 * Imports shortcut definitions from `keyboard-shortcuts.ts` to stay in sync
 * with the actual keyboard handlers.
 */

import { SHORTCUT_REGISTRY } from './keyboard-shortcuts'
import type { ShortcutDefinition } from './keyboard-shortcuts'

// ---------------------------------------------------------------------------
// KeyboardShortcutsHelp — modal dialog component
// ---------------------------------------------------------------------------

/**
 * Modal dialog that displays keyboard shortcuts grouped by category.
 * Follows the same pattern as `SlideOverview`: overlay with `role="dialog"`,
 * focus trapping, Escape to close, and focus restoration.
 */
export class KeyboardShortcutsHelp {
    private readonly root: HTMLElement
    private readonly onClose: () => void
    private disposed = false

    private keydownHandler: ((e: KeyboardEvent) => void) | null = null
    private previouslyFocused: HTMLElement | null = null
    private focusableEls: HTMLElement[] = []

    constructor(container: HTMLElement, onClose: () => void) {
        this.onClose = onClose

        // Remember currently focused element for restoration on close
        this.previouslyFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null

        this.root = this.buildOverlay()
        container.appendChild(this.root)

        // Collect focusable elements for focus trapping
        this.collectFocusableElements()

        // Attach keyboard handler
        this.attachKeyboardHandler()

        // Move focus to the close button on open
        const closeBtn = this.root.querySelector<HTMLElement>('.ksh-close-btn')
        if (closeBtn && typeof closeBtn.focus === 'function') {
            closeBtn.focus()
        }
    }

    // -----------------------------------------------------------------------
    // Public API
    // -----------------------------------------------------------------------

    dispose(): void {
        if (this.disposed) return
        this.disposed = true

        this.detachKeyboardHandler()

        // Restore focus to the previously focused element
        if (this.previouslyFocused && typeof this.previouslyFocused.focus === 'function') {
            this.previouslyFocused.focus()
            this.previouslyFocused = null
        }

        if (this.root.parentNode) {
            this.root.parentNode.removeChild(this.root)
        }
    }

    // -----------------------------------------------------------------------
    // Keyboard handling
    // -----------------------------------------------------------------------

    private attachKeyboardHandler(): void {
        this.keydownHandler = (event: KeyboardEvent) => {
            if (this.disposed) return

            // Ignore when typing in an editable input or text field
            const target = event.target
            if (target instanceof HTMLElement) {
                const tagName = target.tagName.toLowerCase()
                if (tagName === 'input' || tagName === 'textarea' || target.isContentEditable) {
                    return
                }
            }

            // Tab / Shift+Tab — trap focus within the overlay
            if (event.key === 'Tab') {
                event.preventDefault()
                this.handleTabFocus(event.shiftKey)
                return
            }

            if (event.key === 'Escape') {
                event.preventDefault()
                this.close()
            }
        }
        document.addEventListener('keydown', this.keydownHandler)
    }

    private detachKeyboardHandler(): void {
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler)
            this.keydownHandler = null
        }
    }

    // -----------------------------------------------------------------------
    // Focus trapping
    // -----------------------------------------------------------------------

    private collectFocusableElements(): void {
        this.focusableEls = []
        const closeBtn = this.root.querySelector<HTMLElement>('.ksh-close-btn')
        if (closeBtn) {
            this.focusableEls.push(closeBtn)
        }
    }

    private handleTabFocus(shiftKey: boolean): void {
        if (this.focusableEls.length === 0) return

        const current = document.activeElement
        let currentIndex = this.focusableEls.indexOf(current as HTMLElement)
        if (currentIndex === -1) {
            currentIndex = 0
        }

        let nextIndex: number
        if (shiftKey) {
            nextIndex = (currentIndex - 1 + this.focusableEls.length) % this.focusableEls.length
        } else {
            nextIndex = (currentIndex + 1) % this.focusableEls.length
        }

        this.focusableEls[nextIndex].focus()
    }

    // -----------------------------------------------------------------------
    // Close
    // -----------------------------------------------------------------------

    private close(): void {
        if (this.disposed) return
        this.dispose()
        this.onClose()
    }

    // -----------------------------------------------------------------------
    // Layout construction
    // -----------------------------------------------------------------------

    private buildOverlay(): HTMLElement {
        const overlay = document.createElement('div')
        overlay.id = 'keyboard-shortcuts-help'
        overlay.className = 'ksh-overlay'

        // Build content from registry, grouped by category
        const groups = this.buildShortcutGroups()

        overlay.innerHTML = `
          <div class="ksh-backdrop"></div>
          <div class="ksh-dialog" role="dialog" aria-label="Keyboard Shortcuts">
            <div class="ksh-header">
              <h2 class="ksh-title">Keyboard Shortcuts</h2>
              <button type="button" class="ksh-close-btn" aria-label="Close" title="Close">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div class="ksh-content">
              ${groups}
            </div>
          </div>
        `

        // Close button handler
        const closeBtn = overlay.querySelector<HTMLElement>('.ksh-close-btn')!
        closeBtn.addEventListener('click', () => {
            this.close()
        })

        return overlay
    }

    /**
     * Generate HTML for shortcut groups from the registry.
     * Groups shortcuts by category, then sub-groups by context within each category.
     * Shows context labels (e.g., "Presenter Mode", "Presentation Mode") for clarity.
     */
    private buildShortcutGroups(): string {
        // Collect unique categories in order
        const categoryOrder: string[] = []
        const shortcutsByCategory = new Map<string, ShortcutDefinition[]>()

        for (const shortcut of SHORTCUT_REGISTRY) {
            if (!shortcutsByCategory.has(shortcut.category)) {
                shortcutsByCategory.set(shortcut.category, [])
                categoryOrder.push(shortcut.category)
            }
            shortcutsByCategory.get(shortcut.category)!.push(shortcut)
        }

        let html = ''
        for (const category of categoryOrder) {
            const shortcuts = shortcutsByCategory.get(category)!
            html += `<div class="ksh-group"><h3 class="ksh-group-title">${category}</h3>`

            // Sub-group by context within this category
            const contextOrder: ('both' | 'presenter' | 'presentation' | 'overview')[] = ['both', 'presenter', 'presentation', 'overview']
            const shortcutsByContext = new Map<string, ShortcutDefinition[]>()

            for (const shortcut of shortcuts) {
                if (!shortcutsByContext.has(shortcut.context)) {
                    shortcutsByContext.set(shortcut.context, [])
                }
                shortcutsByContext.get(shortcut.context)!.push(shortcut)
            }

            for (const ctx of contextOrder) {
                const ctxShortcuts = shortcutsByContext.get(ctx)
                if (!ctxShortcuts || ctxShortcuts.length === 0) continue

                const contextLabel = this.formatContext(ctx)
                if (contextLabel) {
                    html += `<p class="ksh-context-label">${contextLabel}</p>`
                }

                html += `<ul class="ksh-shortcut-list">`
                for (const shortcut of ctxShortcuts) {
                    const keysDisplay = shortcut.keys.map(k => this.formatKey(k)).join(' / ')
                    html += `<li class="ksh-shortcut"><span class="ksh-keys">${keysDisplay}</span><span class="ksh-label">${shortcut.label}</span></li>`
                }
                html += `</ul>`
            }

            html += `</div>`
        }

        return html
    }

    /**
     * Format a context value for display in the help dialog.
     */
    private formatContext(context: 'presenter' | 'presentation' | 'both' | 'overview'): string {
        switch (context) {
            case 'presenter': return 'Presenter Mode'
            case 'presentation': return 'Presentation Mode'
            case 'overview': return 'Slide Overview'
            case 'both': return ''
        }
    }

    /**
     * Format a KeyboardEvent.key value for display.
     */
    private formatKey(key: string): string {
        switch (key) {
            case 'ArrowRight': return '→'
            case 'ArrowLeft': return '←'
            case 'ArrowUp': return '↑'
            case 'ArrowDown': return '↓'
            case ' ': return 'Space'
            case 'Escape': return 'Esc'
            default: return key
        }
    }
}
