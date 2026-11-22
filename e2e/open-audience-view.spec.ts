import { test, expect } from '@playwright/test'

test.describe('Open Audience View', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('toolbar button opens a new Audience View window', async ({ page, context }) => {
    // Click the Open Audience View button and wait for the popup
    const audienceBtn = page.locator('#pv-toolbar-open-audience')
    await expect(audienceBtn).toBeVisible()

    const [newPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      audienceBtn.click(),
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

  test('P key opens a new Audience View window', async ({ page, context }) => {
    const [newPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.keyboard.press('P'),
    ])

    await newPage.waitForSelector('#presentation', { timeout: 10000 })

    const url = newPage.url()
    expect(url).toContain('role=audience')

    await newPage.close()
  })

  test('repeated button clicks do not open additional windows', async ({ page, context }) => {
    const audienceBtn = page.locator('#pv-toolbar-open-audience')

    // First click — opens a new window
    const [firstPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      audienceBtn.click(),
    ])
    await firstPage.waitForLoadState()

    // Second click — should NOT open a new window, just focus the existing one
    await audienceBtn.click()

    // Only one page should have been created (plus the original)
    const pages = context.pages()
    expect(pages.length).toBe(2)

    await firstPage.close()
  })

  test('repeated P presses do not open additional windows', async ({ page, context }) => {
    // First press — opens a new window
    const [firstPage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      page.keyboard.press('P'),
    ])
    await firstPage.waitForLoadState()

    // Second press — should NOT open a new window
    await page.keyboard.press('P')

    const pages = context.pages()
    expect(pages.length).toBe(2)

    await firstPage.close()
  })

  test('popup blocking shows a notification', async ({ page }) => {
    // Simulate popup blocking by making window.open return null
    await page.evaluate(() => {
      window.open = () => null
    })

    const audienceBtn = page.locator('#pv-toolbar-open-audience')

    // Click the button — popup should be blocked
    await audienceBtn.click()

    // A toast notification should appear
    const toast = page.locator('.pv-popup-block-toast')
    await expect(toast).toBeVisible({ timeout: 3000 })

    // Verify the toast has role="alert"
    const role = await toast.getAttribute('role')
    expect(role).toBe('alert')
  })

  test('Ctrl+P does not open Audience View', async ({ page, context }) => {
    // Stub window.open to prevent any popup (and avoid triggering native
    // print dialog in some browsers). The shortcut handler should ignore
    // Ctrl+P because modifiers are suppressed.
    await page.evaluate(() => {
      window.open = () => null
    })

    // Press Ctrl+P — should NOT open a new window
    await page.keyboard.press('Control+p')

    // No new page should have been created
    const pages = context.pages()
    expect(pages.length).toBe(1)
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
    // Open Audience View from Presenter View
    const audienceBtn = page.locator('#pv-toolbar-open-audience')
    await expect(audienceBtn).toBeVisible()

    const [audiencePage] = await Promise.all([
      page.waitForEvent('popup', { timeout: 10000 }),
      audienceBtn.click(),
    ])

    // Wait for Audience View to initialize
    await audiencePage.waitForSelector('#presentation', { timeout: 10000 })

    // Verify Audience View shows slide 1 initially
    const audienceCounter = audiencePage.locator('#status')
    await expect(audienceCounter).toContainText('1 /', { timeout: 5000 })

    // Navigate to next slide in Presenter View via the Next button
    const nextBtn = page.locator('#pv-toolbar-next')
    await nextBtn.click()

    // Verify Audience View updates to slide 2 — use expect timeout instead
    // of fixed wait to wait for the sync message to arrive
    await expect(audienceCounter).toContainText('2 /', { timeout: 5000 })

    // Navigate to next slide again
    await nextBtn.click()
    await expect(audienceCounter).toContainText('3 /', { timeout: 5000 })

    await audiencePage.close()
  })
})
