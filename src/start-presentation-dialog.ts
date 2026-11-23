/**
 * Start Presentation Dialog (v0.3D.2B).
 *
 * A modal dialog in Presenter View that allows the user to select a screen
 * for the Audience View or choose manual placement.
 *
 * Responsibilities:
 * - Display available screens discovered via screen-discovery.ts.
 * - Provide a manual placement fallback option.
 * - Handle screen selection and confirm the user's choice.
 * - Manage focus trapping, keyboard navigation, Escape, and focus restoration.
 * - Support re-discovery if screens become stale.
 *
 * Does NOT:
 * - Open windows directly — delegates to the caller's onConfirm callback.
 * - Depend on PresentationRuntime or sync logic.
 * - Create a general-purpose dialog framework.
 */

import {
  discoverScreens,
  isScreenDiscoverySupported,
  formatScreenDescription,
  findCurrentScreenIndex,
  preferDifferentScreen
} from './screen-discovery'
import type { ScreenInfo, ScreenDiscoveryResult } from './screen-discovery'

// ---------------------------------------------------------------------------
// Screen identity comparison
// ---------------------------------------------------------------------------

/**
 * Compare two screens to determine if they represent the same physical display.
 * Matches on label (when present), coordinates, dimensions, and primary status.
 * This is used to preserve user selection across screen discovery updates.
 */
