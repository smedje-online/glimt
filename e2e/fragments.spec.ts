import { expect, test, type Page } from '@playwright/test'

async function observeBroadcastTraffic(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const storageKey = 'glimt-fragment-browser-evidence'
    const browser = window as any
    const readEvents = (): Array<Record<string, unknown>> => {
      try {
        return JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
      } catch {
        return []
      }
    }
    browser.__glimtBroadcastEvents = readEvents()
    const record = (event: Record<string, unknown>) => {
      browser.__glimtBroadcastEvents.push(event)
      sessionStorage.setItem(storageKey, JSON.stringify(browser.__glimtBroadcastEvents))
    }
    const NativeBroadcastChannel = window.BroadcastChannel
    if (!NativeBroadcastChannel) return

    window.BroadcastChannel = class extends NativeBroadcastChannel {
      constructor(name: string) {
        super(name)
        record({ kind: 'open', url: window.location.href, channel: name })
      }

      postMessage(message: unknown): void {
        record({ kind: 'send', url: window.location.href, channel: this.name, message })
        super.postMessage(message)
      }
    }
  })
}

async function toggleSlideVisibility(page: Page, index: number): Promise<void> {
  await page.keyboard.press('o')
  await page.locator(`[data-slide-index="${index}"] .so-thumbnail-visibility-btn`).click()
  await page.keyboard.press('Escape')
}

test('local fragments use toolbar and keyboard navigation without rebuilding content', async ({ page }, testInfo) => {
  await page.goto('/?role=presenter&presentation=course/deck.md')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await expect(page.locator('.pv-progress-text')).toHaveText('1 / 1')
  await expect(page.locator('.pv-current-preview')).toContainText('End')

  await page.locator('#pv-toolbar-next').click()
  await expect(page.locator('.pv-progress-text')).toHaveText('1 / 1')
  await page.locator('#pv-toolbar-open-audience').click()
  await expect(page.locator('#start-presentation-dialog')).toHaveCount(0)
  await expect(page.locator('.pv-popup-block-toast'))
    .toContainText('Audience View is unavailable during fragment playback')

  await page.locator('body').click({ position: { x: 2, y: 2 } })
  await page.keyboard.press('P')
  await expect(page.locator('#start-presentation-dialog')).toHaveCount(0)
  await expect(page.locator('.pv-popup-block-toast'))
    .toContainText('Audience View is unavailable during fragment playback')
  await page.locator('body').click({ position: { x: 2, y: 2 } })
  await page.keyboard.press('F')
  const slide = page.locator('.glimt-slide.is-active')
  const itemA = slide.locator('[data-fragment-id="f2"]')
  const itemB = slide.locator('[data-fragment-id="f9"]')
  const list = slide.locator('ul[data-fragment-id="f1"]')
  const itemAHandle = await itemA.elementHandle()
  const listBefore = await list.boundingBox()

  await expect(itemA).toHaveCSS('visibility', 'visible')
  await expect(itemB).toHaveCSS('visibility', 'hidden')
  await expect(slide.locator('img')).toHaveJSProperty('complete', true)
  expect(await slide.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('local-fragment-step-one.png') })

  await page.evaluate(() => {
    const slide = document.querySelector('.glimt-slide.is-active')!
    const state = window as any
    state.__fragmentChildMutations = 0
    state.__fragmentMutationObserver = new MutationObserver(records => {
      state.__fragmentChildMutations += records.filter(record => record.type === 'childList').length
    })
    state.__fragmentMutationObserver.observe(slide, { childList: true, subtree: true })
  })

  await page.keyboard.press('ArrowRight')
  await expect(itemB).toHaveCSS('visibility', 'visible')
  await expect(itemA).toHaveCSS('visibility', 'visible')
  expect(await list.boundingBox()).toEqual(listBefore)
  expect(await itemAHandle?.evaluate(element => element === document.querySelector('[data-fragment-id="f2"]'))).toBe(true)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))))
  expect(await page.evaluate(() => (window as any).__fragmentChildMutations)).toBe(0)

  await page.keyboard.press('ArrowLeft')
  await expect(itemB).toHaveCSS('visibility', 'hidden')
  await page.keyboard.press('F')
  await page.locator('#pv-toolbar-prev').click()
  await page.locator('body').click({ position: { x: 2, y: 2 } })
  await page.keyboard.press('F')
  await expect(itemA).toHaveCSS('visibility', 'hidden')

  await page.evaluate(() => (window as any).__fragmentMutationObserver.disconnect())
  await itemAHandle?.dispose()
})

