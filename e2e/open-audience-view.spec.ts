import { test, expect } from '@playwright/test'

test.describe('Open Audience View (v0.3D.2B)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter')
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

  test('repeated P presses reuse existing window', async ({ page, context }) => {
    // First press — open dialog and confirm
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    const manualItem = page.locator('.spd-placement-item', { hasText: 'Manual placement' })
    await manualItem.click()

    const [firstPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.locator('#spd-btn-open').click(),
    ])
    await firstPage.waitForLoadState()

    // Second press — should open dialog again, but confirming should reuse the window
    await page.keyboard.press('P')
    await expect(page.locator('#start-presentation-dialog')).toBeVisible({ timeout: 5000 })

    await manualItem.click()
    await page.locator('#spd-btn-open').click()

    // Only one audience page should exist
    const pages = context.pages()
    expect(pages.length).toBe(2)

    await firstPage.close()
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

    // Verify the Open Audience View shortcut is listed
    const audienceShortcut = page.locator('.ksh-shortcut', { hasText: 'Open Audience View' })
    await expect(audienceShortcut).toBeVisible()

    // Close the dialog
    await page.keyboard.press('Escape')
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
