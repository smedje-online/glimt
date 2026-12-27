/**
 * Keyboard Shortcuts Registry (v0.3C).
 *
 * Central, typed shortcut registry that serves as the single source of truth
 * for keyboard mappings and their descriptions. Both the keyboard handlers
 * and the help dialog use this registry to stay in sync.
 *
 * Responsibilities:
 * - Define all keyboard shortcuts with stable identifiers, keys, labels, categories, and contexts.
 * - Provide `matchesShortcut()` for keyboard event matching used by handlers.
 * - Provide `getShortcutsForContext()` to filter shortcuts by current display mode.
 *
 * Does NOT:
 * - Introduce a general-purpose command framework or plugin system.
 * - Contain any DOM or UI logic — that lives in `keyboard-shortcuts-help.ts`.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ShortcutDefinition {
  /** Stable identifier for the action, e.g. 'navigate-next' */
  actionId: string;
  /** Actual `KeyboardEvent.key` values that trigger this shortcut */
  keys: string[];
  /** Human-readable label for display in the help dialog */
  label: string;
  /** Category for grouping in the help dialog, e.g. 'Navigation', 'Mode' */
  category: string;
  /** Context where this shortcut applies */
  context: 'presenter' | 'presentation' | 'both' | 'overview';
  /**
   * Required modifiers. If absent, the shortcut requires NO modifiers (Ctrl/Alt/Meta must be
   * unset). Set to an array like `['Control']` when a modifier is explicitly required.
   */
  modifiers?: string[];
}

// ---------------------------------------------------------------------------
// Registry — the single source of truth for keyboard shortcuts
// ---------------------------------------------------------------------------

export const SHORTCUT_REGISTRY: ShortcutDefinition[] = [
  // Navigation — work in both presenter and presentation modes
  { actionId: 'navigate-next', keys: ['ArrowRight', 'PageDown', ' '], label: 'Next slide', category: 'Navigation', context: 'both' },
  { actionId: 'navigate-previous', keys: ['ArrowLeft', 'PageUp'], label: 'Previous slide', category: 'Navigation', context: 'both' },
  { actionId: 'navigate-next-section', keys: ['ArrowDown'], label: 'Next section', category: 'Navigation', context: 'both' },
  { actionId: 'navigate-previous-section', keys: ['ArrowUp'], label: 'Previous section', category: 'Navigation', context: 'both' },
  { actionId: 'navigate-first', keys: ['Home'], label: 'First section', category: 'Navigation', context: 'both' },
  { actionId: 'navigate-last', keys: ['End'], label: 'Last section', category: 'Navigation', context: 'both' },
  // Mode — actions available in both presenter and presentation modes
  { actionId: 'toggle-mode', keys: ['f', 'F'], label: 'Toggle Presentation Mode', category: 'Mode', context: 'both' },
  { actionId: 'toggle-overview', keys: ['o', 'O'], label: 'Toggle Slide Overview', category: 'Mode', context: 'presenter' },
  { actionId: 'open-audience', keys: ['p', 'P'], label: 'Toggle Audience View', category: 'Mode', context: 'presenter' },
  // Mode — presentation-mode-only actions
  { actionId: 'return-to-presenter', keys: ['Escape'], label: 'Return to Presenter Mode', category: 'Mode', context: 'presentation' },
  // Slide Overview — grid navigation and actions
  { actionId: 'overview-right', keys: ['ArrowRight'], label: 'Move right', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-left', keys: ['ArrowLeft'], label: 'Move left', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-down', keys: ['ArrowDown'], label: 'Move down', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-up', keys: ['ArrowUp'], label: 'Move up', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-page-down', keys: ['PageDown'], label: 'Jump down 3 rows', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-page-up', keys: ['PageUp'], label: 'Jump up 3 rows', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-home', keys: ['Home'], label: 'First thumbnail', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-end', keys: ['End'], label: 'Last thumbnail', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-activate', keys: ['Enter', ' '], label: 'Go to selected slide', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-close', keys: ['Escape'], label: 'Close without navigation', category: 'Slide Overview', context: 'overview' },
  { actionId: 'overview-close-o', keys: ['o', 'O'], label: 'Close overview', category: 'Slide Overview', context: 'overview' },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/**
 * Check if a keyboard event matches a shortcut definition.
 * Returns `false` if Ctrl, Alt, or Meta is pressed and the shortcut does not
 * explicitly require a modifier via the `modifiers` field.
 */
export function matchesShortcut(event: KeyboardEvent, definition: ShortcutDefinition): boolean {
  // If the shortcut requires specific modifiers, check them
  if (definition.modifiers && definition.modifiers.length > 0) {
    const required = new Set(definition.modifiers)
    const actual = new Set<string>()
    if (event.ctrlKey) actual.add('Control')
    if (event.altKey) actual.add('Alt')
    if (event.metaKey) actual.add('Meta')
    // All required modifiers must be present; no extra modifiers allowed
    if (required.size !== actual.size || ![...required].every(m => actual.has(m))) {
      return false
    }
  } else {
    // No modifiers required — reject if any modifier is pressed
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return false
    }
  }

  return definition.keys.includes(event.key);
}

/**
 * Find a shortcut definition by its stable action identifier.
 */
export function findShortcutByActionId(actionId: string): ShortcutDefinition | undefined {
  return SHORTCUT_REGISTRY.find(s => s.actionId === actionId);
}

/**
 * Get all shortcuts applicable to a given context.
 * Includes shortcuts marked 'both' as well as those specific to the context.
 */
export function getShortcutsForContext(context: 'presenter' | 'presentation' | 'overview'): ShortcutDefinition[] {
  return SHORTCUT_REGISTRY.filter(s => s.context === context || s.context === 'both');
}

