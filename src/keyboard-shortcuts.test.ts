import { describe, it, expect, beforeEach, afterEach } from 'vitest'

// @vitest-environment jsdom

import {
  SHORTCUT_REGISTRY,
  matchesShortcut,
  findShortcutByActionId,
  getShortcutsForContext
} from './keyboard-shortcuts'
import { KeyboardShortcutsHelp } from './keyboard-shortcuts-help'

// ---------------------------------------------------------------------------
// Shortcut Registry tests
// ---------------------------------------------------------------------------

describe('SHORTCUT_REGISTRY', () => {
  it('is non-empty', () => {
    expect(SHORTCUT_REGISTRY.length).toBeGreaterThan(0)
  })

  it('has all required fields on every entry', () => {
    for (const entry of SHORTCUT_REGISTRY) {
      expect(entry.actionId).toBeDefined()
      expect(entry.actionId.length).toBeGreaterThan(0)
      expect(entry.keys).toBeDefined()
      expect(entry.keys.length).toBeGreaterThan(0)
      expect(entry.label).toBeDefined()
      expect(entry.label.length).toBeGreaterThan(0)
      expect(entry.category).toBeDefined()
      expect(entry.category.length).toBeGreaterThan(0)
      expect(['presenter', 'presentation', 'both', 'overview']).toContain(entry.context)
    }
  })

  it('has unique actionId values', () => {
    const ids = SHORTCUT_REGISTRY.map(s => s.actionId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has valid context values', () => {
    for (const entry of SHORTCUT_REGISTRY) {
      expect(['presenter', 'presentation', 'both', 'overview']).toContain(entry.context)
    }
  })

  it('does not define an F1 shortcut', () => {
    for (const entry of SHORTCUT_REGISTRY) {
      expect(entry.keys).not.toContain('F1')
    }
  })

  it('contains Navigation category shortcuts', () => {
    const nav = SHORTCUT_REGISTRY.filter(s => s.category === 'Navigation')
    expect(nav.length).toBeGreaterThan(0)
  })

  it('registers section navigation and root Home/End actions for both Presenter modes', () => {
    expect(findShortcutByActionId('navigate-next-section')).toMatchObject({
      keys: ['ArrowDown'], label: 'Next section', category: 'Navigation', context: 'both'
    })
    expect(findShortcutByActionId('navigate-previous-section')).toMatchObject({
      keys: ['ArrowUp'], label: 'Previous section', category: 'Navigation', context: 'both'
    })
    expect(findShortcutByActionId('navigate-first')).toMatchObject({
      keys: ['Home'], label: 'First section', context: 'both'
    })
    expect(findShortcutByActionId('navigate-last')).toMatchObject({
      keys: ['End'], label: 'Last section', context: 'both'
    })
  })

  it('contains Mode category shortcuts', () => {
    const mode = SHORTCUT_REGISTRY.filter(s => s.category === 'Mode')
    expect(mode.length).toBeGreaterThan(0)
  })

  it('has toggle-mode with context "both"', () => {
    const toggleMode = SHORTCUT_REGISTRY.find(s => s.actionId === 'toggle-mode')!
    expect(toggleMode.context).toBe('both')
  })

  it('contains Slide Overview category shortcuts', () => {
    const overview = SHORTCUT_REGISTRY.filter(s => s.category === 'Slide Overview')
    expect(overview.length).toBeGreaterThan(0)
  })

  it('has overview shortcuts with context "overview"', () => {
    const overviewShortcuts = SHORTCUT_REGISTRY.filter(s => s.context === 'overview')
    expect(overviewShortcuts.length).toBeGreaterThan(0)
    const actionIds = overviewShortcuts.map(s => s.actionId)
    expect(actionIds).toContain('overview-right')
    expect(actionIds).toContain('overview-left')
    expect(actionIds).toContain('overview-down')
    expect(actionIds).toContain('overview-up')
    expect(actionIds).toContain('overview-page-down')
    expect(actionIds).toContain('overview-page-up')
    expect(actionIds).toContain('overview-home')
    expect(actionIds).toContain('overview-end')
    expect(actionIds).toContain('overview-activate')
    expect(actionIds).toContain('overview-close')
    expect(actionIds).toContain('overview-close-o')
  })
})

// ---------------------------------------------------------------------------
// matchesShortcut() tests
// ---------------------------------------------------------------------------

describe('matchesShortcut', () => {
  function createKeyEvent(key: string, opts?: { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean }): KeyboardEvent {
    return {
      key,
      ctrlKey: opts?.ctrlKey ?? false,
      altKey: opts?.altKey ?? false,
      metaKey: opts?.metaKey ?? false
    } as KeyboardEvent
  }

  it('matches ArrowRight for navigate-next', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('ArrowRight'), shortcut)).toBe(true)
  })

  it('matches PageDown for navigate-next', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('PageDown'), shortcut)).toBe(true)
  })

  it('matches Space for navigate-next', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent(' '), shortcut)).toBe(true)
  })

  it('does not match unrelated keys', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('a'), shortcut)).toBe(false)
  })

  it('matches both lowercase and uppercase for toggle-mode', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'toggle-mode')!
    expect(matchesShortcut(createKeyEvent('f'), shortcut)).toBe(true)
    expect(matchesShortcut(createKeyEvent('F'), shortcut)).toBe(true)
  })

  // Modifier-key tests
  it('does not match when Ctrl is pressed', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('ArrowRight', { ctrlKey: true }), shortcut)).toBe(false)
  })

  it('does not match when Alt is pressed', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('ArrowRight', { altKey: true }), shortcut)).toBe(false)
  })

  it('does not match when Meta is pressed', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('ArrowRight', { metaKey: true }), shortcut)).toBe(false)
  })

  it('does not match Ctrl+O (toggle-overview)', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'toggle-overview')!
    expect(matchesShortcut(createKeyEvent('o', { ctrlKey: true }), shortcut)).toBe(false)
  })

  it('does not match Ctrl+F (toggle-mode)', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'toggle-mode')!
    expect(matchesShortcut(createKeyEvent('f', { ctrlKey: true }), shortcut)).toBe(false)
  })

  it('does not match Alt+ArrowRight (navigate-next)', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'navigate-next')!
    expect(matchesShortcut(createKeyEvent('ArrowRight', { altKey: true }), shortcut)).toBe(false)
  })

  it('does not match Meta+F (toggle-mode)', () => {
    const shortcut = SHORTCUT_REGISTRY.find(s => s.actionId === 'toggle-mode')!
    expect(matchesShortcut(createKeyEvent('f', { metaKey: true }), shortcut)).toBe(false)
  })

  it('matches overview shortcuts without modifiers', () => {
    const overviewRight = SHORTCUT_REGISTRY.find(s => s.actionId === 'overview-right')!
    expect(matchesShortcut(createKeyEvent('ArrowRight'), overviewRight)).toBe(true)
  })

  it('does not match overview shortcuts with modifiers', () => {
    const overviewRight = SHORTCUT_REGISTRY.find(s => s.actionId === 'overview-right')!
    expect(matchesShortcut(createKeyEvent('ArrowRight', { ctrlKey: true }), overviewRight)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// findShortcutByActionId() tests
// ---------------------------------------------------------------------------

describe('findShortcutByActionId', () => {
  it('finds a shortcut by actionId', () => {
    const result = findShortcutByActionId('navigate-next')
    expect(result).toBeDefined()
    expect(result!.actionId).toBe('navigate-next')
  })

  it('returns undefined for unknown actionId', () => {
    const result = findShortcutByActionId('nonexistent')
    expect(result).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// getShortcutsForContext() tests
// ---------------------------------------------------------------------------

describe('getShortcutsForContext', () => {
  it('returns shortcuts for presenter context', () => {
    const shortcuts = getShortcutsForContext('presenter')
    expect(shortcuts.length).toBeGreaterThan(0)
    for (const s of shortcuts) {
      expect(['presenter', 'both']).toContain(s.context)
    }
  })

  it('returns shortcuts for presentation context', () => {
    const shortcuts = getShortcutsForContext('presentation')
    expect(shortcuts.length).toBeGreaterThan(0)
    for (const s of shortcuts) {
      expect(['presentation', 'both']).toContain(s.context)
    }
  })

  it('returns shortcuts for overview context', () => {
    const shortcuts = getShortcutsForContext('overview')
    expect(shortcuts.length).toBeGreaterThan(0)
    for (const s of shortcuts) {
      expect(['overview', 'both']).toContain(s.context)
    }
  })

  it('includes "both" context shortcuts in both results', () => {
    const presenter = getShortcutsForContext('presenter')
    const presentation = getShortcutsForContext('presentation')
    const bothShortcuts = SHORTCUT_REGISTRY.filter(s => s.context === 'both')
    for (const s of bothShortcuts) {
      expect(presenter).toContain(s)
      expect(presentation).toContain(s)
    }
  })

  it('excludes presenter-only shortcuts from presentation context', () => {
    const presentation = getShortcutsForContext('presentation')
    const presenterOnly = SHORTCUT_REGISTRY.filter(s => s.context === 'presenter')
    for (const s of presenterOnly) {
      expect(presentation).not.toContain(s)
    }
  })

  it('excludes overview shortcuts from presenter context', () => {
    const presenter = getShortcutsForContext('presenter')
    const overviewOnly = SHORTCUT_REGISTRY.filter(s => s.context === 'overview')
    for (const s of overviewOnly) {
      expect(presenter).not.toContain(s)
    }
  })
})

// ---------------------------------------------------------------------------
// KeyboardShortcutsHelp component tests
// ---------------------------------------------------------------------------

describe('KeyboardShortcutsHelp', () => {
  let container: HTMLElement
  let onCloseCalled: boolean

  beforeEach(() => {
    container = document.createElement('div')
    container.style.position = 'relative'
    document.body.appendChild(container)
    onCloseCalled = false
  })

  afterEach(() => {
    // Clean up any remaining overlays
    const overlay = document.getElementById('keyboard-shortcuts-help')
    if (overlay) {
      overlay.remove()
    }
    container.remove()
  })

  it('creates overlay with correct id', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const overlay = document.getElementById('keyboard-shortcuts-help')
    expect(overlay).not.toBeNull()
    help.dispose()
  })

  it('has role="dialog" on the dialog element', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const dialog = document.querySelector<HTMLElement>('.ksh-dialog')!
    expect(dialog.getAttribute('role')).toBe('dialog')
    help.dispose()
  })

  it('has aria-label on the dialog element', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const dialog = document.querySelector<HTMLElement>('.ksh-dialog')!
    expect(dialog.getAttribute('aria-label')).toBe('Keyboard Shortcuts')
    help.dispose()
  })

  it('close button triggers onClose callback', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const closeBtn = document.querySelector<HTMLElement>('.ksh-close-btn')!
    closeBtn.click()
    expect(onCloseCalled).toBe(true)
    void help
  })

  it('Escape key closes dialog', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const event = new KeyboardEvent('keydown', { key: 'Escape' })
    document.dispatchEvent(event)
    expect(onCloseCalled).toBe(true)
    void help
  })

  it('dispose() removes DOM element', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    help.dispose()
    expect(document.getElementById('keyboard-shortcuts-help')).toBeNull()
    void help
  })

  it('dispose() detaches keyboard handler', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    help.dispose()
    // Dispatch Escape — should not throw or call onClose
    const event = new KeyboardEvent('keydown', { key: 'Escape' })
    document.dispatchEvent(event)
    expect(onCloseCalled).toBe(false)
    void help
  })

  it('shows shortcuts grouped by category', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const groups = document.querySelectorAll('.ksh-group')
    expect(groups.length).toBeGreaterThan(0)
    // Should have Navigation and Mode groups
    const groupTitles = Array.from(groups).map(g => g.querySelector('.ksh-group-title')!.textContent)
    expect(groupTitles).toContain('Navigation')
    expect(groupTitles).toContain('Mode')
    help.dispose()
  })

  it('shows context labels for presenter-only shortcuts', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const contextLabels = document.querySelectorAll('.ksh-context-label')
    expect(contextLabels.length).toBeGreaterThan(0)
    const labelTexts = Array.from(contextLabels).map(el => el.textContent)
    expect(labelTexts).toContain('Presenter Mode')
    help.dispose()
  })

  it('shows Slide Overview group with context label', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const groups = document.querySelectorAll('.ksh-group')
    const groupTitles = Array.from(groups).map(g => g.querySelector('.ksh-group-title')!.textContent)
    expect(groupTitles).toContain('Slide Overview')
    // The Slide Overview group should have a context label
    const overviewGroup = Array.from(groups).find(g => g.querySelector('.ksh-group-title')!.textContent === 'Slide Overview')!
    const contextLabels = overviewGroup.querySelectorAll('.ksh-context-label')
    expect(contextLabels.length).toBeGreaterThan(0)
    const labelTexts = Array.from(contextLabels).map(el => el.textContent)
    expect(labelTexts).toContain('Slide Overview')
    help.dispose()
  })

  it('shows individual shortcut items', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const shortcuts = document.querySelectorAll('.ksh-shortcut')
    expect(shortcuts.length).toBe(SHORTCUT_REGISTRY.length)
    help.dispose()
  })

  it('shortcut items have keys and labels', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    const shortcuts = document.querySelectorAll('.ksh-shortcut')
    for (const shortcut of shortcuts) {
      expect(shortcut.querySelector('.ksh-keys')).not.toBeNull()
      expect(shortcut.querySelector('.ksh-label')).not.toBeNull()
    }
    help.dispose()
  })

  it('restores focus on close', () => {
    // Create a button to focus before opening
    const focusTarget = document.createElement('button')
    focusTarget.textContent = 'Focus target'
    container.appendChild(focusTarget)
    focusTarget.focus()
    expect(document.activeElement).toBe(focusTarget)

    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    // Focus should be on the close button inside the dialog
    expect(document.activeElement).not.toBe(focusTarget)

    help.dispose()
    expect(document.activeElement).toBe(focusTarget)
  })

  it('calls onClose after dispose', () => {
    const help = new KeyboardShortcutsHelp(container, () => { onCloseCalled = true })
    // Simulate Escape via close button
    const closeBtn = document.querySelector<HTMLElement>('.ksh-close-btn')!
    closeBtn.click()
    expect(onCloseCalled).toBe(true)
    void help
  })
})
