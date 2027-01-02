import { test, expect } from '@playwright/test'

test.describe('Slide Overview thumbnail layout', () => {
  test.beforeEach(async ({ page }) => {
    // The app uses a hardcoded demo markdown file (~29 slides with --- separators).
    // Navigate to presenter view and wait for it to load.
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
  })

  test('thumbnails maintain approximately 16:9 aspect ratio', async ({ page }) => {
    // Open the Slide Overview by pressing O
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Measure the thumbnail button (the 16:9 preview area), not the <li> wrapper
    // which also contains the badge below.
    const buttons = await page.locator('.so-thumbnail-btn').all()
    expect(buttons.length).toBeGreaterThan(0)

    const ratios: number[] = []
    for (const btn of buttons) {
      const box = await btn.boundingBox()
      if (box && box.width > 0 && box.height > 0) {
        ratios.push(box.width / box.height)
      }
    }

    // 16:9 ratio is approximately 1.778
    const expectedRatio = 16 / 9
    for (const ratio of ratios) {
      expect(ratio).toBeCloseTo(expectedRatio, 1)
    }
  })

  test('multiple rows have consistent heights', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const thumbnails = await page.locator('.so-thumbnail').all()
    const heights: number[] = []

    for (const thumb of thumbnails) {
      const box = await thumb.boundingBox()
      if (box) {
        heights.push(box.height)
      }
    }

    // All thumbnails should have approximately the same height.
    // In a flex-wrap layout, the last row may have fewer items that stretch
    // wider (and thus taller via aspect-ratio), so allow a modest tolerance.
    const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length
    for (const h of heights) {
      expect(Math.abs(h - avgHeight)).toBeLessThan(20)
    }
  })

  test('thumbnails do not overlap vertically', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const thumbnails = await page.locator('.so-thumbnail').all()
    const boxes = []

    for (const thumb of thumbnails) {
      const box = await thumb.boundingBox()
      if (box) {
        boxes.push(box)
      }
    }

    // Check no two thumbnails have significant overlap.
    // Allow a small tolerance (2px) for sub-pixel rendering differences.
    const tolerance = 2
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        const horizontalOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
        const verticalOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
        const overlapArea = horizontalOverlap * verticalOverlap
        expect(overlapArea).toBeLessThanOrEqual(tolerance * tolerance)
      }
    }
  })

  test('overview scrolls when presenting many slides', async ({ page }) => {
    // Use a smaller viewport than the default (1280x720) so the ~29 slides
    // definitely don't all fit in view. Set it before navigation so the page
    // renders at the reduced size from the start.
    await page.setViewportSize({ width: 1280, height: 540 })
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const grid = page.locator('.so-grid')
    const scrollHeight = await grid.evaluate(el => el.scrollHeight)
    const clientHeight = await grid.evaluate(el => el.clientHeight)

    // The demo has ~29 slides — at a reduced viewport height, the grid content
    // must exceed the visible area. With proper 16:9 thumbnails and badges below,
    // each row is tall enough that the total content exceeds the viewport.
    expect(scrollHeight).toBeGreaterThan(clientHeight)
    // There should be meaningful scrollable content beyond the visible area
    // (at least one full row of thumbnails worth of scrolling).
    expect(scrollHeight - clientHeight).toBeGreaterThan(100)
  })

  test('resizing window preserves thumbnail dimensions', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Resize the window
    await page.setViewportSize({ width: 1400, height: 900 })
    await page.waitForTimeout(500) // Wait for ResizeObserver to trigger

    // Measure the thumbnail button (the 16:9 preview area), not the <li> wrapper
    const buttons = await page.locator('.so-thumbnail-btn').all()
    const expectedRatio = 16 / 9

    for (const btn of buttons) {
      const box = await btn.boundingBox()
      if (box && box.width > 0 && box.height > 0) {
        const ratio = box.width / box.height
        expect(ratio).toBeCloseTo(expectedRatio, 1)
      }
    }
  })

  test('thumbnail text alignment preserves original slide alignment', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    // Get all thumbnail content divs and check their computed text-align
    const contents = await page.locator('.so-thumbnail-content').all()
    expect(contents.length).toBeGreaterThan(0)

    for (const content of contents) {
      const textAlign = await content.evaluate(el => getComputedStyle(el).textAlign)
      // The CSS sets text-align: start on .so-thumbnail-content. In Chromium,
      // getComputedStyle returns 'start' (not resolved to 'left'). This ensures
      // the button's default text-align: center does not override the original
      // slide alignment.
      expect(['start', 'left']).toContain(textAlign)
    }

    // Also verify the button's text-align is reset to start
    const buttons = await page.locator('.so-thumbnail-btn').all()
    for (const btn of buttons) {
      const textAlign = await btn.evaluate(el => getComputedStyle(el).textAlign)
      expect(['start', 'left']).toContain(textAlign)
    }
  })

  test('slide number badges are positioned below thumbnails', async ({ page }) => {
    await page.keyboard.press('O')
    await page.waitForSelector('.so-overlay', { timeout: 5000 })

    const thumbnails = await page.locator('.so-thumbnail').all()
    expect(thumbnails.length).toBeGreaterThan(0)

    for (const thumb of thumbnails) {
      // Each thumbnail (<li>) should contain a button and a badge as siblings
      const button = thumb.locator('.so-thumbnail-btn')
      const badge = thumb.locator('.so-thumbnail-badge')

      expect(await button.count()).toBe(1)
      expect(await badge.count()).toBe(1)

      // The badge should be a direct child of the <li>, not inside the button
      const badgeIsInsideButton = await thumb.evaluate(el => {
        const badge = el.querySelector('.so-thumbnail-badge')
        const btn = el.querySelector('.so-thumbnail-btn')
        return badge && btn && btn.contains(badge)
      })
      expect(badgeIsInsideButton).toBe(false)

      // The badge should be below the button (higher Y coordinate)
      const buttonBox = await button.boundingBox()
      const badgeBox = await badge.boundingBox()
      if (buttonBox && badgeBox) {
        expect(badgeBox.y).toBeGreaterThan(buttonBox.y + buttonBox.height - 5)
      }

      // Verify the badge is actually visible in the browser, not hidden by overflow
      const isVisible = await badge.isVisible()
      expect(isVisible).toBe(true)
    }
  })
})
