import { test, expect } from '@playwright/test'

test.describe('Open Audience View (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('toolbar button opens Start Presentation dialog then Audience View', async ({ page, context }) => {
    // Click the Open Audience View button — should open the dialog
    const audienceBtn = page.locator('#pv-toolbar-open-audience')
    await expect(audienceBtn).toBeVisible()

    await audienceBtn.click()

    // Dialog should appear
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Select manual placement and confirm
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    // Click Open Audience View — should open the popup
    const [newPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])

    // Wait for the new page to load and show Audience View
    await newPage.waitForSelector('#presentation', { timeout: 10000 })

    // Verify the new page has the audience role
    const url = newPage.url()
    expect(url).toContain('role=audience')

    // Verify the new page shows Audience View, not Presenter View
    await expect(newPage.locator('#presenter-view')).not.toBeVisible()
    await expect(newPage.locator('#presentation')).toBeVisible()

    await newPage.close()
  })

  test('P key opens Start Presentation dialog', async ({ page }) => {
    // Press P — should open the dialog, not a popup
    await page.keyboard.press('P')

    // Dialog should appear
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Should have the correct title
    const title = page.locator('#spd-title')
    await expect(title).toHaveText('Start Presentation')
  })

  test('P key with manual placement opens Audience View', async ({ page, context }) => {
    // Press P to open dialog
    await page.keyboard.press('P')
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Select manual placement
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    // Confirm — should open popup
    const [newPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])

    await newPage.waitForSelector('#presentation', { timeout: 10000 })

    const url = newPage.url()
    expect(url).toContain('role=audience')

    await newPage.close()
  })

  test('P key toggle lifecycle: open, close, and reopen creates new window', async ({ page, context }) => {
    // Press P → dialog appears
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Confirm → audience window opens
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    const [firstPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])
    await firstPage.waitForSelector('#presentation', { timeout: 10000 })

    // Navigate Presenter View to a non-initial slide (slide 2)
    await page.keyboard.press('ArrowRight')

    // Verify Audience View is synchronized to slide 2
    const firstAudienceCounter = firstPage.locator('#status')
    await expect(firstAudienceCounter).toContainText('2 /', { timeout: 5000 })

    // Press P → audience window closes (toggle off)
    await page.keyboard.press('P')
    // Wait for the popup to close by observing the page close event
    await expect(async () => {
      expect(firstPage.isClosed()).toBe(true)
    }).toPass({ timeout: 3000, intervals: [100] })

    // Press P → dialog appears again (toggle on)
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Confirm → a NEW window is created (the previously closed window is not reused)
    await manualItem.click()
    const [secondPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])
    await secondPage.waitForSelector('#presentation', { timeout: 10000 })

    // Verify the new window is different from the first one
    expect(secondPage.url()).toContain('role=audience')

    // Verify the reopened Audience View displays the same current slide (slide 2)
    const secondAudienceCounter = secondPage.locator('#status')
    await expect(secondAudienceCounter).toContainText('2 /', { timeout: 5000 })

    await secondPage.close()
  })

  test('popup blocking shows a notification', async ({ page }) => {
    // Simulate popup blocking by making window.open return null
    await page.evaluate(() => {
      window.open = () => null
    })

    // Open dialog
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Select manual placement and confirm
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    await page.locator('#spd-btn-open').click()

    // A toast notification should appear
    const toast = page.locator('.pv-popup-block-toast')
    await expect(toast).toBeVisible({ timeout: 3000 })

    // Verify the toast has role="alert"
    const role = await toast.getAttribute('role')
    expect(role).toBe('alert')
  })

  test('Ctrl+P does not open Start Presentation dialog', async ({ page }) => {
    // Press Ctrl+P — should NOT open the dialog
    await page.keyboard.press('Control+p')

    // Dialog should NOT be visible
    const dialog = page.locator('#start-presentation-dialog')
    await expect(dialog).not.toBeVisible()
  })

  test('Audience View shortcut appears in help dialog', async ({ page }) => {
    // Open the help dialog
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })

    // Verify the Toggle Audience View shortcut is listed (matches registry label)
    const audienceShortcut = page.locator('.ksh-shortcut', { hasText: 'Toggle Audience View' })
    await expect(audienceShortcut).toBeVisible()

    // Close the dialog
    await page.keyboard.press('Escape')
  })

  test('visibility toggle in Presenter View syncs to Audience View', async ({ page, context }) => {
    // Open Presenter View and managed Audience View
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    const [audiencePage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])
    await audiencePage.waitForSelector('#presentation', { timeout: 10000 })

    // Verify Audience View shows normal slide initially
    const audienceSlides = audiencePage.locator('#slides')
    const audienceSlideElements = audiencePage.locator('.glimt-slide')
    await expect(audienceSlideElements.first()).toBeVisible({ timeout: 5000 })

    // Click the visibility toggle button in Presenter View to hide the current slide
    const visibilityBtn = page.locator('#pv-toolbar-visibility')
    await expect(visibilityBtn).toBeVisible()
    await visibilityBtn.click()

    // Wait for the Audience View to show blackout — use retrying assertions
    // All .glimt-slide elements should have the hidden attribute
    const firstSlide = audiencePage.locator('.glimt-slide').first()
    await expect(firstSlide).toHaveAttribute('hidden', { timeout: 5000 })

    // The #slides background should be dark (blackout)
    await expect(async () => {
      const slidesBackground = await audienceSlides.evaluate(el => getComputedStyle(el).backgroundColor)
      const rgbMatch = slidesBackground.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
      expect(rgbMatch).not.toBeNull()
      if (rgbMatch) {
        const [_, r, g, b] = rgbMatch.map(Number)
        const brightness = (r + g + b) / 3
        expect(brightness).toBeLessThan(50) // Dark background indicates blackout
      }
    }).toPass({ timeout: 5000, intervals: [200] })

    // Click the visibility toggle button again to restore visibility
    await visibilityBtn.click()

    // Wait for the Audience View to return to normal rendering — use retrying assertions
    // The active slide should be visible (hidden attribute removed) and have is-active class
    await expect(audienceSlideElements.first()).toBeVisible({ timeout: 5000 })
    await expect(audienceSlideElements.first()).toHaveClass(/is-active/, { timeout: 5000 })

    // The #slides background should be light (white)
    await expect(async () => {
      const restoredBackground = await audienceSlides.evaluate(el => getComputedStyle(el).backgroundColor)
      const rgbMatchRestored = restoredBackground.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
      expect(rgbMatchRestored).not.toBeNull()
      if (rgbMatchRestored) {
        const [_, r, g, b] = rgbMatchRestored.map(Number)
        const brightness = (r + g + b) / 3
        expect(brightness).toBeGreaterThan(200) // Light background indicates normal display
      }
    }).toPass({ timeout: 5000, intervals: [200] })

    await audiencePage.close()
  })

  test('navigation in Presenter View syncs to Audience View', async ({ page, context }) => {
    // Open Start Presentation dialog
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    // Select manual placement and confirm
    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    const [audiencePage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])

    // Wait for Audience View to initialize
    await audiencePage.waitForSelector('#presentation', { timeout: 10000 })

    // Verify Audience View shows slide 1 initially
    const audienceCounter = audiencePage.locator('#status')
    await expect(audienceCounter).toContainText('1 /', { timeout: 5000 })

    // Navigate to next slide in Presenter View via the Next button
    const nextBtn = page.locator('#pv-toolbar-next')
    await nextBtn.click()

    // Verify Audience View updates to slide 2
    await expect(audienceCounter).toContainText('2 /', { timeout: 5000 })

    // Navigate to next slide again
    await nextBtn.click()
    await expect(audienceCounter).toContainText('3 /', { timeout: 5000 })

    await audiencePage.close()
  })
})
