import { expect, test, type Page } from '@playwright/test'
import { createServer, type ViteDevServer } from 'vite'

let server: ViteDevServer | undefined
let baseURL: string

test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false }
  })
  await server.listen()
  const resolvedURL = server.resolvedUrls.local[0]
  if (!resolvedURL) throw new Error('Vite did not provide a local browser URL.')
  baseURL = resolvedURL
})

test.afterAll(async () => {
  await server?.close()
})

async function routeDeck(page: Page, markdown: string, definition: string): Promise<void> {
  for (const suffix of ['md', 'glimt.yaml']) {
    const source = suffix === 'md' ? markdown : definition
    await page.route(`**/demos/course/deck.${suffix}?*`, route => route.fulfill({
      contentType: 'text/javascript',
      body: `export default ${JSON.stringify(source)}`
    }))
  }
}

test('invalid duplicate alias YAML cannot activate or synchronize Audience', async ({ page }) => {
  await page.addInitScript(() => {
    const browser = window as any
    browser.__broadcastEvents = []
    const NativeBroadcastChannel = window.BroadcastChannel
    window.BroadcastChannel = class extends NativeBroadcastChannel {
      constructor(name: string) {
        super(name)
        browser.__broadcastEvents.push(`open:${name}`)
      }

      postMessage(message: unknown): void {
        browser.__broadcastEvents.push(`send:${(message as any).type}`)
        super.postMessage(message)
      }
    }
  })
  await routeDeck(page, '# Test', '&s source: deck.md\n*s : wrong.md')

  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await expect(page.locator('.startup-error')).toContainText(/duplicate/i)
  await expect(page.locator('#presenter-view')).toHaveCount(0)

  await page.goto(`${baseURL}?role=audience&presentation=course/deck.md`)
  await expect(page.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
  await expect(page.locator('.glimt-slide')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])
})

test('explicitly typed duplicate YAML keys cannot activate or synchronize Audience', async ({ page }) => {
  await page.addInitScript(() => {
    const browser = window as any
    browser.__broadcastEvents = []
    const NativeBroadcastChannel = window.BroadcastChannel
    window.BroadcastChannel = class extends NativeBroadcastChannel {
      constructor(name: string) {
        super(name)
        browser.__broadcastEvents.push(`open:${name}`)
      }

      postMessage(message: unknown): void {
        browser.__broadcastEvents.push(`send:${(message as any).type}`)
        super.postMessage(message)
      }
    }
  })
  await routeDeck(page, '# Must stay private to the invalid candidate', `slides: {"9": &s !!str source}
source: deck.md
*s : wrong.md`)

  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await expect(page.locator('.startup-error')).toContainText(/duplicate/i)
  await expect(page.locator('#presenter-view')).toHaveCount(0)
  await expect(page.locator('.glimt-slide')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])

  await page.goto(`${baseURL}?role=audience&presentation=course/deck.md`)
  await expect(page.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
  await expect(page.locator('.glimt-slide')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])
})

test('semantic duplicate YAML keys cannot activate or synchronize Audience', async ({ page }) => {
  await page.addInitScript(() => {
    const browser = window as any
    browser.__broadcastEvents = []
    const NativeBroadcastChannel = window.BroadcastChannel
    window.BroadcastChannel = class extends NativeBroadcastChannel {
      constructor(name: string) {
        super(name)
        browser.__broadcastEvents.push(`open:${name}`)
      }

      postMessage(message: unknown): void {
        browser.__broadcastEvents.push(`send:${(message as any).type}`)
        super.postMessage(message)
      }
    }
  })

  const scenarios = [
    { name: 'non-specific string tag', definition: 'source: deck.md\n! source: wrong.md', duplicate: true },
    { name: 'leading-zero integer pair', definition: 'source: deck.md\nslides: {"9": {01: a, 1: b}}', duplicate: true },
    { name: 'explicit leading-zero integer pair', definition: 'source: deck.md\nslides: {"9": {[01]: a, [!!int 1]: b}}', duplicate: true },
    { name: 'explicit integer-form float pair', definition: 'source: deck.md\nslides: {"9": {[!!float 2]: a, [2.0]: b}}', duplicate: true },
    { name: 'distinct integer and float pair', definition: 'source: deck.md\nslides: {"9": {01: a, 1.0: b}}', duplicate: false }
  ]

  for (const scenario of scenarios) {
    await page.unrouteAll()
    await routeDeck(page, '# Candidate content', scenario.definition)

    await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
    if (scenario.duplicate) {
      await expect(page.locator('.startup-error')).toContainText(/duplicate/i)
      await expect(page.locator('#presenter-view')).toHaveCount(0)
      await expect(page.locator('.glimt-slide')).toHaveCount(0)
      expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])
    } else {
      await expect(page.locator('#presenter-view')).toBeVisible()
      expect(await page.evaluate(() => (window as any).__broadcastEvents)).toContainEqual(expect.stringMatching(/^open:/))
    }

    await page.goto(`${baseURL}?role=audience&presentation=course/deck.md`)
    if (scenario.duplicate) {
      await expect(page.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
      await expect(page.locator('.glimt-slide')).toHaveCount(0)
      expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])
    } else {
      await expect(page.locator('.glimt-slide.is-active')).toContainText('Candidate content')
      expect(await page.evaluate(() => (window as any).__broadcastEvents)).toContain('send:STATE_REQUEST')
    }
  }
})

