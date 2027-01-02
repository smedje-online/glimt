import { test, expect } from '@playwright/test'

test.describe('Keyboard Shortcuts Help', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('open help via ? button and verify shortcuts are displayed', async ({ page }) => {
    // Click the ? help button in the header
    const helpBtn = page.locator('#pv-header-help')
    await expect(helpBtn).toBeVisible()
    await helpBtn.click()

    // Wait for the help dialog to appear
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })
    await expect(page.locator('.ksh-dialog')).toBeVisible()

    // Verify shortcut groups are displayed
    const groupsCount = await page.locator('.ksh-group').count()
    expect(groupsCount).toBeGreaterThan(0)

    // Verify Navigation group exists
    const navGroup = page.locator('.ksh-group-title', { hasText: 'Navigation' })
    await expect(navGroup).toBeVisible()

    // Verify Mode group exists
    const modeGroup = page.locator('.ksh-group-title', { hasText: 'Mode' })
    await expect(modeGroup).toBeVisible()

    // Verify Slide Overview group exists
    const overviewGroup = page.locator('.ksh-group-title', { hasText: 'Slide Overview' })
    await expect(overviewGroup).toBeVisible()

    // Verify individual shortcut items are present
    const shortcutsCount = await page.locator('.ksh-shortcut').count()
    expect(shortcutsCount).toBeGreaterThan(0)

    // Close the dialog
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    await expect(page.locator('.ksh-overlay')).not.toBeVisible()
  })

  test('ArrowRight while help is open does not change active slide', async ({ page }) => {
    // Record the current active slide
    const activeBefore = await page.evaluate(() => {
      const pv = document.getElementById('presenter-view')
      const progressText = pv?.querySelector('.pv-progress-text')
      return progressText?.textContent ?? '0 / 0'
    })

    // Open the help dialog
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })

    // Press ArrowRight — should NOT navigate
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(200)

    // Verify the active slide has not changed
    const activeAfter = await page.evaluate(() => {
      const pv = document.getElementById('presenter-view')
      const progressText = pv?.querySelector('.pv-progress-text')
      return progressText?.textContent ?? '0 / 0'
    })
    expect(activeAfter).toBe(activeBefore)

    // Close the dialog
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  })

  test('Escape closes help and restores focus to help button', async ({ page }) => {
    const helpBtn = page.locator('#pv-header-help')

    // Focus the help button, then click to open the dialog
    await helpBtn.focus()
    await helpBtn.click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })

    // Press Escape to close
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)

    // Verify the dialog is closed
    await expect(page.locator('.ksh-overlay')).not.toBeVisible()

    // Verify focus is restored to the help button
    const focusedId = await page.evaluate(() => {
      const active = document.activeElement
      return active?.id ?? ''
    })
    expect(focusedId).toBe('pv-header-help')
  })

  test('O opens Slide Overview after help is closed', async ({ page }) => {
    // Open and close help dialog
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)

    // Press O to open Slide Overview
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })
    await expect(page.locator('.so-overlay')).toBeVisible()

    // Verify overview thumbnails are present
    const thumbnailsCount = await page.locator('.so-thumbnail').count()
    expect(thumbnailsCount).toBeGreaterThan(0)

    // Close overview
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  })

  test('Ctrl+O does not trigger Slide Overview', async ({ page }) => {
    // Press Ctrl+O — should NOT open the overview
    await page.keyboard.press('Control+o')
    await page.waitForTimeout(300)

    // Overview should NOT be visible
    await expect(page.locator('.so-overlay')).not.toBeVisible()
  })

  test('help dialog is unavailable in Audience View', async ({ page }) => {
    await page.goto('/?role=audience&plain')
    await page.waitForSelector('#presentation', { timeout: 10000 })

    // The help button should not exist in Audience View
    const helpBtn = page.locator('#pv-header-help')
    await expect(helpBtn).not.toBeVisible()

    // The presenter view should not exist
    const presenterView = page.locator('#presenter-view')
    await expect(presenterView).not.toBeVisible()
  })

  test('shortcut descriptions align to the same column within a list', async ({ page }) => {
    // Open the help dialog
    await page.locator('#pv-header-help').click()
    await page.waitForSelector('.ksh-overlay', { timeout: 5000 })

    // For each shortcut list, verify all .ksh-label elements share the same left position
    const lists = page.locator('.ksh-shortcut-list')
    const listsCount = await lists.count()
    expect(listsCount).toBeGreaterThan(0)

    for (let i = 0; i < listsCount; i++) {
      const list = lists.nth(i)
      const labels = list.locator('.ksh-label')
      const labelCount = await labels.count()

      // Skip lists with fewer than 2 items — nothing to compare
      if (labelCount < 2) continue

      // Collect the left edge of each label's bounding box
      const leftPositions = await labels.evaluateAll(
        (elements) => elements.map(el => el.getBoundingClientRect().left)
      )

      // All left positions should be equal (within 1px tolerance for sub-pixel rendering)
      const firstLeft = leftPositions[0]
      for (let j = 1; j < leftPositions.length; j++) {
        expect(leftPositions[j]).toBeCloseTo(firstLeft, 0)
      }
    }

    // Close the dialog
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  })
})
