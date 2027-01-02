import { expect, test, type Browser, type Locator } from '@playwright/test'
import { startFixtureServer } from './fixture-server'

interface PrivacyFixture {
  name: string
  markdown: string
  slides: number
  visibleText: string
  secondSlideText?: string
  layoutComparison?: string
}

const privateBody = 'PRIVATE_CANARY_BODY '.repeat(400)
const publicOverflowBody = 'Big paragraph\n\n'.repeat(50)
const notesDocument = (body: string) => [
  '# Root',
  publicOverflowBody,
  '~~~notes PRIVATE_CANARY_META',
  body,
  '~~~',
  '---',
  '## Public child',
  publicOverflowBody,
  '---',
  '# End',
  publicOverflowBody,
  '~~~notes PRIVATE_CANARY_FINAL',
  body,
  '~~~'
].join('\n')
const fixtures: PrivacyFixture[] = [
  {
    name: 'long private notes remain outside public views and overflow',
    markdown: notesDocument(privateBody),
    slides: 3,
    visibleText: 'Root',
    secondSlideText: 'Public child',
    layoutComparison: 'same-public-layout'
  },
  {
    name: 'short private notes are the same public layout control',
    markdown: notesDocument('PRIVATE_CANARY_BODY_SHORT'),
    slides: 3,
    visibleText: 'Root',
    secondSlideText: 'Public child',
    layoutComparison: 'same-public-layout'
  },
  {
    name: 'empty notes-only document remains a real blank slide',
    markdown: '~~~notes PRIVATE_CANARY_META\nPRIVATE_CANARY_BODY\n~~~',
    slides: 1,
    visibleText: ''
  }
]

test('fenced notes stay out of Presenter, Audience, local mode, overview and sync', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  try {
    await assertPrivacyFixtures(browser, fixtureServer.url)
  } finally {
    await fixtureServer.close()
  }
})

test('long private notes do not change public blocks, layout or overflow', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const snapshots: Array<Record<string, unknown>> = []

  try {
    for (const body of ['short private note', Array.from({ length: 60 }, (_, index) => `PRIVATE_CANARY_${index}`).join('\n')]) {
      const source = `    A\n~~~notes\n${body}\n~~~\n    B`
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
      let servedFixtures = 0
      await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => {
        servedFixtures++
        return route.fulfill({
          contentType: 'text/javascript',
          body: `export default ${JSON.stringify(source)}`
        })
      })

      const presenter = await context.newPage()
      const audience = await context.newPage()
      try {
        await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
        await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
        await expect(presenter.locator('#presenter-view')).toBeVisible()
        await expect(audience.locator('#status')).toHaveText('1 / 1')
        expect(servedFixtures).toBe(2)
        await presenter.evaluate(() => document.fonts.ready)

        const currentPreview = presenter.locator('.pv-current-preview .pv-slide-content')
        const nextPreview = presenter.locator('.pv-next-preview')
        const audienceSlide = audience.locator('.glimt-slide.is-active')
        await expect(currentPreview.locator('pre')).toHaveCount(2)
        await expect(audienceSlide.locator('pre')).toHaveCount(2)

        const readSurface = (locator: typeof currentPreview) => locator.evaluate(element => {
          const rect = element.getBoundingClientRect()
          return {
            html: element.innerHTML,
            code: Array.from(element.querySelectorAll('pre code'), code => code.textContent),
            box: [rect.x, rect.y, rect.width, rect.height],
            scroll: [element.scrollWidth, element.scrollHeight]
          }
        })

        const views: Record<string, unknown> = {
          presenterCurrent: await readSurface(currentPreview),
          presenterNext: await readSurface(nextPreview),
          audience: await readSurface(audienceSlide)
        }

        await presenter.keyboard.press('F')
        const localSlide = presenter.locator('.glimt-slide.is-active')
        await expect(localSlide.locator('pre')).toHaveCount(2)
        views.local = await readSurface(localSlide)
        await presenter.keyboard.press('F')

        await presenter.keyboard.press('O')
        const thumbnail = presenter.locator('#slide-overview .so-thumbnail-content')
        await expect(thumbnail).toBeVisible()
        await expect.poll(() => thumbnail.evaluate(element => element.getBoundingClientRect().width)).toBeLessThan(500)
        await expect(thumbnail.locator('pre')).toHaveCount(2)
        views.overview = await readSurface(thumbnail)
        await presenter.keyboard.press('Escape')

        const overflow = await presenter.evaluate(async markdown => {
          const importModule = new Function('specifier', 'return import(specifier)') as
            (specifier: string) => Promise<Record<string, unknown>>
          const [documentModule, rendererModule, overflowModule] = await Promise.all([
            importModule('/src/document.ts'),
            importModule('/src/renderer.ts'),
            importModule('/src/overflow.ts')
          ])
          const parseDocument = documentModule.parseDocument as
            (source: string) => { slides: Array<{ index: number; renderedMarkdown: string; blocks?: unknown }> }
          const MarkdownItRenderer = rendererModule.MarkdownItRenderer as new () => unknown
          const renderPublicSlide = rendererModule.renderPublicSlide as
            (renderer: unknown, slide: unknown) => string
          const measureSlideOverflow = overflowModule.measureSlideOverflow as
            (html: string, index: number) => Promise<unknown>
          const slide = parseDocument(markdown).slides[0]
          const html = renderPublicSlide(new MarkdownItRenderer(), slide)
          return measureSlideOverflow(html, slide.index)
        }, source)

        expect(overflow).toMatchObject({ hasOverflow: false, horizontalOverflow: 0, verticalOverflow: 0 })
        expect(JSON.stringify(views)).not.toContain('PRIVATE_CANARY')
        expect(JSON.stringify(views)).toContain('A\\n')
        expect(JSON.stringify(views)).toContain('B\\n')

        snapshots.push({ views, overflow })
        console.log(JSON.stringify({
          id: body.length > 100 ? 'long-note-code' : 'short-note-code',
          views,
          overflow
        }))
      } finally {
        await context.close()
      }
    }
  } finally {
    await fixtureServer.close()
  }

  expect(snapshots[1]).toEqual(snapshots[0])
})