export function screensMatch(a: ScreenInfo, b: ScreenInfo): boolean {
  // If both have labels, they must match
  if (a.label && b.label && a.label !== b.label) {
    return false
  }
  // Coordinates must match
  if (a.left !== b.left || a.top !== b.top) {
    return false
  }
  // Dimensions must match
  if (a.width !== b.width || a.height !== b.height) {
    return false
  }
  // Primary status must match
  if (a.isPrimary !== b.isPrimary) {
    return false
  }
  return true
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * The type of placement selected by the user.
 */
export type PlacementType = 'screen' | 'manual'

/**
 * The result when the user confirms the dialog.
 */
export interface PlacementSelection {
  /** Type of placement chosen */
  type: PlacementType
  /** Selected screen info (only if type === 'screen') */
  screen?: ScreenInfo
}

/**
 * Callback invoked when the user confirms the dialog.
 */
export type OnConfirmCallback = (selection: PlacementSelection) => void

/**
 * Callback invoked when the user cancels the dialog.
 */
export type OnCancelCallback = () => void

// ---------------------------------------------------------------------------
// StartPresentationDialog
// ---------------------------------------------------------------------------

export class StartPresentationDialog {
  private readonly root: HTMLElement
  private readonly backdrop: HTMLElement
  private readonly screenList: HTMLElement
  private readonly statusMessage: HTMLElement
  private readonly btnOpen: HTMLButtonElement
  private readonly btnCancel: HTMLButtonElement
  private readonly btnRediscover: HTMLButtonElement
  private disposed = false

  private previousFocus: HTMLElement | null = null
  private selectedScreenIndex: number = -1
  private screens: ScreenInfo[] = []
  private screenDiscoverySupported: boolean = false

  // Tracks the type of placement the user explicitly selected.
  // Null means no explicit selection yet. Once set, async screen discovery
  // should not overwrite this choice.
  private userSelectedType: PlacementType | null = null

  // Monotonically increasing counter to prevent stale discovery responses
  // from overwriting newer results.
  private discoveryGeneration = 0

  private readonly onConfirm: OnConfirmCallback
  private readonly onCancel: OnCancelCallback

  // Keyboard handler reference for cleanup
  private keyboardHandler: ((e: KeyboardEvent) => void) | null = null

  constructor(
    container: HTMLElement,
    onConfirm: OnConfirmCallback,
    onCancel: OnCancelCallback
  ) {
    this.onConfirm = onConfirm
    this.onCancel = onCancel

    // Store the currently focused element for later restoration
    this.previousFocus = document.activeElement as HTMLElement | null

    this.root = this.buildDialog()
    container.appendChild(this.root)

    // Cache DOM references
    this.backdrop = this.root.querySelector<HTMLElement>('.spd-backdrop')!
    this.screenList = this.root.querySelector<HTMLElement>('.spd-screen-list')!
    this.statusMessage = this.root.querySelector<HTMLElement>('.spd-status')!
    this.btnOpen = this.root.querySelector<HTMLButtonElement>('#spd-btn-open')!
    this.btnCancel = this.root.querySelector<HTMLButtonElement>('#spd-btn-cancel')!
    this.btnRediscover = this.root.querySelector<HTMLButtonElement>('#spd-btn-rediscover')!

    // Check API support
    this.screenDiscoverySupported = isScreenDiscoverySupported()

    // Wire up event handlers
    this.backdrop.addEventListener('click', () => this.handleCancel())

    this.btnOpen.addEventListener('click', () => this.handleConfirm())
    this.btnCancel.addEventListener('click', () => this.handleCancel())
    this.btnRediscover.addEventListener('click', () => this.handleRediscover())

    // Keyboard handling
    this.attachKeyboardHandler()

    // Initial screen discovery — show manual fallback immediately,
    // then update with discovered screens when available
    this.showManualFallbackOnly()
    this.loadScreens()

    // Focus the first selectable item after a brief delay to ensure rendering
    requestAnimationFrame(() => {
      if (!this.disposed) {
        this.focusFirstSelectable()
      }
    })
  }

  /**
   * Show only the manual placement option immediately, before async screen
   * discovery completes. This ensures the dialog is usable even if discovery
   * is slow, unsupported, or rejected.
   */
  private showManualFallbackOnly(): void {
    this.screenList.innerHTML = ''
    const manualItem = this.buildPlacementItem('manual', 'Manual placement', 'Open in a new window and position it manually')
    this.screenList.appendChild(manualItem)
    this.selectedScreenIndex = 0
    this.updateSelection()
    this.btnRediscover.style.display = 'none'
    this.setStatus('Discovering screens…')
    this.btnOpen.disabled = false
  }

  // -----------------------------------------------------------------------
  // Screen discovery
  // -----------------------------------------------------------------------

  private async loadScreens(): Promise<void> {
    if (this.disposed) return

    // Increment generation counter to track this discovery round
    const generation = ++this.discoveryGeneration

    try {
      const result = await this.discoverScreens()
      if (this.disposed) return

      // Ignore stale responses — a newer discovery round has started
      if (generation !== this.discoveryGeneration) return

      this.handleDiscoveryResult(result)
    } catch {
      if (this.disposed) return
      // Ignore stale error responses too
      if (generation !== this.discoveryGeneration) return
      // Discovery failed — keep the manual fallback already shown
      this.setStatus('Screen discovery unavailable — use manual placement.')
    }
  }

  private async discoverScreens(): Promise<ScreenDiscoveryResult> {
    if (!this.screenDiscoverySupported) {
      return {
        success: false,
        screens: [],
        error: 'Window Management API not supported in this browser'
      }
    }

    return await discoverScreens()
  }

  private handleDiscoveryResult(result: ScreenDiscoveryResult): void {
    if (result.success && result.screens.length > 0) {
      // Capture the previously selected screen object BEFORE replacing the list.
      // We must identify screens by their properties, not by array index.
      const previousSelectionType = this.userSelectedType
      let previousScreen: ScreenInfo | null = null
      if (previousSelectionType === 'screen' && this.selectedScreenIndex >= 0 && this.selectedScreenIndex < this.screens.length) {
        previousScreen = this.screens[this.selectedScreenIndex]
      }

      // Check if the only usable screen is the current Presenter screen.
      // If so, fall back to manual placement only — placing Audience View
      // on the same screen as Presenter View defeats the purpose when there's
      // no alternative. This handles the Brave case where permission is granted
      // but only the current display has valid geometry.
      const currentScreenIndex = findCurrentScreenIndex(result.screens)
      const onlyCurrentScreen = result.screens.length === 1 && currentScreenIndex >= 0

      if (onlyCurrentScreen) {
        this.screens = []
        this.selectedScreenIndex = 0
        this.userSelectedType = 'manual'
        this.setStatus('No other displays available for automatic placement — use manual placement.')
        this.renderScreenList()
        return
      }

      // Show all valid screens, including the current one.
      this.screens = result.screens

      if (previousSelectionType === 'manual') {
        // User selected manual placement — keep it selected
        this.selectedScreenIndex = this.screens.length
      } else if (previousSelectionType === 'screen' && previousScreen !== null) {
        // User selected a specific screen — try to find the same screen in the new list
        // by matching label, geometry, and primary status.
        const matchedIndex = this.findScreenMatch(previousScreen)
        if (matchedIndex >= 0) {
          this.selectedScreenIndex = matchedIndex
        } else {
          // Previously selected screen is no longer available — fall back to manual
          this.selectedScreenIndex = this.screens.length
          this.userSelectedType = 'manual'
        }
      } else {
        // No user selection yet — prefer a screen different from the current one
        this.selectedScreenIndex = preferDifferentScreen(this.screens)
        if (this.selectedScreenIndex < 0) {
          this.selectedScreenIndex = 0
        }
      }

      this.renderScreenList()
      this.setStatus('')
    } else {
      this.screens = []
      // Keep the manual fallback already shown; just update the status
      this.setStatus(result.error ?? 'Screen discovery unavailable — use manual placement.')
    }
  }

  /**
   * Find a screen in the current list that matches the given screen by identity.
   * Screens are matched by comparing label, coordinates, dimensions, and primary status.
   * Returns the index of the matching screen, or -1 if no unambiguous match is found.
   */
  private findScreenMatch(target: ScreenInfo): number {
    const matches = this.screens
      .map((screen, index) => ({ screen, index }))
      .filter(({ screen }) => screensMatch(screen, target))

    // If exactly one match, return its index.
    // If multiple screens match (ambiguous), return -1 to fall back to manual.
    if (matches.length === 1) {
      return matches[0].index
    }
    return -1
  }

  private setStatus(message: string): void {
    if (this.disposed) return
    if (message) {
      this.statusMessage.textContent = message
      this.statusMessage.style.display = 'block'
    } else {
      this.statusMessage.style.display = 'none'
    }
  }

  // -----------------------------------------------------------------------
  // Screen list rendering
  // -----------------------------------------------------------------------

  private renderScreenList(): void {
    if (this.disposed) return

    // Capture the currently focused element so we can restore focus within the dialog
    const wasFocusedInside = this.root.contains(document.activeElement as Node)

    this.screenList.innerHTML = ''

    if (this.screens.length === 0) {
      // No screens available — only manual placement
      const manualItem = this.buildPlacementItem('manual', 'Manual placement', 'Open in a new window and position it manually')
      this.screenList.appendChild(manualItem)
      // Only set default if no selection has been made yet
      if (this.selectedScreenIndex < 0) {
        this.selectedScreenIndex = 0
      }
      this.updateSelection()
      this.btnRediscover.style.display = this.screenDiscoverySupported ? 'inline-flex' : 'none'

      // Restore focus within the dialog if it was inside
      if (wasFocusedInside) {
        this.focusSelectedItem()
      }
      return
    }

    // Render screen options
    this.screens.forEach((screen, index) => {
      const item = this.buildPlacementItem(
        'screen',
        formatScreenDescription(screen),
        `Position: (${screen.left}, ${screen.top})`
      )
      // Store screen index for selection
      item.dataset.index = String(index)
      this.screenList.appendChild(item)
    })

    // Add manual placement option at the end
    const manualItem = this.buildPlacementItem('manual', 'Manual placement', 'Open in a new window and position it manually')
    this.screenList.appendChild(manualItem)

    // Only set a default selection if none has been set yet.
    // handleDiscoveryResult() sets the selection before calling this method,
    // so we should not overwrite it here.
    if (this.selectedScreenIndex < 0) {
      const nonPrimaryIndex = this.screens.findIndex(s => !s.isPrimary)
      this.selectedScreenIndex = nonPrimaryIndex >= 0 ? nonPrimaryIndex : 0
    }
    this.updateSelection()

    // Show rediscover button if API is supported
    this.btnRediscover.style.display = this.screenDiscoverySupported ? 'inline-flex' : 'none'

    // Restore focus within the dialog if it was inside
    if (wasFocusedInside) {
      this.focusSelectedItem()
    }
  }

  private buildPlacementItem(type: PlacementType, title: string, description: string): HTMLElement {
    const item = document.createElement('div')
    item.className = 'spd-placement-item'
    item.dataset.type = type
    item.setAttribute('role', 'radio')
    item.setAttribute('tabindex', '0')
    item.setAttribute('aria-checked', 'false')

    // Build static structure with innerHTML (no user data)
    item.innerHTML = `
      <div class="spd-radio">
        <svg class="spd-radio-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
      </div>
      <div class="spd-placement-info">
        <div class="spd-placement-title"></div>
        <div class="spd-placement-desc"></div>
      </div>
    `

    // Set dynamic text content safely — prevents HTML injection from screen labels
    const titleEl = item.querySelector<HTMLElement>('.spd-placement-title')!
    const descEl = item.querySelector<HTMLElement>('.spd-placement-desc')!
    titleEl.textContent = title
    descEl.textContent = description

    // Click handler
    item.addEventListener('click', () => {
      this.selectItem(item)
    })

    // Keyboard handler for Enter/Space on placement items
    item.addEventListener('keydown', (e) => {
      if (e.key === ' ' && e.target === item) {
        e.preventDefault()
        this.selectItem(item)
      }
    })

    return item
  }

  private selectItem(item: HTMLElement): void {
    if (this.disposed) return

    // Mark that the user has made an explicit selection, tracking the type
    this.userSelectedType = (item.dataset.type as PlacementType) ?? 'screen'

    // Deselect all
    this.screenList.querySelectorAll('.spd-placement-item').forEach(el => {
      el.classList.remove('spd-selected')
      el.setAttribute('aria-checked', 'false')
    })

    // Select the clicked item
    item.classList.add('spd-selected')
    item.setAttribute('aria-checked', 'true')

    // Update selected index
    const index = parseInt(item.dataset.index ?? '-1', 10)
    if (item.dataset.type === 'manual') {
      // Manual is always the last item
      this.selectedScreenIndex = this.screens.length
    } else {
      this.selectedScreenIndex = index
    }
  }

  private updateSelection(): void {
    if (this.disposed) return

    const items = this.screenList.querySelectorAll('.spd-placement-item')
    items.forEach((item, index) => {
      const isSelected = index === this.selectedScreenIndex
      item.classList.toggle('spd-selected', isSelected)
      item.setAttribute('aria-checked', isSelected ? 'true' : 'false')
    })

    // Enable/disable open button based on selection
    this.btnOpen.disabled = this.selectedScreenIndex < 0
  }

  // -----------------------------------------------------------------------
  // Event handlers
  // -----------------------------------------------------------------------

  private handleConfirm(): void {
    if (this.disposed) return

    const isManual = this.selectedScreenIndex >= this.screens.length
    const selection: PlacementSelection = isManual
      ? { type: 'manual' }
      : { type: 'screen', screen: this.screens[this.selectedScreenIndex] }

    this.dispose()
    this.onConfirm(selection)
  }

  private handleCancel(): void {
    if (this.disposed) return
    this.dispose()
    this.onCancel()
  }

  private async handleRediscover(): Promise<void> {
    if (this.disposed) return
    // Do NOT reset userSelectedType — the user's explicit selection should be
    // preserved if the same screen is found. handleDiscoveryResult() will
    // attempt to match the previously selected screen by identity and fall
    // back to manual if it's no longer available.
    await this.loadScreens()
  }

  // -----------------------------------------------------------------------
  // Keyboard handling
  // -----------------------------------------------------------------------

  private attachKeyboardHandler(): void {
    const handler = (e: KeyboardEvent) => {
      if (this.disposed) return

      // Only handle if dialog is still in DOM
      if (!this.root.isConnected) return

      // Tab / Shift+Tab — focus trap within the dialog
      if (e.key === 'Tab') {
        e.preventDefault()
        const focusable = this.getFocusableElements()
        if (focusable.length === 0) return

        const currentIndex = focusable.indexOf(e.target as HTMLElement)
        let nextIndex: number
        if (e.shiftKey) {
          // Shift+Tab — move backward
          nextIndex = currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1
        } else {
          // Tab — move forward
          nextIndex = currentIndex >= focusable.length - 1 ? 0 : currentIndex + 1
        }
        ;(focusable[nextIndex] as HTMLElement).focus()
        return
      }

      switch (e.key) {
        case 'Escape':
          e.preventDefault()
          e.stopPropagation()
          this.handleCancel()
          return

        case 'ArrowDown':
          e.preventDefault()
          this.navigateSelection(1)
          return

        case 'ArrowUp':
          e.preventDefault()
          this.navigateSelection(-1)
          return

        case 'Home':
          e.preventDefault()
          this.selectedScreenIndex = 0
          this.updateSelection()
          this.focusSelectedItem()
          return

        case 'End':
          e.preventDefault()
          this.selectedScreenIndex = this.screenList.querySelectorAll('.spd-placement-item').length - 1
          this.updateSelection()
          this.focusSelectedItem()
          return

        case 'Enter':
          // If a native button is focused, let it handle Enter naturally.
          // If a placement item is focused, confirm the dialog.
          const activeEl = document.activeElement as HTMLElement
          if (activeEl && activeEl.tagName === 'BUTTON') {
            // Let the native button handle Enter — do nothing here
            return
          }
          // Check if a placement item is focused
          if (activeEl && activeEl.classList.contains('spd-placement-item')) {
            e.preventDefault()
            if (!this.btnOpen.disabled) {
              this.handleConfirm()
            }
            return
          }
          // Fallback: if nothing specific is focused, confirm
          e.preventDefault()
          if (!this.btnOpen.disabled) {
            this.handleConfirm()
          }
          return
      }
    }

    document.addEventListener('keydown', handler, { capture: true })
    this.keyboardHandler = handler
  }

  /**
   * Get all focusable elements within the dialog for Tab trapping.
   */
  private getFocusableElements(): HTMLElement[] {
    const focusable = this.root.querySelectorAll<HTMLElement>(
      'button, [tabindex="0"], a[href]'
    )
    return Array.from(focusable).filter(el => {
      // Exclude hidden elements
      return el.offsetParent !== null && !el.hasAttribute('disabled')
    })
  }

  /**
   * Focus the first selectable element in the dialog.
   */
  private focusFirstSelectable(): void {
    const items = this.screenList.querySelectorAll('.spd-placement-item')
    if (items.length > 0) {
      ;(items[0] as HTMLElement).focus()
    }
  }

  private navigateSelection(direction: number): void {
    const itemCount = this.screenList.querySelectorAll('.spd-placement-item').length
    if (itemCount === 0) return

    this.selectedScreenIndex = (this.selectedScreenIndex + direction + itemCount) % itemCount
    this.updateSelection()
    this.focusSelectedItem()
  }

  private focusSelectedItem(): void {
    const items = this.screenList.querySelectorAll('.spd-placement-item')
    if (this.selectedScreenIndex >= 0 && this.selectedScreenIndex < items.length) {
      ;(items[this.selectedScreenIndex] as HTMLElement).focus()
    }
  }

  // -----------------------------------------------------------------------
  // Layout construction
  // -----------------------------------------------------------------------

  private buildDialog(): HTMLElement {
    const overlay = document.createElement('div')
    overlay.id = 'start-presentation-dialog'
    overlay.className = 'spd-overlay'

    overlay.innerHTML = `
      <div class="spd-backdrop"></div>
      <div class="spd-dialog" role="dialog" aria-modal="true" aria-labelledby="spd-title">
        <div class="spd-header">
          <h2 id="spd-title" class="spd-title">Start Presentation</h2>
          <button type="button" id="spd-btn-close" class="spd-close-btn" aria-label="Close Start Presentation" title="Close Start Presentation">&times;</button>
        </div>

        <div class="spd-content">
          <p class="spd-instruction">Choose where to open the Audience View:</p>

          <div class="spd-screen-list" role="radiogroup" aria-label="Screen selection"></div>

          <div class="spd-status" style="display:none"></div>
        </div>

        <div class="spd-footer">
          <button type="button" id="spd-btn-rediscover" class="spd-btn spd-btn-secondary" style="display:none" title="Refresh screen list">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            Rediscover
          </button>
          <div class="spd-footer-actions">
            <button type="button" id="spd-btn-cancel" class="spd-btn spd-btn-secondary">Cancel</button>
            <button type="button" id="spd-btn-open" class="spd-btn spd-btn-primary">Open Audience View</button>
          </div>
        </div>
      </div>
    `

    // Wire up close button in header
    const closeBtn = overlay.querySelector<HTMLButtonElement>('#spd-btn-close')!
    closeBtn.addEventListener('click', () => this.handleCancel())

    return overlay
  }

  // -----------------------------------------------------------------------
  // Cleanup
  // -----------------------------------------------------------------------

  dispose(): void {
    if (this.disposed) return
    this.disposed = true

    // Remove keyboard handler
    if (this.keyboardHandler) {
      document.removeEventListener('keydown', this.keyboardHandler, { capture: true })
      this.keyboardHandler = null
    }

    // Remove from DOM
    if (this.root.parentNode) {
      this.root.parentNode.removeChild(this.root)
    }

    // Restore focus to the element that was focused before the dialog opened
    if (this.previousFocus && this.previousFocus.focus) {
      this.previousFocus.focus()
    }
  }
}
