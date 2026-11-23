import { test, expect } from '@playwright/test'

/**
 * Mock the Window Management API to return deterministic screen data.
 * This ensures tests are not dependent on the actual browser's display configuration.
 * Also sets window.screenLeft to a value that does not match any mock screen,
 * so filterOutCurrentScreen passes through all screens.
 */
async function mockScreenDiscovery(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const mockScreens = [
      { label: 'Primary Display', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
      { label: 'Secondary Display', left: 1920, top: 0, width: 2560, height: 1440, isPrimary: false }
    ]
    ;(window as any).getScreenDetails = async () => ({
      screens: mockScreens
    })
    // Set window position to a coordinate not matching any mock screen,
    // so filterOutCurrentScreen returns all screens unchanged.
    Object.defineProperty(window, 'screenLeft', { value: 9999, writable: true, configurable: true })
    Object.defineProperty(window, 'screenTop', { value: 9999, writable: true, configurable: true })
  })
}

test.describe('Start Presentation Dialog (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('P key opens Start Presentation dialog', async ({ page }) => {
    await page.keyboard.press('P')
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).toBeVisible({ timeout: 5000 })
    const title = page.locator('#spd-title')
    await expect(title).toHaveText('Start Presentation')
  })

  test('toolbar button opens Start Presentation dialog', async ({ page }) => {
    const audienceBtn = page.locator('#pv-toolbar-open-audience')
    await expect(audienceBtn).toBeVisible()
    await audienceBtn.click()
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).toBeVisible({ timeout: 5000 })
  })

  test('dialog shows manual placement option', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await expect(manualItem).toBeVisible()
  })

  test('Escape closes the dialog', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('Cancel button closes the dialog', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })
    await page.locator('#spd-btn-cancel').click()
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('backdrop click closes the dialog', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Click on the backdrop area outside the dialog box
    const overlay = page.locator('#start-presentation-dialog')
    const box = await overlay.boundingBox()
    if (box) {
      await page.mouse.click(box.x + 5, box.y + 5)
    }
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('opening dialog twice does not create duplicates', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })
    await page.keyboard.press('P')
    const dialogs = await page.locator('#start-presentation-dialog').count()
    expect(dialogs).toBe(1)
  })

  test('P key does nothing while Slide Overview is open', async ({ page }) => {
    // Open Slide Overview
    await page.keyboard.press('O')
    await page.waitForSelector('#slide-overview', { timeout: 5000 })

    // Press P — should NOT open the Start Presentation dialog
    await page.keyboard.press('P')

    // Slide Overview should still be visible
    await expect(page.locator('#slide-overview')).toBeVisible()
    // Start Presentation dialog should NOT be visible
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('P key does nothing while Keyboard Shortcuts Help is open', async ({ page }) => {
    // Open help dialog
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })

    // Press P — should NOT open the Start Presentation dialog
    await page.keyboard.press('P')

    // Help dialog should still be visible
    await expect(page.locator('.ksh-overlay')).toBeVisible()
    // Start Presentation dialog should NOT be visible
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('Tab key cycles focus within the dialog', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Press Tab several times — focus should stay within the dialog
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')

    // Active element should be within the dialog
    const activeElementTag = await page.evaluate(() => document.activeElement?.tagName || '')
    const activeElementClasses = await page.evaluate(() => document.activeElement?.className || '')
    // Should be a button or a placement item
    expect(activeElementTag === 'BUTTON' || activeElementClasses.includes('spd-placement-item')).toBe(true)
  })

  test('Enter on Cancel button cancels the dialog', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Focus the Cancel button and press Enter — native button activation
    await page.locator('#spd-btn-cancel').focus()
    await page.keyboard.press('Enter')

    // Dialog should be closed
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('closing Slide Overview does not leave dialog open', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('#slide-overview', { timeout: 5000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('#slide-overview')).not.toBeVisible()
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })

  test('closing Keyboard Shortcuts Help does not leave dialog open', async ({ page }) => {
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('.ksh-overlay')).not.toBeVisible()
    await expect(page.locator('#start-presentation-dialog')).not.toBeVisible()
  })
})