test('explicit float slide references cannot activate or synchronize Audience', async ({ page }) => {
  await page.addInitScript(() => {
    const browser = window as any
    browser.__broadcastEvents = []
    const NativeBroadcastChannel = window.BroadcastChannel
    window.BroadcastChannel = class extends NativeBroadcastChannel {
      constructor(name: string) {
        super(name)
        browser.__broadcastEvents.push(`open:${name}`)
      }

      postMessage(message: unknown): void {
        browser.__broadcastEvents.push(`send:${(message as any).type}`)
        super.postMessage(message)
      }
    }
  })

  for (const reference of ['1', '9']) {
    await page.unrouteAll()
    await routeDeck(page, '# Candidate content', `source: deck.md\nslides: {!!float ${reference}: {}}`)

    await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
    await expect(page.locator('.startup-error')).toContainText(/could not start/i)
    await expect(page.locator('#presenter-view')).toHaveCount(0)
    await expect(page.locator('.glimt-slide')).toHaveCount(0)
    expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])

    await page.goto(`${baseURL}?role=audience&presentation=course/deck.md`)
    await expect(page.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
    await expect(page.locator('.glimt-slide')).toHaveCount(0)
    expect(await page.evaluate(() => (window as any).__broadcastEvents)).toEqual([])
  }

  await page.unrouteAll()
  await routeDeck(page, '# Valid string reference', 'source: deck.md\nslides: {!!str "1": {fragments: []}}')
  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await expect(page.locator('#presenter-view')).toBeVisible()
  expect(await page.evaluate(() => (window as any).__broadcastEvents)).toContainEqual(expect.stringMatching(/^open:/))

  await page.goto(`${baseURL}?role=audience&presentation=course/deck.md`)
  await expect(page.locator('.glimt-slide.is-active')).toContainText('Valid string reference')
  expect(await page.evaluate(() => (window as any).__broadcastEvents)).toContain('send:STATE_REQUEST')
})

test('empty structural targets do not add fragment steps or restrict Audience', async ({ page }) => {
  await routeDeck(page, '#', `source: deck.md
slides:
  "1":
    fragments:
      - show: heading
`)

  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await expect(page.locator('#pv-toolbar-next')).toBeDisabled()
  await page.locator('#pv-toolbar-open-audience').click()
  await expect(page.locator('#start-presentation-dialog')).toBeVisible()
})

test('reports independent Markdown and YAML errors together', async ({ page }) => {
  await routeDeck(page, '~~~notes\nsecret', 'source: deck.md\nslides: [')

  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  const errors = page.locator('.startup-error li')
  await expect(errors).toHaveCount(2)
  await expect(errors.nth(0)).toContainText('private notes fence')
  await expect(errors.nth(1)).toContainText('Flow sequence')
})

