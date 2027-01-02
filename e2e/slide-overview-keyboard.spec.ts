import { test, expect } from '@playwright/test'

test.describe('Slide Overview keyboard activation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('clicking visibility button toggles exactly once', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Choose the final root, which has no descendant slides to hide with it.
    const visBtn = page.locator('.so-thumbnail[data-slide-reference="5"] .so-thumbnail-visibility-btn')

    const visibleBefore = await page.evaluate(() => {
      const thumbs = document.querySelectorAll('.so-thumbnail')
      let count = 0
      thumbs.forEach(t => {
        if (!t.classList.contains('so-thumbnail-hidden')) count++
      })
      return count
    })

    // Click the visibility button
    await visBtn.click()
    await page.waitForTimeout(200)

    // Exactly one slide should now be hidden
    const visibleAfter = await page.evaluate(() => {
      const thumbs = document.querySelectorAll('.so-thumbnail')
      let count = 0
      thumbs.forEach(t => {
        if (!t.classList.contains('so-thumbnail-hidden')) count++
      })
      return count
    })
    expect(visibleAfter).toBe(visibleBefore - 1)

    // Overview should still be open
    await expect(page.locator('.so-overlay')).toBeVisible()
  })

  test('visibility button click does not cause double toggle', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const visBtns = page.locator('.so-thumbnail-visibility-btn')
    const visBtn = visBtns.nth(1)

    // Click the visibility button
    await visBtn.click()
    await page.waitForTimeout(200)

    // Slide 2 should be hidden
    const hidden = await page.evaluate(() => {
      const thumb = document.querySelectorAll('.so-thumbnail')[1]
      return thumb?.classList.contains('so-thumbnail-hidden')
    })
    expect(hidden).toBe(true)

    // Click again to restore
    await visBtn.click()
    await page.waitForTimeout(200)

    // Slide 2 should be visible again
    const visible = await page.evaluate(() => {
      const thumb = document.querySelectorAll('.so-thumbnail')[1]
      return !thumb?.classList.contains('so-thumbnail-hidden')
    })
    expect(visible).toBe(true)

    // Overview should still be open
    await expect(page.locator('.so-overlay')).toBeVisible()
  })

  test('Enter on Close button closes without navigation', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Record which thumbnail is highlighted as active before closing
    const activeBefore = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : 0
    })

    const closeBtn = page.locator('.so-close-btn')
    await closeBtn.focus()

    // Press Enter on the Close button
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)

    // Overview should be closed
    await expect(page.locator('.so-overlay')).not.toBeVisible()

    // Reopen the overview and verify the active slide hasn't changed
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const activeAfter = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeAfter).toBe(activeBefore)

    // Close again
    await page.keyboard.press('Escape')
  })

  test('clicking thumbnail navigates exactly once', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Click the thumbnail for slide 3 (index 2)
    const thumbBtns = page.locator('.so-thumbnail-btn')
    await thumbBtns.nth(2).click()
    await page.waitForTimeout(200)

    // Overview should be closed
    await expect(page.locator('.so-overlay')).not.toBeVisible()

    // Reopen the overview and verify the active slide is now slide 3 (index 2)
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const activeAfter = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeAfter).toBe(2)

    // Close
    await page.keyboard.press('Escape')
  })

  test('keyboard interaction does not inadvertently change active slide', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const activeBefore = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : 0
    })

    // Focus the Close button and press Escape
    const closeBtn = page.locator('.so-close-btn')
    await closeBtn.focus()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)

    // Overview should be closed
    await expect(page.locator('.so-overlay')).not.toBeVisible()

    // Reopen and verify active slide hasn't changed
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const activeAfter = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeAfter).toBe(activeBefore)

    // Close
    await page.keyboard.press('Escape')
  })

  test('Enter on visibility button toggles exactly once via native activation', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Navigate to a slide that is not the first one, so we can hide it safely
    // and the active slide won't change
    const visBtns = page.locator('.so-thumbnail-visibility-btn')
    const visBtn = visBtns.nth(1)

    // Focus the visibility button and press Enter via real browser keyboard
    await visBtn.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)

    // Slide 2 should be hidden (exactly one toggle)
    const hidden = await page.evaluate(() => {
      const thumb = document.querySelectorAll('.so-thumbnail')[1]
      return thumb?.classList.contains('so-thumbnail-hidden')
    })
    expect(hidden).toBe(true)

    // Overview should still be open
    await expect(page.locator('.so-overlay')).toBeVisible()

    // Active slide should not have changed
    const activeIndex = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeIndex).toBe(0)

    // Close
    await page.keyboard.press('Escape')
  })

  test('Space on visibility button toggles exactly once via native activation', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const visBtns = page.locator('.so-thumbnail-visibility-btn')
    const visBtn = visBtns.nth(1)

    // Focus the visibility button and press Space via real browser keyboard
    await visBtn.focus()
    await page.keyboard.press('Space')
    await page.waitForTimeout(200)

    // Slide 2 should be hidden (exactly one toggle)
    const hidden = await page.evaluate(() => {
      const thumb = document.querySelectorAll('.so-thumbnail')[1]
      return thumb?.classList.contains('so-thumbnail-hidden')
    })
    expect(hidden).toBe(true)

    // Overview should still be open
    await expect(page.locator('.so-overlay')).toBeVisible()

    // Active slide should not have changed
    const activeIndex = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeIndex).toBe(0)

    // Close
    await page.keyboard.press('Escape')
  })

  test('Space on Close button closes without navigation', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Record which thumbnail is highlighted as active before closing
    const activeBefore = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : 0
    })

    const closeBtn = page.locator('.so-close-btn')
    await closeBtn.focus()

    // Press Space on the Close button
    await page.keyboard.press('Space')
    await page.waitForTimeout(200)

    // Overview should be closed
    await expect(page.locator('.so-overlay')).not.toBeVisible()

    // Reopen the overview and verify the active slide hasn't changed
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const activeAfter = await page.evaluate(() => {
      const active = document.querySelector('.so-thumbnail-active')
      return active ? parseInt(active.dataset.slideIndex || '0', 10) : -1
    })
    expect(activeAfter).toBe(activeBefore)

    // Close again
    await page.keyboard.press('Escape')
  })
})
