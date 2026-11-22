/**
 * Screen Discovery (v0.3D.2B).
 *
 * Discovers available displays using the Window Management API
 * (https://developer.mozilla.org/en-US/docs/Web/API/Window_Management_API).
 *
 * Responsibilities:
 * - Detect window.getScreenDetails() support at runtime.
 * - Request screen information after explicit user interaction.
 * - Validate and filter screen geometry for usability.
 * - Provide a stable ScreenInfo type for downstream consumers.
 *
 * Does NOT:
 * - Hardcode browser names or implement browser-specific allowlists.
 * - Request permissions automatically on page load.
 * - Depend on DOM or UI logic.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Validated screen information suitable for audience view placement.
 */
export interface ScreenInfo {
  /** Browser-provided label (may be empty) */
  label: string
  /** Screen's x-coordinate on the virtual desktop */
  left: number
  /** Screen's y-coordinate on the virtual desktop */
  top: number
  /** Screen width in pixels */
  width: number
  /** Screen height in pixels */
  height: number
  /** True if this is the primary display */
  isPrimary: boolean
}

/**
 * Result of a screen discovery attempt.
 */
export interface ScreenDiscoveryResult {
  /** Whether screen discovery succeeded */
  success: boolean
  /** List of usable screens (empty if discovery failed or no usable screens) */
  screens: ScreenInfo[]
  /** Reason for failure, if any */
  error?: string
}

// ---------------------------------------------------------------------------
// Geometry validation
// ---------------------------------------------------------------------------

/**
 * Validate whether a screen's geometry is usable for placing a window.
 *
 * Accepts zero and negative coordinates (common for multi-monitor setups).
 * Rejects zero/negative dimensions, non-finite values, and obviously invalid geometry.
 */
export function isValidScreenGeometry(
  left: unknown,
  top: unknown,
  width: unknown,
  height: unknown
): boolean {
  // All values must be numbers
  if (
    typeof left !== 'number' ||
    typeof top !== 'number' ||
    typeof width !== 'number' ||
    typeof height !== 'number'
  ) {
    return false
  }

  // Reject non-finite values
  if (
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return false
  }

  // Width and height must be positive — zero or negative dimensions are unusable
  if (width <= 0 || height <= 0) {
    return false
  }

  // Coordinates can be zero or negative (multi-monitor setups)
  return true
}

// ---------------------------------------------------------------------------
// Screen discovery
// ---------------------------------------------------------------------------

/**
 * Check if the Window Management API is available.
 */
export function isScreenDiscoverySupported(): boolean {
  return typeof window !== 'undefined' &&
    typeof (window as any).getScreenDetails === 'function'
}

/**
 * Discover available screens using the Window Management API.
 *
 * Must be called after explicit user interaction (user activation).
 * Returns a result object indicating success/failure and available screens.
 *
 * The permission request is asynchronous and requires user activation.
 * If the user denies permission or the API is unsupported, returns a failed result.
 */
export async function discoverScreens(): Promise<ScreenDiscoveryResult> {
  // Check API support
  if (!isScreenDiscoverySupported()) {
    return {
      success: false,
      screens: [],
      error: 'Window Management API not supported in this browser'
    }
  }

  try {
    // Request screen details — this may prompt the user for permission
    const screenDetails = await (window as any).getScreenDetails()

    // In some browsers, we need to access the screens property
    // which may trigger a permission request
    const allScreens = (screenDetails as any).screens ?? []

    if (!Array.isArray(allScreens)) {
      return {
        success: false,
        screens: [],
        error: 'No screen information available'
      }
    }

    // Filter and validate screens
    const usableScreens: ScreenInfo[] = []

    for (const screen of allScreens) {
      // Validate geometry
      if (!isValidScreenGeometry(
        screen.left ?? screen.x,
        screen.top ?? screen.y,
        screen.width,
        screen.height
      )) {
        continue
      }

      const left = screen.left ?? screen.x ?? 0
      const top = screen.top ?? screen.y ?? 0

      usableScreens.push({
        label: screen.label ?? '',
        left,
        top,
        width: screen.width,
        height: screen.height,
        isPrimary: screen.isPrimary ?? false
      })
    }

    // If no usable screens found, treat as partial failure
    if (usableScreens.length === 0) {
      return {
        success: false,
        screens: [],
        error: 'No usable screens found — displays may have invalid geometry'
      }
    }

    return {
      success: true,
      screens: usableScreens
    }

  } catch (error) {
    // Permission denied or other error
    const message = error instanceof Error ? error.message : String(error)
    return {
      success: false,
      screens: [],
      error: `Screen discovery failed: ${message}`
    }
  }
}