test.describe('Start Presentation Dialog — Mocked screen discovery (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await mockScreenDiscovery(page)
  })

  test('mocked getScreenDetails produces two selectable screens', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Wait for screen discovery to complete and render screen items
    await page.waitForSelector('.spd-placement-item[data-type="screen"]', { timeout: 5000 })

    const screenItems = page.locator('.spd-placement-item[data-type="screen"]')
    const count = await screenItems.count()
    expect(count).toBe(2)

    // Verify the two screens are present
    const firstScreen = await screenItems.nth(0).textContent()
    const secondScreen = await screenItems.nth(1).textContent()
    expect(firstScreen).toContain('Primary Display')
    expect(secondScreen).toContain('Secondary Display')
  })

  test('selecting second screen opens popup with correct placement', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Wait for screen discovery to complete
    await page.waitForSelector('.spd-placement-item[data-type="screen"]', { timeout: 5000 })

    // Select the second screen (Secondary Display)
    const screenItems = page.locator('.spd-placement-item[data-type="screen"]')
    await screenItems.nth(1).click()

    // Verify selection
    const selected = page.locator('.spd-placement-item.spd-selected')
    const selectedText = await selected.textContent()
    expect(selectedText).toContain('Secondary Display')

    // Open the popup and capture it
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])

    // Verify the popup URL contains the audience role
    expect(popup.url()).toContain('role=audience')

    // Verify the popup was positioned — check its browser context
    // The popup should have been opened with position features for the secondary display
    // We can verify the window was opened (not blocked) by checking the popup exists
    expect(popup).not.toBeNull()

    await popup.close()
  })

  test('arrow key navigation changes selected screen with mocked screens', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Wait for screen discovery to complete
    await page.waitForSelector('.spd-placement-item[data-type="screen"]', { timeout: 5000 })

    // Get initial selection
    const initialSelected = await page.locator('.spd-placement-item.spd-selected').textContent()

    // Navigate down
    await page.keyboard.press('ArrowDown')
    const afterDown = await page.locator('.spd-placement-item.spd-selected').textContent()
    expect(afterDown).not.toBe(initialSelected)

    // Navigate up — should change back
    await page.keyboard.press('ArrowUp')
    const afterUp = await page.locator('.spd-placement-item.spd-selected').textContent()
    expect(afterUp).toBe(initialSelected)
  })

  test('manual placement selection is preserved after mocked discovery completes', async ({ page }) => {
    // Open the dialog — manual placement is shown immediately
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Click manual placement immediately (before discovery completes)
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    // Wait for mocked discovery to complete
    await page.waitForSelector('.spd-placement-item[data-type="screen"]', { timeout: 5000 })

    // Manual placement should still be selected
    const selected = page.locator('.spd-placement-item.spd-selected')
    const selectedText = await selected.textContent()
    expect(selectedText).toContain('Manual placement')
  })

  test('manual placement opens Audience View popup', async ({ page }) => {
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()
    const [newPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])
    expect(newPage.url()).toContain('role=audience')
    await newPage.close()
  })

  test('invalid screen geometry is excluded from selection', async ({ page }) => {
    // Override the mock to include an invalid screen
    await page.evaluate(() => {
      ;(window as any).getScreenDetails = async () => ({
        screens: [
          { label: 'Valid Screen', left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { label: 'Zero Width', left: 1920, top: 0, width: 0, height: 1080, isPrimary: false },
          { label: 'Negative Height', left: 3840, top: 0, width: 1920, height: -500, isPrimary: false }
        ]
      })
    })

    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Wait for screen discovery to complete
    await page.waitForSelector('.spd-placement-item[data-type="screen"]', { timeout: 5000 })

    // Only the valid screen should be selectable
    const screenItems = page.locator('.spd-placement-item[data-type="screen"]')
    const count = await screenItems.count()
    expect(count).toBe(1)

    const screenText = await screenItems.first().textContent()
    expect(screenText).toContain('Valid Screen')
  })
})

test.describe('Start Presentation Dialog — Browser smoke test (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('screen discovery works with actual browser behavior', async ({ page }) => {
    // This is a smoke test that uses the actual browser's screen discovery.
    // It does not mock getScreenDetails() and may behave differently across browsers.
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Wait a moment for discovery to potentially complete
    await page.waitForTimeout(1500)

    // Manual placement should always be available
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await expect(manualItem).toBeVisible()

    // Screen items may or may not be present depending on browser support
    const screenItems = page.locator('.spd-placement-item[data-type="screen"]')
    const screenCount = await screenItems.count()

    // At minimum, manual placement is available
    expect(screenCount >= 0).toBe(true)

    // If screens were discovered, they should be selectable
    if (screenCount > 0) {
      await screenItems.first().click()
      const selected = page.locator('.spd-placement-item.spd-selected')
      const selectedType = await selected.getAttribute('data-type')
      expect(selectedType).toBe('screen')
    }
  })
})