test('keeps the Next preview destination current across visibility changes and fragment progress', async ({ page }) => {
  await page.goto('/?role=presenter&presentation=old.md&plain')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await page.keyboard.press('End')
  await toggleSlideVisibility(page, 1)
  await page.keyboard.press('ArrowLeft')
  await toggleSlideVisibility(page, 1)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pv-current-preview')).toContainText('Old two')
  await expect(page.locator('.pv-next-preview')).toContainText('End of Presentation')

  await page.goto('/?role=presenter&presentation=five.md')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await page.keyboard.press('ArrowRight')
  await toggleSlideVisibility(page, 2)
  await expect(page.locator('.pv-next-preview')).toContainText('Four')
  await page.evaluate(() => {
    ;(window as any).__nextPreviewNode = document.querySelector('.pv-next-preview .pv-slide-content')
  })
  await page.keyboard.press('PageDown')
  await expect(page.locator('.pv-next-preview')).toContainText('Four')
  expect(await page.evaluate(() =>
    (window as any).__nextPreviewNode === document.querySelector('.pv-next-preview .pv-slide-content')
  )).toBe(true)

  await page.keyboard.press('o')
  await page.locator('.so-thumbnail[data-slide-reference="4"] .so-thumbnail-btn').click()
  await page.keyboard.press('o')
  await page.locator('.so-thumbnail[data-slide-reference="2"] .so-thumbnail-btn').click()
  await expect(page.locator('.pv-next-preview')).toContainText('Four')
  await page.keyboard.press('F')
  const items = page.locator('.glimt-slide.is-active li')
  await expect(items.nth(0)).toHaveCSS('visibility', 'visible')
  await expect(items.nth(1)).toHaveCSS('visibility', 'hidden')
})

test('local-only ignored files are not included in the selectable demo collection', async ({ page }) => {
  await page.goto('/?role=presenter&presentation=introducing-glimt-colleagues.md')
  await expect(page.locator('.startup-error')).toContainText('presentation file was not found')

  await page.goto('/?role=presenter&presentation=course/deck.md&plain')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await expect(page.locator('.pv-progress-text')).toHaveText('1 / 1')
})