test('T04 notes-only edge slides stay navigable and distinguishable from blackout', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const markdown = '---\n~~~notes\nPRIVATE_T04\n~~~\n---\n## B\n---\n---\n' +
    '~~~notes\nPRIVATE_T04\n~~~\n---'
  await context.addInitScript(() => {
    const state = window as Window & { __sentMessages?: unknown[] }
    const sent: unknown[] = []
    state.__sentMessages = sent
    const postMessage = BroadcastChannel.prototype.postMessage
    BroadcastChannel.prototype.postMessage = function (message: unknown) {
      sent.push(message)
      return postMessage.call(this, message)
    }
  })
  await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default ${JSON.stringify(markdown)}`
  }))

  const presenter = await context.newPage()
  const audience = await context.newPage()
  try {
    await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
    await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
    await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 4')
    await expect(audience.locator('#status')).toHaveText('1 / 4')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(audience.locator('.glimt-slide.is-active')).toBeVisible()
    expect(normalizeText(await audience.locator('.glimt-slide.is-active').innerText())).toBe('')
    await expect(presenter.locator('.pv-next-preview')).toContainText('B')

    for (const [position, expectedText] of [['2 / 4', 'B'], ['3 / 4', ''], ['4 / 4', '']] as const) {
      await presenter.keyboard.press('ArrowRight')
      await expect(presenter.locator('.pv-progress-text')).toHaveText(position)
      await expect(audience.locator('#status')).toHaveText(position)
      const active = audience.locator('.glimt-slide.is-active')
      await expect(active).toBeVisible()
      expect(normalizeText(await active.innerText())).toBe(expectedText)
      await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    }

    await presenter.keyboard.press('O')
    const lastThumbnail = presenter.locator('.so-thumbnail[data-slide-reference="1.3"]')
    await expect(lastThumbnail).toBeVisible()
    await lastThumbnail.locator('.so-thumbnail-visibility-btn').click()
    await presenter.keyboard.press('Escape')
    await expect(presenter.locator('.pv-progress-text')).toHaveText('4 / 4')
    await expect(audience.locator('#status')).toHaveText('4 / 4')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
    await expect(audience.locator('.glimt-slide:visible')).toHaveCount(0)

    await presenter.keyboard.press('O')
    await presenter.locator('.so-thumbnail[data-slide-reference="1.3"] .so-thumbnail-visibility-btn').click()
    await presenter.keyboard.press('Escape')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(audience.locator('.glimt-slide.is-active')).toBeVisible()
    expect(normalizeText(await audience.locator('.glimt-slide.is-active').innerText())).toBe('')

    for (const page of [presenter, audience]) {
      const sent = await page.evaluate(() => (window as Window & { __sentMessages?: unknown[] }).__sentMessages ?? [])
      expect(JSON.stringify(sent)).not.toContain('PRIVATE_T04')
      expect(await page.locator('#app').innerHTML()).not.toContain('PRIVATE_T04')
    }
    console.log(JSON.stringify({ t04: 'passed', positions: ['1 / 4', '2 / 4', '3 / 4', '4 / 4'], blackoutRestored: true }))
  } finally {
    await context.close()
    await fixtureServer.close()
  }
})

test('exact T11 repeated public text is private-safe and layout-invariant in paired views', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const snapshots: Array<Record<string, unknown>> = []

  try {
    const fixtures = [
      { id: 'short', body: 'BODY42' },
      { id: 'long', body: Array.from({ length: 60 }, () => 'BODY42').join('\n') }
    ]
    for (const fixture of fixtures) {
      const source = `Same\n~~~notes META42\n${fixture.body}\n~~~\nSame`
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
      let servedFixtures = 0
      await context.addInitScript(() => {
        const state = window as Window & { __sentMessages?: unknown[] }
        const sent: unknown[] = []
        state.__sentMessages = sent
        const postMessage = BroadcastChannel.prototype.postMessage
        BroadcastChannel.prototype.postMessage = function (message: unknown) {
          sent.push(message)
          return postMessage.call(this, message)
        }
      })
      await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => {
        servedFixtures++
        return route.fulfill({
          contentType: 'text/javascript',
          body: `export default ${JSON.stringify(source)}`
        })
      })

      const presenter = await context.newPage()
      const audience = await context.newPage()
      try {
        await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
        await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
        await expect(presenter.locator('.pv-current-preview .pv-slide-content p')).toHaveCount(2)
        await expect(audience.locator('.glimt-slide.is-active p')).toHaveCount(2)
        await expect(audience.locator('#status')).toHaveText('1 / 1')
        await presenter.evaluate(() => document.fonts.ready)
        expect(servedFixtures).toBe(2)

        const readSurface = (locator: Locator) => locator.evaluate(element => {
          const rect = element.getBoundingClientRect()
          return {
            html: element.innerHTML,
            text: element.textContent,
            box: [rect.x, rect.y, rect.width, rect.height],
            scroll: [element.scrollWidth, element.scrollHeight]
          }
        })

        const views: Record<string, unknown> = {
          current: await readSurface(presenter.locator('.pv-current-preview .pv-slide-content')),
          next: await readSurface(presenter.locator('.pv-next-preview')),
          audience: await readSurface(audience.locator('.glimt-slide.is-active'))
        }
        await expect(presenter.locator('.pv-current-preview .pv-overflow-warning')).toHaveCount(0)
        await expect(presenter.locator('.pv-next-preview .pv-overflow-warning')).toHaveCount(0)
        await expect(presenter.locator('.pv-overflow-summary')).toBeHidden()

        await presenter.keyboard.press('F')
        const localSlide = presenter.locator('.glimt-slide.is-active')
        await expect(localSlide.locator('p')).toHaveCount(2)
        views.local = await readSurface(localSlide)
        await presenter.keyboard.press('F')

        await presenter.keyboard.press('O')
        const thumbnail = presenter.locator('.so-thumbnail[data-slide-index="0"] .so-thumbnail-content')
        await expect(thumbnail.locator('p')).toHaveCount(2)
        await expect.poll(() => thumbnail.evaluate(element => element.getBoundingClientRect().width)).toBeLessThan(500)
        views.overview = await readSurface(thumbnail)
        await presenter.keyboard.press('Escape')

        const messages = await Promise.all([presenter, audience].map(page =>
          page.evaluate(() => (window as Window & { __sentMessages?: unknown[] }).__sentMessages ?? [])
        ))
        expect(JSON.stringify({ views, messages })).not.toContain('META42')
        expect(JSON.stringify({ views, messages })).not.toContain('BODY42')
        snapshots.push({ views, messages })
        console.log(JSON.stringify({ t11: fixture.id, views, messages }))
      } finally {
        await context.close()
      }
    }
  } finally {
    await fixtureServer.close()
  }

  expect(snapshots[1]).toEqual(snapshots[0])
})

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

async function assertPrivacyFixtures(browser: Browser, fixtureURL: string): Promise<void> {
  const layoutSnapshots = new Map<string, unknown>()
  for (const fixture of fixtures) {
    const context = await browser.newContext()
    const presenterDiagnostics: string[] = []
    const audienceDiagnostics: string[] = []
    await context.addInitScript(() => {
      const sent: unknown[] = []
      ;(window as Window & { __sentMessages?: unknown[] }).__sentMessages = sent
      const postMessage = BroadcastChannel.prototype.postMessage
      BroadcastChannel.prototype.postMessage = function (message: unknown) {
        sent.push(message)
        return postMessage.call(this, message)
      }
    })
    let servedFixtures = 0
    await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => {
      servedFixtures++
      return route.fulfill({
        contentType: 'text/javascript',
        body: `export default ${JSON.stringify(fixture.markdown)}`
      })
    })

    const presenter = await context.newPage()
    const audience = await context.newPage()
    presenter.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') {
        presenterDiagnostics.push(message.text())
      }
    })
    audience.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') {
        audienceDiagnostics.push(message.text())
      }
    })

    try {
      await presenter.goto(`${fixtureURL}/?role=presenter&plain`)
      await audience.goto(`${fixtureURL}/?role=audience&plain`)
      await expect(presenter.locator('#presenter-view')).toBeVisible()
      await expect(audience.locator('#status')).toHaveText(`1 / ${fixture.slides}`)
      expect(servedFixtures).toBe(2)

      const currentPreview = presenter.locator('.pv-current-preview')
      if (fixture.visibleText) await expect(currentPreview).toContainText(fixture.visibleText)
      const currentPreviewText = await currentPreview.innerText()
      if (fixture.visibleText === '') expect(normalizeText(currentPreviewText)).toBe('')
      const previewText = await presenter.locator('.pv-current-preview, .pv-next-preview').allTextContents()
      expect(previewText.join('\n')).not.toContain('PRIVATE_CANARY')
      expect(await presenter.locator('#app').innerHTML()).not.toContain('PRIVATE_CANARY')
      expect(await presenter.locator('.pv-overflow-summary').innerText()).not.toContain('PRIVATE_CANARY')

      await presenter.keyboard.press('O')
      const overview = presenter.locator('#slide-overview')
      await expect(overview).toBeVisible()
      expect(await overview.innerText()).not.toContain('PRIVATE_CANARY')
      await presenter.keyboard.press('Escape')

      const activeAudience = audience.locator('.glimt-slide.is-active')
      if (fixture.visibleText) await expect(activeAudience).toContainText(fixture.visibleText)
      const audienceText = await activeAudience.innerText()
      expect(audienceText).not.toContain('PRIVATE_CANARY')
      expect(await audience.locator('#app').innerHTML()).not.toContain('PRIVATE_CANARY')
      if (fixture.visibleText === '') expect(normalizeText(audienceText)).toBe('')

      if (fixture.layoutComparison) {
        const layout = {
          currentPreview: await currentPreview.innerHTML(),
          nextPreview: await presenter.locator('.pv-next-preview').innerHTML(),
          audienceSlide: await activeAudience.innerHTML(),
          overflowSummary: await presenter.locator('.pv-overflow-summary').innerText(),
          overflowWarnings: await presenter.locator('.pv-overflow-warning').allTextContents(),
          previewDimensions: await currentPreview.evaluate(element => {
            const rect = element.getBoundingClientRect()
            return [rect.width, rect.height, element.scrollWidth, element.scrollHeight]
          }),
          audienceDimensions: await activeAudience.evaluate(element => {
            const rect = element.getBoundingClientRect()
            return [rect.width, rect.height, element.scrollWidth, element.scrollHeight]
          })
        }
        layoutSnapshots.set(fixture.name, layout)
      }

      await presenter.keyboard.press('F')
      const localSlide = presenter.locator('.glimt-slide.is-active')
      await expect(localSlide).toBeVisible()
      const localText = await localSlide.innerText()
      expect(localText).not.toContain('PRIVATE_CANARY')
      if (fixture.visibleText === '') expect(normalizeText(localText)).toBe('')
      await presenter.keyboard.press('F')

      if (fixture.secondSlideText) {
        await expect(presenter.locator('.pv-next-preview')).toContainText(fixture.secondSlideText)
        await presenter.keyboard.press('ArrowRight')
        await expect(presenter.locator('.pv-progress-text')).toHaveText(`2 / ${fixture.slides}`)
        await expect(audience.locator('.glimt-slide.is-active')).toContainText(fixture.secondSlideText)
        await presenter.keyboard.press('F')
        const nextLocalSlide = presenter.locator('.glimt-slide.is-active')
        await expect(nextLocalSlide).toContainText(fixture.secondSlideText)
        expect(await nextLocalSlide.innerText()).not.toContain('PRIVATE_CANARY')
        await presenter.keyboard.press('F')
      }


      if (fixture.layoutComparison) {
        await expect.poll(() => presenterDiagnostics.length, { timeout: 15000 }).toBe(3)
        await expect.poll(() => audienceDiagnostics.length, { timeout: 15000 }).toBe(3)
        await expect(presenter.locator('.pv-overflow-summary')).toHaveText('3 slides with overflow')
      }
      expect(presenterDiagnostics.filter(message => !message.startsWith('[Glimt] Slide '))).toEqual([])
      expect(audienceDiagnostics.filter(message => !message.startsWith('[Glimt] Slide '))).toEqual([])
      if (fixture.layoutComparison) {
        expect(presenterDiagnostics.map(message => message.match(/Slide (\d+):/)?.[1])).toEqual(['1', '2', '3'])
        expect(audienceDiagnostics.map(message => message.match(/Slide (\d+):/)?.[1])).toEqual(['1', '2', '3'])
      }

      const syncMessages: unknown[] = []
      for (const page of [presenter, audience]) {
        const messages = await page.evaluate(() => (window as Window & { __sentMessages?: unknown[] }).__sentMessages ?? [])
        expect(JSON.stringify(messages)).not.toContain('PRIVATE_CANARY')
        syncMessages.push(...messages)
      }

      console.log(JSON.stringify({
        privacyFixture: fixture.name,
        slides: fixture.slides,
        publicOverflowReports: { presenter: presenterDiagnostics.length, audience: audienceDiagnostics.length },
        viewCanaryFound: false,
        syncMessageCount: syncMessages.length,
        syncCanaryFound: false
      }))
    } finally {
      await context.close()
    }
  }
  const [longNotes, shortNotes] = [...layoutSnapshots.values()]
  expect(longNotes).toEqual(shortNotes)
}

test('T08 nested quote and list notes reject both initial views without partial slides', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const fixtures = [
    { id: 'quote', markdown: '# A\n\n> ~~~notes\n> X\n> ~~~' },
    { id: 'list', markdown: '# A\n\n- ~~~notes\n  X\n  ~~~' }
  ]

  try {
    for (const fixture of fixtures) {
      const context = await browser.newContext()
      let servedFixtures = 0
      const presenterMessages: string[] = []
      const audienceMessages: string[] = []
      await context.addInitScript(() => {
        const state = window as Window & { __sentMessages?: unknown[]; __channelCount?: number }
        const sent: unknown[] = []
        state.__sentMessages = sent
        state.__channelCount = 0
        const NativeBroadcastChannel = window.BroadcastChannel
        const nativePostMessage = NativeBroadcastChannel.prototype.postMessage
        NativeBroadcastChannel.prototype.postMessage = function (message: unknown) {
          sent.push(message)
          return nativePostMessage.call(this, message)
        }
        Object.defineProperty(window, 'BroadcastChannel', {
          configurable: true,
          value: new Proxy(NativeBroadcastChannel, {
            construct(target, argumentsList, newTarget) {
              state.__channelCount = (state.__channelCount ?? 0) + 1
              return Reflect.construct(target, argumentsList, newTarget)
            }
          })
        })
      })
      await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => {
        servedFixtures++
        return route.fulfill({
          contentType: 'text/javascript',
          body: `export default ${JSON.stringify(fixture.markdown)}`
        })
      })
      const presenter = await context.newPage()
      const audience = await context.newPage()
      presenter.on('console', message => {
        if (message.type() === 'warning' || message.type() === 'error') presenterMessages.push(message.text())
      })
      audience.on('console', message => {
        if (message.type() === 'warning' || message.type() === 'error') audienceMessages.push(message.text())
      })

      try {
        await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
        await expect(presenter.locator('[role="alert"]')).toContainText('line 3')
        await expect(presenter.locator('[role="alert"]')).toContainText('Presentation could not start')
        await expect(presenter.locator('.glimt-slide')).toHaveCount(0)
        await expect(presenter.locator('#presenter-view')).toHaveCount(0)

        await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
        await expect(audience.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
        await expect(audience.locator('.glimt-slide')).toHaveCount(0)
        await expect(audience.locator('#status')).toHaveCount(0)
        expect(servedFixtures).toBe(2)

        for (const page of [presenter, audience]) {
          const sent = await page.evaluate(() => (window as Window & { __sentMessages?: unknown[] }).__sentMessages ?? [])
          const channelCount = await page.evaluate(() => (window as Window & { __channelCount?: number }).__channelCount)
          expect(sent).toEqual([])
          expect(channelCount).toBe(0)
          expect(await page.locator('#app').innerHTML()).not.toContain('> X')
        }
        expect(presenterMessages).toContain('Presentation could not start because the document contains blocking errors.')
        expect(audienceMessages).toEqual([])
        expect(JSON.stringify([...presenterMessages, ...audienceMessages])).not.toContain('X')
        console.log(JSON.stringify({ t08: fixture.id, line: 3, slides: 0, channels: 0 }))
      } finally {
        await context.close()
      }
    }
  } finally {
    await fixtureServer.close()
  }
})

test('a malformed note rejects the complete initial document before either view starts', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const context = await browser.newContext()
  const markdown = '# Public before invalid note\n---\n~~~~notes PRIVATE_CANARY_META\nPRIVATE_CANARY_BODY\n~~~\n---\n## Later public'
  const presenterMessages: string[] = []
  const audienceMessages: string[] = []

  await context.addInitScript(() => {
    const state = window as Window & { __sentMessages?: unknown[]; __channelCount?: number }
    const sent: unknown[] = []
    state.__sentMessages = sent
    state.__channelCount = 0
    const NativeBroadcastChannel = window.BroadcastChannel
    const nativePostMessage = NativeBroadcastChannel.prototype.postMessage
    NativeBroadcastChannel.prototype.postMessage = function (message: unknown) {
      sent.push(message)
      return nativePostMessage.call(this, message)
    }
    Object.defineProperty(window, 'BroadcastChannel', {
      configurable: true,
      value: new Proxy(NativeBroadcastChannel, {
        construct(target, argumentsList, newTarget) {
          state.__channelCount = (state.__channelCount ?? 0) + 1
          return Reflect.construct(target, argumentsList, newTarget)
        }
      })
    })
  })
  await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default ${JSON.stringify(markdown)}`
  }))

  const presenter = await context.newPage()
  const audience = await context.newPage()
  presenter.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') presenterMessages.push(message.text())
  })
  audience.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') audienceMessages.push(message.text())
  })

  try {
    await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
    await expect(presenter.locator('[role="alert"]')).toContainText('line 3')
    await expect(presenter.locator('[role="alert"]')).toContainText('Presentation could not start')
    await expect(presenter.locator('.glimt-slide')).toHaveCount(0)
    expect(await presenter.locator('#app').innerText()).not.toContain('PRIVATE_CANARY')

    await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
    await expect(audience.locator('#presentation')).toHaveAttribute('aria-label', 'Presentation unavailable')
    await expect(audience.locator('.glimt-slide')).toHaveCount(0)
    await expect(audience.locator('#status')).toHaveCount(0)
    expect(await audience.locator('#app').innerText()).not.toContain('PRIVATE_CANARY')

    for (const page of [presenter, audience]) {
      const sent = await page.evaluate(() => (window as Window & { __sentMessages?: unknown[] }).__sentMessages ?? [])
      expect(sent).toEqual([])
    }
    const presenterChannels = await presenter.evaluate(() => (window as Window & { __channelCount?: number }).__channelCount)
    const audienceChannels = await audience.evaluate(() => (window as Window & { __channelCount?: number }).__channelCount)
    expect(presenterChannels).toBe(0)
    expect(audienceChannels).toBe(0)
    expect(presenterMessages).toContain('Presentation could not start because the document contains blocking errors.')
    expect(audienceMessages).toEqual([])
    expect(JSON.stringify([...presenterMessages, ...audienceMessages])).not.toContain('PRIVATE_CANARY')
  } finally {
    await context.close()
    await fixtureServer.close()
  }
})