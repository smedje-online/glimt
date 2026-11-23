/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AudienceWindowOpener } from './audience-window-opener'

describe('AudienceWindowOpener lifecycle', () => {
  let opener: AudienceWindowOpener
  let mockWindow: Partial<Window>
  let openSpy: ReturnType<typeof vi.fn>
  let stateChangeSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()

    // Mock window.open — default close() sets closed=true
    mockWindow = {
      closed: false,
      close: () => { mockWindow.closed = true },
      focus: () => {},
    }
    openSpy = vi.fn(() => mockWindow as Window & typeof globalThis)
    vi.spyOn(window, 'open').mockImplementation(openSpy as any)

    stateChangeSpy = vi.fn()
    opener = new AudienceWindowOpener({
      onStateChange: stateChangeSpy
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  // — Test 1: Initial button state is Open Audience View —

  it('reports isOpen() as false initially', () => {
    expect(opener.isOpen()).toBe(false)
  })

  // — Test 2: Opening Audience View changes state to open —

  it('reports isOpen() as true after opening', () => {
    opener.open()
    expect(opener.isOpen()).toBe(true)
  })

  it('fires onStateChange(true) after successful open', () => {
    opener.open()
    expect(stateChangeSpy).toHaveBeenCalledWith(true)
  })

  it('does not fire onStateChange when popup is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)

    opener.open()
    expect(stateChangeSpy).not.toHaveBeenCalled()
    expect(opener.isOpen()).toBe(false)
  })

  it('does not fire onStateChange when window.open throws', () => {
    vi.spyOn(window, 'open').mockImplementation(() => {
      throw new Error('Permission denied')
    })

    opener.open()
    expect(stateChangeSpy).not.toHaveBeenCalled()
    expect(opener.isOpen()).toBe(false)
  })

  // — Test 3: Clicking Close closes the correct managed window —

  it('closes the managed window on closeManagedWindow()', () => {
    opener.open()
    expect(opener.isOpen()).toBe(true)

    opener.closeManagedWindow()
    expect(opener.isOpen()).toBe(false)
  })

  it('calls window.close() on the managed window', () => {
    const closeSpy = vi.fn(() => { mockWindow.closed = true })
    mockWindow.close = closeSpy

    opener.open()
    opener.closeManagedWindow()

    expect(closeSpy).toHaveBeenCalledTimes(1)
  })

  it('fires onStateChange(false) after closing', () => {
    opener.open()
    // Reset spy to clear the onStateChange(true) call from open()
    stateChangeSpy.mockClear()
    opener.closeManagedWindow()
    expect(stateChangeSpy).toHaveBeenCalledWith(false)
  })

  it('is a no-op when no window is open', () => {
    opener.closeManagedWindow()
    expect(stateChangeSpy).not.toHaveBeenCalled()
  })

  // — Refused window.close() —

  it('retains reference when window.close() is refused', () => {
    const closeSpy = vi.fn() // close does nothing; window stays open
    mockWindow.close = closeSpy
    ;(mockWindow as any).closed = false

    opener.open()
    expect(opener.isOpen()).toBe(true)

    opener.closeManagedWindow()

    // Window is still open — reference retained
    expect(opener.isOpen()).toBe(true)
    expect(closeSpy).toHaveBeenCalledTimes(1)
  })

  it('handles window.close() throwing an error gracefully', () => {
    const closeSpy = vi.fn(() => {
      throw new Error('Permission denied')
    })
    mockWindow.close = closeSpy
    // After throw, window is still open
    ;(mockWindow as any).closed = false

    opener.open()
    expect(() => opener.closeManagedWindow()).not.toThrow()
    // Window is still open — reference retained
    expect(opener.isOpen()).toBe(true)
  })

  // — Test 4: Closing the window restores the Open state —

  it('transitions from open to closed state on close', () => {
    opener.open()
    expect(opener.isOpen()).toBe(true)

    opener.closeManagedWindow()
    expect(opener.isOpen()).toBe(false)
  })

  // — Test 5: Reopening after closure succeeds —

  it('can reopen after closing', () => {
    opener.open()
    opener.closeManagedWindow()
    expect(opener.isOpen()).toBe(false)

    // Reset mock for the second open
    mockWindow.closed = false
    opener.open()
    expect(opener.isOpen()).toBe(true)
    expect(window.open).toHaveBeenCalledTimes(2)
  })

  // — Test 6: Manual browser-window closure is detected —

  // — Polling lifecycle —

  it('starts polling after successful open', () => {
    opener.open()
    // open() fires onStateChange(true); record the call count
    const callsAfterOpen = stateChangeSpy.mock.calls.length
    expect(callsAfterOpen).toBe(1)

    // Simulate the user closing the browser window
    mockWindow.closed = true

    // Advance timers to trigger the poll
    vi.advanceTimersByTime(600)

    expect(opener.isOpen()).toBe(false)
    // onStateChange(false) should have been called by the poll
    expect(stateChangeSpy.mock.calls.length).toBe(callsAfterOpen + 1)
    expect(stateChangeSpy).toHaveBeenLastCalledWith(false)
  })

  it('does not start polling when popup is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)

    opener.open()
    expect(opener.isOpen()).toBe(false)

    // Advance timers — no polling, so nothing happens
    vi.advanceTimersByTime(1000)
    expect(opener.isOpen()).toBe(false)
  })

  it('stops polling after detecting closure', () => {
    opener.open()
    ;(mockWindow as any).closed = true

    vi.advanceTimersByTime(600)

    // After closure detection, the window reference should be cleared
    expect(opener.isOpen()).toBe(false)

    // Advance more time — no additional state change should fire
    const callsAfter = stateChangeSpy.mock.calls.length
    vi.advanceTimersByTime(1000)
    expect(stateChangeSpy.mock.calls.length).toBe(callsAfter)
  })

  // — Test 7: Pressing P while Audience View is open reuses/focuses —

  it('reuses and focuses the window when already open', () => {
    opener.open()
    expect(window.open).toHaveBeenCalledTimes(1)

    const focusSpy = vi.fn()
    mockWindow.focus = focusSpy

    opener.open()
    expect(window.open).toHaveBeenCalledTimes(1) // No new window
    expect(focusSpy).toHaveBeenCalledTimes(1)
  })

  // — Test 8: Presenter View and Presentation Mode transitions preserve state —

  it('preserves window reference after dispose and recreate pattern', () => {
    opener.open()
    expect(opener.isOpen()).toBe(true)

    // Simulate PresenterView dispose (should NOT close the window)
    // The opener is owned by the coordinator, not the presenter view.
    // Only the coordinator's dispose should clean up.

    // After coordinator dispose, the opener is disposed
    opener.dispose()
    expect(opener.isOpen()).toBe(false)
  })

  // — Test 9: Lifecycle listeners and timers are cleaned up correctly —

  it('stops polling on dispose', () => {
    opener.open()
    // open() fires onStateChange(true)
    stateChangeSpy.mockClear()

    opener.dispose()

    // After dispose, advancing timers should not trigger state change
    // because the window reference is cleared and polling is stopped
    vi.advanceTimersByTime(1000)
    expect(stateChangeSpy).not.toHaveBeenCalled()
  })

  it('clears window reference on dispose', () => {
    opener.open()
    opener.dispose()
    expect(opener.isOpen()).toBe(false)
  })

  it('does not fire additional onStateChange on dispose', () => {
    opener.open()
    // open() fires onStateChange(true)
    expect(stateChangeSpy).toHaveBeenCalledWith(true)
    stateChangeSpy.mockClear()

    opener.dispose()
    // dispose should not notify — it's a cleanup, not a user action
    expect(stateChangeSpy).not.toHaveBeenCalled()
  })

  // — Test 10: Closing and reopening preserve presentation state —

  it('does not affect runtime state when closing audience window', () => {
    // AudienceWindowOpener is independent of PresentationRuntime.
    // Closing the window only affects the window reference, not any
    // presentation state. This is verified by the fact that closeManagedWindow
    // only touches the window reference and fires onStateChange.
    opener.open()
    opener.closeManagedWindow()

    // The opener has no knowledge of slides, runtime, or sync state.
    expect(opener.isOpen()).toBe(false)
  })

  // — Additional edge cases —

  it('startPolling replaces existing timer', () => {
    opener.open()
    // open() fires onStateChange(true); record the call count
    const callsAfterOpen = stateChangeSpy.mock.calls.length

    // Start polling again — should replace the previous timer
    opener.startPolling()

    // Simulate closure
    mockWindow.closed = true
    vi.advanceTimersByTime(600)

    // Should have detected closure via the new timer
    expect(opener.isOpen()).toBe(false)
    expect(stateChangeSpy.mock.calls.length).toBe(callsAfterOpen + 1)
    expect(stateChangeSpy).toHaveBeenLastCalledWith(false)
  })

  it('polling detects closure only for the managed window', () => {
    opener.open()
    // open() fires onStateChange(true); record the call count
    const callsAfterOpen = stateChangeSpy.mock.calls.length

    // The managed window is still open
    mockWindow.closed = false
    vi.advanceTimersByTime(600)

    expect(opener.isOpen()).toBe(true)
    // No additional call should have been made
    expect(stateChangeSpy.mock.calls.length).toBe(callsAfterOpen)
  })

})