test('active plans isolate Audience and synchronization with a zero-step positive control', async ({ page }) => {
  await observeBroadcastTraffic(page)
  await page.goto('/?role=presenter&presentation=old.md')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })

  const audience = await page.context().newPage()
  await observeBroadcastTraffic(audience)
  await audience.goto('/?role=audience&presentation=old.md')
  await expect(audience.locator('#status')).toHaveText('1 / 2')
  await expect.poll(async () => page.evaluate(() =>
    (window as any).__glimtBroadcastEvents.filter((event: any) =>
      event.kind === 'send' && event.url.includes('presentation=old.md') && event.message?.type === 'STATE_UPDATE'
    ).length
  )).toBeGreaterThan(0)

  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pv-progress-text')).toHaveText('2 / 2')
  await expect(audience.locator('#status')).toHaveText('2 / 2')
  await expect(audience.locator('.glimt-slide.is-active')).toContainText('Old two')

  await page.goto('/?role=presenter&presentation=five.md')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  const activeEventStart = await page.evaluate(() => (window as any).__glimtBroadcastEvents.length)
  const activeChannelOpens = await page.evaluate(() =>
    (window as any).__glimtBroadcastEvents.filter((event: any) =>
      event.kind === 'open' && event.url.includes('presentation=five.md')
    )
  )
  expect(activeChannelOpens).toEqual([])

  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pv-progress-text')).toHaveText('2 / 5')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.pv-progress-text')).toHaveText('1 / 5')
  await expect(audience.locator('#status')).toHaveText('2 / 2')
  await expect(audience.locator('.glimt-slide.is-active')).toContainText('Old two')

  const directAudience = await page.context().newPage()
  await observeBroadcastTraffic(directAudience)
  await directAudience.goto('/?role=audience&presentation=five.md')
  await expect(directAudience.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
  await expect(directAudience.locator('.glimt-slide')).toHaveCount(0)
  await expect(directAudience.locator('#presenter-view')).toHaveCount(0)
  expect(await directAudience.evaluate(() => (window as any).__glimtBroadcastEvents.filter((event: any) => event.kind === 'open'))).toEqual([])

  await directAudience.evaluate(() => {
    const channel = new BroadcastChannel('glimt:dev-session')
    channel.postMessage({ type: 'STATE_REQUEST', sessionId: 'dev-session' })
    channel.postMessage({
      type: 'STATE_UPDATE',
      sessionId: 'dev-session',
      state: { activeIndex: 0, hiddenIndices: [] }
    })
    channel.postMessage({
      type: 'STATE_UPDATE',
      sessionId: 'dev-session',
      state: { activeIndex: 1, hiddenIndices: [] }
    })
    window.setTimeout(() => channel.close(), 0)
  })
  await page.waitForTimeout(100)
  const activePresenterTraffic = await page.evaluate((start: number) =>
    (window as any).__glimtBroadcastEvents.slice(start).filter((event: any) =>
      event.url.includes('presentation=five.md')
    ), activeEventStart
  )
  expect(activePresenterTraffic).toEqual([])
  const audienceTestInput = await directAudience.evaluate(() =>
    (window as any).__glimtBroadcastEvents.filter((event: any) =>
      event.kind === 'send' && ['STATE_REQUEST', 'STATE_UPDATE'].includes(event.message?.type)
    )
  )
  expect(audienceTestInput).toHaveLength(3)
  await expect(directAudience.locator('.glimt-slide')).toHaveCount(0)

  await page.goto('/?role=presenter&presentation=old.md')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await audience.goto('/?role=audience&presentation=old.md')
  await expect(audience.locator('#status')).toHaveText('1 / 2')
  await expect.poll(async () => page.evaluate(() =>
    (window as any).__glimtBroadcastEvents.filter((event: any) =>
      event.kind === 'send' && event.url.includes('presentation=old.md') && event.message?.type === 'STATE_UPDATE'
    ).length
  )).toBeGreaterThan(1)

  await directAudience.close()
  await audience.close()
})

test('the default primary demo and explicit definitions retain their approved selection behavior', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await expect(page.locator('.pv-progress-text')).toHaveText('1 / 19')

  await page.keyboard.press('O')
  await page.locator('.so-thumbnail[data-slide-reference="3.3"] .so-thumbnail-btn').click()
  await expect(page.locator('.pv-current-preview')).toContainText('The missing page')
  await page.locator('#pv-toolbar-next').click()
  await expect(page.locator('.pv-progress-text')).toHaveText('12 / 19')
  await page.locator('body').click({ position: { x: 2, y: 2 } })
  await page.keyboard.press('F')
  const paragraphs = page.locator('.glimt-slide.is-active p[data-fragment-id]')
  expect(await paragraphs.count()).toBeGreaterThan(1)
  await expect(paragraphs.nth(0)).toHaveCSS('visibility', 'visible')
  await expect(paragraphs.nth(1)).toHaveCSS('visibility', 'hidden')
  await page.keyboard.press('ArrowRight')
  await expect(paragraphs.nth(1)).toHaveCSS('visibility', 'visible')
  await page.keyboard.press('F')

  await page.goto('/?role=presenter&presentation=course/./deck.md&definition=course/../variants/alt.yaml')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await page.locator('#pv-toolbar-next').click()
  await page.keyboard.press('F')
  const explicitSlide = page.locator('.glimt-slide.is-active')
  await expect(explicitSlide.locator('h1[data-fragment-id]')).toHaveCSS('visibility', 'visible')
  expect(await explicitSlide.locator('li[data-fragment-id]').evaluateAll(items =>
    items.every(item => !item.classList.contains('glimt-fragment-hidden'))
  )).toBe(true)

  await page.goto('/?role=presenter&presentation=course/deck.md&plain')
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await expect(page.locator('#pv-toolbar-next')).toBeDisabled()
})