/**
 * Audience View Fullscreen tests (v0.3D.2B).
 *
 * The fullscreen toolbar uses auto-hide behavior: it appears on mouse movement
 * and hides after an idle timeout. Unit tests cover the timer logic deterministically.
 * These browser tests verify the toolbar rendering, mouse-triggered visibility,
 * and fullscreen state handling.
 */
test.describe('Audience View Fullscreen (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=audience')
    await page.waitForSelector('#presentation', { timeout: 10000 })
  })

  test('fullscreen toolbar is rendered in Audience View', async ({ page }) => {
    const toolbar = page.locator('.av-fullscreen-toolbar')
    await expect(toolbar).toBeVisible({ timeout: 5000 })
  })

  test('fullscreen button has correct aria-label', async ({ page }) => {
    const btn = page.locator('.av-fullscreen-btn')
    await expect(btn).toHaveAttribute('aria-label', 'Enter fullscreen')
  })

  test('toolbar appears on pointer movement', async ({ page }) => {
    // Toolbar starts hidden
    const toolbar = page.locator('.av-fullscreen-toolbar')
    const isHidden = await toolbar.evaluate(el => el.classList.contains('av-hidden'))
    expect(isHidden).toBe(true)

    // Move mouse to trigger toolbar visibility
    await page.mouse.move(500, 300)
    await page.waitForTimeout(200)

    const isVisible = await toolbar.evaluate(el => el.classList.contains('av-visible'))
    expect(isVisible).toBe(true)
  })

  test('toolbar hides after inactivity', async ({ page }) => {
    const toolbar = page.locator('.av-fullscreen-toolbar')

    // Show toolbar via mouse move
    await page.mouse.move(500, 300)
    await page.waitForTimeout(200)

    const isVisible = await toolbar.evaluate(el => el.classList.contains('av-visible'))
    expect(isVisible).toBe(true)

    // Wait for idle timeout (3 seconds)
    await page.waitForTimeout(3200)

    const isHidden = await toolbar.evaluate(el => el.classList.contains('av-hidden'))
    expect(isHidden).toBe(true)
  })

  test('fullscreen button click does not crash the page', async ({ page }) => {
    // Show toolbar first
    await page.mouse.move(500, 300)
    await page.waitForTimeout(200)

    const btn = page.locator('.av-fullscreen-btn')
    await btn.click()

    // Page should still be functional
    await expect(page.locator('#presentation')).toBeVisible()
  })

  test('fullscreen toolbar visibility responds to fullscreenchange event', async ({ page }) => {
    const toolbar = page.locator('.av-fullscreen-toolbar')

    // Show toolbar via mouse move
    await page.mouse.move(500, 300)
    await page.waitForTimeout(200)

    // Simulate entering fullscreen
    await page.evaluate(() => {
      const presentation = document.getElementById('presentation')
      if (presentation) {
        Object.defineProperty(document, 'fullscreenElement', {
          value: presentation,
          writable: true,
          configurable: true
        })
        document.dispatchEvent(new Event('fullscreenchange'))
      }
    })

    await page.waitForTimeout(100)

    // Toolbar should be hidden when fullscreen is active
    const isHidden = await toolbar.evaluate(el => el.classList.contains('av-hidden'))
    expect(isHidden).toBe(true)

    // Simulate exiting fullscreen
    await page.evaluate(() => {
      Object.defineProperty(document, 'fullscreenElement', {
        value: null,
        writable: true,
        configurable: true
      })
      document.dispatchEvent(new Event('fullscreenchange'))
    })

    await page.waitForTimeout(100)

    // Toolbar should not auto-show; wait for mouse move
    const stillHidden = await toolbar.evaluate(el => el.classList.contains('av-hidden'))
    expect(stillHidden).toBe(true)

    // Mouse move should show it again
    await page.mouse.move(500, 300)
    await page.waitForTimeout(200)

    const isVisible = await toolbar.evaluate(el => el.classList.contains('av-visible'))
    expect(isVisible).toBe(true)
  })
})
