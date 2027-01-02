import { expect, test } from '@playwright/test'
import { startFixtureServer } from './fixture-server'

const markdownImport = /\/src\/demos\/introducing-glimt\.md\?.*raw/

test('a reference-definition slide stays blank, numbered, and navigable', async ({ browser }) => {
  const fixtureServer = await startFixtureServer()
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const source = '[a]: /url\n\n---\n# B'
  await context.route(markdownImport, route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default ${JSON.stringify(source)}`
  }))

  const presenter = await context.newPage()
  const audience = await context.newPage()
  try {
    await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
    await audience.goto(`${fixtureServer.url}/?role=audience&plain`)

    await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 2')
    await expect(audience.locator('#status')).toHaveText('1 / 2')
    await expect(presenter.locator('.pv-current-preview .pv-slide-content')).toHaveText('')
    await expect(presenter.locator('.pv-next-preview .pv-slide-content')).toContainText('B')
    const firstSlide = audience.locator('.glimt-slide.is-active')
    await expect(firstSlide).toBeVisible()
    expect(await firstSlide.evaluate(element => element.innerHTML.trim())).toBe('')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')

    await presenter.keyboard.press('O')
    const overview = presenter.locator('#slide-overview')
    await expect(overview.locator('.so-thumbnail[data-slide-reference="1"]')).toBeVisible()
    await expect(overview.locator('.so-thumbnail[data-slide-reference="2"]')).toBeVisible()
    await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-reference', '1')
    await presenter.keyboard.press('Escape')

    await presenter.keyboard.press('ArrowRight')
    await expect(presenter.locator('.pv-progress-text')).toHaveText('2 / 2')
    await expect(audience.locator('#status')).toHaveText('2 / 2')
    await expect(audience.locator('.glimt-slide.is-active')).toContainText('B')

    await presenter.keyboard.press('ArrowLeft')
    await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 2')
    await expect(audience.locator('#status')).toHaveText('1 / 2')
    await expect(audience.locator('.glimt-slide.is-active')).toBeVisible()
    expect(await audience.locator('.glimt-slide.is-active').evaluate(element => element.innerHTML.trim())).toBe('')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  } finally {
    await context.close()
    await fixtureServer.close()
  }
})

for (const [id, whitespace] of [
  ['one NBSP', '\u00a0'],
  ['500 NBSPs', '\u00a0'.repeat(500)]
] as const) {
  test(`an internal ${id} slide stays empty and does not report overflow`, async ({ browser }) => {
    const fixtureServer = await startFixtureServer()
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const source = `# A\n---\n${whitespace}\n\n---\n# B`
    const overflowWarnings: string[] = []
    await context.route(markdownImport, route => route.fulfill({
      contentType: 'text/javascript',
      body: `export default ${JSON.stringify(source)}`
    }))

    const presenter = await context.newPage()
    const audience = await context.newPage()
    presenter.on('console', message => {
      if (message.type() === 'warning' && /overflow/i.test(message.text())) overflowWarnings.push(message.text())
    })
    audience.on('console', message => {
      if (message.type() === 'warning' && /overflow/i.test(message.text())) overflowWarnings.push(message.text())
    })

    try {
      await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
      await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
      await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 3')
      await expect(audience.locator('#status')).toHaveText('1 / 3')
      await expect(presenter.locator('.pv-overflow-summary')).toBeHidden()
      await expect(presenter.locator('.pv-overflow-warning')).toHaveCount(0)

      await presenter.keyboard.press('ArrowRight')
      await expect(presenter.locator('.pv-progress-text')).toHaveText('2 / 3')
      await expect(audience.locator('#status')).toHaveText('2 / 3')
      const currentPreview = presenter.locator('.pv-current-preview .pv-slide-content')
      const audienceSlide = audience.locator('.glimt-slide.is-active')
      await expect(currentPreview).toHaveText('')
      await expect(audienceSlide).toBeVisible()
      expect(await audienceSlide.evaluate(element => element.innerHTML.trim())).toBe('')
      await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
      await expect(presenter.locator('.pv-overflow-summary')).toBeHidden()
      await expect(presenter.locator('.pv-overflow-warning')).toHaveCount(0)

      await presenter.keyboard.press('O')
      const blankThumbnail = presenter.locator('.so-thumbnail[data-slide-reference="2"] .so-thumbnail-content')
      await expect(blankThumbnail).toBeVisible()
      expect(await blankThumbnail.evaluate(element => element.innerHTML.trim())).toBe('')
      await presenter.keyboard.press('Escape')

      await presenter.keyboard.press('F')
      const localSlide = presenter.locator('.glimt-slide.is-active')
      await expect(localSlide).toBeVisible()
      expect(await localSlide.evaluate(element => element.innerHTML.trim())).toBe('')
      await expect(presenter.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
      await presenter.keyboard.press('F')

      await presenter.keyboard.press('ArrowRight')
      await expect(presenter.locator('.pv-progress-text')).toHaveText('3 / 3')
      await expect(audience.locator('.glimt-slide.is-active')).toContainText('B')

      await presenter.keyboard.press('ArrowLeft')
      await expect(presenter.locator('.pv-progress-text')).toHaveText('2 / 3')
      await expect(audience.locator('#status')).toHaveText('2 / 3')
      await expect(presenter.locator('.pv-current-preview .pv-slide-content')).toHaveText('')
      expect(await audience.locator('.glimt-slide.is-active').evaluate(element => element.innerHTML.trim())).toBe('')
      await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
      expect(overflowWarnings).toEqual([])
    } finally {
      await context.close()
      await fixtureServer.close()
    }
  })
}