/**
 * Detect the screen that currently hosts the Presenter View window.
 * Uses `window.screenLeft`/`window.screenTop` (standard) and falls back
 * to `window.screenX`/`window.screenY` for broader compatibility.
 * Returns null if the current window position cannot be determined.
 */
export function detectCurrentScreen(): { left: number; top: number } | null {
  if (typeof window === 'undefined') return null

  const left = window.screenLeft ?? window.screenX ?? null
  const top = window.screenTop ?? window.screenY ?? null

  if (left === null || top === null) return null
  if (!Number.isFinite(left) || !Number.isFinite(top)) return null

  return { left, top }
}

/**
 * Check if a discovered screen matches the current window's screen.
 * A screen is considered the current screen if the window's top-left corner
 * falls within the screen's bounds.
 */
export function isCurrentScreen(screen: ScreenInfo, current: { left: number; top: number }): boolean {
  const withinHorizontally = current.left >= screen.left &&
    current.left <= screen.left + screen.width
  const withinVertically = current.top >= screen.top &&
    current.top <= screen.top + screen.height
  return withinHorizontally && withinVertically
}

/**
 * Find the index of the screen that currently hosts the Presenter View window.
 * Returns -1 if the current screen cannot be determined or matched.
 */
export function findCurrentScreenIndex(screens: ScreenInfo[]): number {
  const current = detectCurrentScreen()
  if (!current) {
    return -1
  }
  for (let i = 0; i < screens.length; i++) {
    if (isCurrentScreen(screens[i], current)) {
      return i
    }
  }
  return -1
}

/**
 * Choose a default screen index, preferring a screen different from the
 * one currently hosting Presenter View. Falls back to the first screen
 * if no other screen is available.
 */
export function preferDifferentScreen(screens: ScreenInfo[]): number {
  if (screens.length === 0) return -1

  const currentIdx = findCurrentScreenIndex(screens)

  if (screens.length === 1) {
    // Only one screen — return it regardless of whether it's the current screen
    return 0
  }

  // Multiple screens available — prefer a non-current screen
  if (currentIdx >= 0) {
    // Pick the first screen that is NOT the current one
    // Prefer non-primary first, then any non-current
    const nonCurrentNonPrimary = screens.findIndex((s, i) => i !== currentIdx && !s.isPrimary)
    if (nonCurrentNonPrimary >= 0) return nonCurrentNonPrimary
    const nonCurrent = screens.findIndex((_, i) => i !== currentIdx)
    if (nonCurrent >= 0) return nonCurrent
  }

  // No current screen detected — prefer non-primary, then first
  const nonPrimary = screens.findIndex(s => !s.isPrimary)
  return nonPrimary >= 0 ? nonPrimary : 0
}

/**
 * Format a screen label for display in the UI.
 * Falls back to dimensions if no label is provided.
 */
export function formatScreenLabel(screen: ScreenInfo): string {
  if (screen.label) {
    return screen.label
  }
  return `${screen.width} × ${screen.height}`
}

/**
 * Format a screen description that includes dimensions and primary status.
 */
export function formatScreenDescription(screen: ScreenInfo): string {
  const parts: string[] = []

  if (screen.label) {
    parts.push(screen.label)
  }
  parts.push(`${screen.width} × ${screen.height}`)

  if (screen.isPrimary) {
    parts.push('(Primary)')
  }

  return parts.join(' · ')
}