test('fragment visibility includes complete code wrappers and list markers', async ({ page }) => {
  await routeDeck(page, '~~~js\nx\n~~~\n\n    y\n\n- A\n- B', `source: deck.md
slides:
  "1":
    fragments:
      - showEach: codes
      - showEach: list.items.paragraph
`)

  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await page.waitForSelector('#presenter-view', { timeout: 10000 })
  await page.keyboard.press('F')
  const codeBlocks = page.locator('.glimt-slide.is-active pre')
  const items = page.locator('.glimt-slide.is-active li')
  await expect(codeBlocks).toHaveCount(2)
  const initialCodeBounds = await codeBlocks.evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x, y, width, height }
  }))
  const initialItemBounds = await items.evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x, y, width, height }
  }))
  await expect(codeBlocks.nth(0)).toHaveCSS('visibility', 'hidden')
  await expect(codeBlocks.nth(1)).toHaveCSS('visibility', 'hidden')
  expect(await items.nth(0).evaluate(item => getComputedStyle(item, '::marker').color)).toBe('rgba(0, 0, 0, 0)')
  expect(await items.nth(1).evaluate(item => getComputedStyle(item, '::marker').color)).toBe('rgba(0, 0, 0, 0)')

  await page.keyboard.press('ArrowRight')
  await expect(codeBlocks.nth(0)).toHaveCSS('visibility', 'visible')
  await expect(codeBlocks.nth(1)).toHaveCSS('visibility', 'hidden')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await items.nth(0).evaluate(item => getComputedStyle(item, '::marker').color)).not.toBe('rgba(0, 0, 0, 0)')
  expect(await items.nth(1).evaluate(item => getComputedStyle(item, '::marker').color)).toBe('rgba(0, 0, 0, 0)')
  await page.keyboard.press('ArrowRight')
  expect(await items.nth(1).evaluate(item => getComputedStyle(item, '::marker').color)).not.toBe('rgba(0, 0, 0, 0)')
  expect(await codeBlocks.evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x, y, width, height }
  }))).toEqual(initialCodeBounds)
  expect(await items.evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x, y, width, height }
  }))).toEqual(initialItemBounds)
})

test('list markers follow visible item content across mixed descendants and reverse navigation', async ({ page }) => {
  const cases = [
    {
      markdown: '- Parent\n  - Child',
      selector: 'list.item.list',
      markerStartsVisible: true,
      itemIndex: 0
    },
    {
      markdown: '- First\n\n  Second',
      selector: 'list.item.paragraph[2]',
      markerStartsVisible: true,
      itemIndex: 0
    },
    {
      markdown: '- ~~~js\n  x\n  ~~~',
      selector: 'list.item.code',
      markerStartsVisible: false,
      itemIndex: 0
    },
    {
      markdown: '- Parent\n  - First\n  - Second',
      selector: 'list.item.list.item[2]',
      markerStartsVisible: false,
      itemIndex: 2
    }
  ]

  for (const scenario of cases) {
    await routeDeck(page, scenario.markdown, `source: deck.md
slides:
  "1":
    fragments:
      - show: ${scenario.selector}
`)
    await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await page.keyboard.press('F')

    const item = page.locator('.glimt-slide.is-active li').nth(scenario.itemIndex)
    const markerVisible = async () => item.evaluate(element =>
      getComputedStyle(element, '::marker').color !== 'rgba(0, 0, 0, 0)'
    )

    expect(await markerVisible()).toBe(scenario.markerStartsVisible)
    await page.keyboard.press('ArrowRight')
    expect(await markerVisible()).toBe(true)
    await page.keyboard.press('ArrowLeft')
    expect(await markerVisible()).toBe(scenario.markerStartsVisible)
  }
})

test('does not infer missing slides from invalid Markdown', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', message => {
    if (message.type() === 'warning') warnings.push(message.text())
  })

  await routeDeck(page, '~~~notes\nsecret', `source: deck.md
slides:
  "1":
    fragments:
      - show: heading
`)
  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await expect(page.locator('.startup-error')).toContainText('private notes fence')
  expect(warnings.join('\n')).not.toContain('IGNORED_MISSING_SLIDE')
})

test('reports missing slide configuration for a valid interpreted document', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', message => {
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await routeDeck(page, '# Visible', `source: deck.md
slides:
  "9":
    fragments:
      - show: heading
`)
  await page.goto(`${baseURL}?role=presenter&presentation=course/deck.md`)
  await expect(page.locator('#presenter-view')).toBeVisible()
  await expect(page.locator('.pv-current-preview')).toContainText('Visible')
  expect(warnings.join('\n')).toContain('IGNORED_MISSING_SLIDE')
})