import { expect, test } from '@playwright/test'
import { startFixtureServer } from './fixture-server'

test.describe('v0.4 hierarchical navigation', () => {
  test('uses the committed demo hierarchy for slide, section, Home and End movement', async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await expect(page.locator('.pv-progress-text')).toHaveText('1 / 19')

    const overview = page.locator('#slide-overview')
    const selectReference = async (reference: string) => {
      await page.keyboard.press('O')
      await overview.locator(`.so-thumbnail[data-slide-reference="${reference}"] .so-thumbnail-btn`).click()
    }
    const expectPositionReference = async (position: number, reference: string) => {
      await page.keyboard.press('O')
      await expect(overview.locator(`.so-thumbnail[data-slide-index="${position - 1}"]`))
        .toHaveAttribute('data-slide-reference', reference)
      await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-index', String(position - 1))
      await page.keyboard.press('Escape')
      await expect(page.locator('.pv-progress-text')).toHaveText(`${position} / 19`)
    }

    await expect(overview).toBeHidden()
    await selectReference('3.3')
    await expect(page.locator('.pv-progress-text')).toHaveText('12 / 19')
    await expectPositionReference(12, '3.3')
    await expect(page.locator('.pv-current-preview')).toContainText('The missing page')
    await expect(page.locator('.pv-next-preview')).toContainText('The clue is in the reply')

    await page.locator('#pv-toolbar-next').click()
    await expect(page.locator('.pv-progress-text')).toHaveText('13 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('The clue is in the reply')
    await expect(page.locator('.pv-next-preview')).toContainText('One example, several uses')

    await selectReference('3.3')
    await expect(page.locator('.pv-progress-text')).toHaveText('12 / 19')
    await expect(page.locator('.pv-next-preview')).toContainText('The clue is in the reply')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.pv-progress-text')).toHaveText('13 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('The clue is in the reply')
    await expectPositionReference(13, '3.3.1')

    await selectReference('3.3')
    await expect(page.locator('.pv-progress-text')).toHaveText('12 / 19')
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.pv-progress-text')).toHaveText('15 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('So what does Glimt look like?')
    await expectPositionReference(15, '4')

    await page.keyboard.press('Home')
    await expect(page.locator('.pv-progress-text')).toHaveText('1 / 19')
    await expect(page.locator('#pv-toolbar-prev')).toBeDisabled()
    await expectPositionReference(1, '1')
    await page.keyboard.press('End')
    await expect(page.locator('.pv-progress-text')).toHaveText('19 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('Present freely.')
    await expect(page.locator('#pv-toolbar-next')).toBeDisabled()
    await expectPositionReference(19, '5')

    await selectReference('4')
    await expect(page.locator('.pv-progress-text')).toHaveText('15 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('So what does Glimt look like?')
    await expectPositionReference(15, '4')
  })

  test('moves sequentially across all six heading ranks', async ({ page }) => {
    const markdown = [1, 2, 3, 4, 5, 6]
      .map(rank => `${'#'.repeat(rank)} Rank ${rank}`)
      .join('\n---\n')
    const fixtureServer = await startFixtureServer()
    try {
      await page.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route =>
        route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(markdown)}` })
      )
      await page.goto(`${fixtureServer.url}/?role=presenter&plain`)
      await page.waitForSelector('#presenter-view', { timeout: 10000 })

      await page.keyboard.press('O')
      const references = ['1', '1.1', '1.1.1', '1.1.1.1', '1.1.1.1.1', '1.1.1.1.1.1']
      for (let index = 0; index < references.length; index++) {
        await expect(page.locator(`#slide-overview .so-thumbnail[data-slide-index="${index}"]`))
          .toHaveAttribute('data-slide-reference', references[index])
      }
      await page.keyboard.press('Escape')

      for (let rank = 1; rank <= 6; rank++) {
        await expect(page.locator('.pv-progress-text')).toHaveText(`${rank} / 6`)
        await expect(page.locator('.pv-current-preview')).toContainText(`Rank ${rank}`)
        if (rank < 6) {
          await expect(page.locator('.pv-next-preview')).toContainText(`Rank ${rank + 1}`)
          await page.keyboard.press('ArrowRight')
        }
      }

      for (let rank = 6; rank > 1; rank--) {
        await page.keyboard.press('ArrowLeft')
        await expect(page.locator('.pv-progress-text')).toHaveText(`${rank - 1} / 6`)
      }
    } finally {
      await fixtureServer.close()
    }
  })

  test('Up from root 4 selects root 2 when roots 1 and 3 are hidden', async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await page.keyboard.press('O')
    const overview = page.locator('#slide-overview')

    for (const reference of ['1', '3']) {
      await overview.locator(`.so-thumbnail[data-slide-reference="${reference}"] .so-thumbnail-visibility-btn`).click()
    }
    await overview.locator('.so-thumbnail[data-slide-reference="4"] .so-thumbnail-btn').click()
    await expect(page.locator('.pv-progress-text')).toHaveText('15 / 19')
    await page.keyboard.press('O')
    await expect(overview.locator('.so-thumbnail[data-slide-index="14"]')).toHaveAttribute('data-slide-reference', '4')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('.pv-progress-text')).toHaveText('5 / 19')
    await expect(page.locator('.pv-current-preview')).toContainText('A matter of perspective')
    await page.keyboard.press('O')
    await expect(overview.locator('.so-thumbnail[data-slide-index="4"]')).toHaveAttribute('data-slide-reference', '2')
    await page.keyboard.press('Escape')
  })

  test('dedicated agenda independently resets for Right, toolbar Next and section Down', async ({ page }) => {
    const markdown = '# Opening\n---\n## Dagens program\n---\n# End'
    const fixtureServer = await startFixtureServer()
    try {
      await page.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route =>
        route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(markdown)}` })
      )
      await page.goto(`${fixtureServer.url}/?role=presenter&plain`)
      await page.waitForSelector('#presenter-view', { timeout: 10000 })

      const progress = page.locator('.pv-progress-text')
      const resetToOpening = async () => {
        await page.keyboard.press('O')
        await page.locator('#slide-overview .so-thumbnail[data-slide-reference="1"] .so-thumbnail-btn').click()
        await expect(progress).toHaveText('1 / 3')
      }

      await resetToOpening()
      await expect(page.locator('.pv-next-preview')).toContainText('Dagens program')
      await page.keyboard.press('ArrowRight')
      await expect(progress).toHaveText('2 / 3')
      await expect(page.locator('.pv-current-preview')).toContainText('Dagens program')

      await page.keyboard.press('O')
      await expect(page.locator('#slide-overview .so-thumbnail[data-slide-index="1"]'))
        .toHaveAttribute('data-slide-reference', '1.1')
      await page.keyboard.press('Escape')

      await resetToOpening()
      await page.locator('#pv-toolbar-next').click()
      await expect(progress).toHaveText('2 / 3')
      await expect(page.locator('.pv-current-preview')).toContainText('Dagens program')
      await page.keyboard.press('O')
      await expect(page.locator('#slide-overview .so-thumbnail[data-slide-index="1"]'))
        .toHaveAttribute('data-slide-reference', '1.1')
      await page.keyboard.press('Escape')

      await resetToOpening()
      await page.keyboard.press('ArrowDown')
      await expect(progress).toHaveText('3 / 3')
      await expect(page.locator('.pv-current-preview')).toContainText('End')
      await page.keyboard.press('O')
      await expect(page.locator('#slide-overview .so-thumbnail[data-slide-index="2"]'))
        .toHaveAttribute('data-slide-reference', '2')

      console.log(JSON.stringify({ agendaNavigation: [
        { reset: '1', command: 'ArrowRight', destination: '1.1', position: 2 },
        { reset: '1', command: 'toolbar Next', destination: '1.1', position: 2 },
        { reset: '1', command: 'ArrowDown', destination: '2', position: 3 }
      ] }))
    } finally {
      await fixtureServer.close()
    }
  })

  test('refreshes Next overflow badge after visibility-only hide and restore', async ({ browser }) => {
    const markdown = '# First\n---\n## Second\n---\n## Overflow\n\n' +
      'Big paragraph\n\n'.repeat(50) + '\n---\n# Fitting root'
    const fixtureServer = await startFixtureServer()
    const context = await browser.newContext()
    let servedFixtures = 0
    await context.route(/\/src\/demos\/introducing-glimt\.md\?.*raw/, route => {
      servedFixtures++
      return route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(markdown)}` })
    })
    const presenter = await context.newPage()
    const audience = await context.newPage()

    try {
      await presenter.goto(`${fixtureServer.url}/?role=presenter&plain`)
      await audience.goto(`${fixtureServer.url}/?role=audience&plain`)
      await expect(presenter.locator('.pv-overflow-summary')).toContainText('overflow')
      expect(servedFixtures).toBe(2)

      await presenter.keyboard.press('O')
      await presenter.locator('.so-thumbnail[data-slide-index="1"] .so-thumbnail-visibility-btn').click()
      await presenter.keyboard.press('Escape')

      await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 4')
      await expect(presenter.locator('.pv-next-preview')).toContainText('Overflow')
      await expect(presenter.locator('.pv-next-preview .pv-overflow-warning')).toContainText('Overflow')
      await expect(presenter.locator('.pv-next-preview .pv-slide-content p')).toHaveCount(50)
      const hiddenPreview = (await presenter.locator('.pv-next-preview').innerText()).slice(0, 60)
      const hiddenBadge = await presenter.locator('.pv-next-preview .pv-overflow-warning').innerText()
      await expect(audience.locator('#status')).toHaveText('1 / 4')
      await expect(audience.locator('.glimt-slide.is-active')).toContainText('First')

      await presenter.keyboard.press('O')
      await presenter.locator('.so-thumbnail[data-slide-index="1"] .so-thumbnail-visibility-btn').click()
      await presenter.keyboard.press('Escape')

      await expect(presenter.locator('.pv-next-preview')).toContainText('Second')
      await expect(presenter.locator('.pv-next-preview .pv-overflow-warning')).toHaveCount(0)
      const restoredPreview = await presenter.locator('.pv-next-preview').innerText()
      const restoredBadgeCount = await presenter.locator('.pv-next-preview .pv-overflow-warning').count()
      await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 4')

      await presenter.keyboard.press('O')
      await presenter.locator('.so-thumbnail[data-slide-index="1"] .so-thumbnail-visibility-btn').click()
      await presenter.locator('.so-thumbnail[data-slide-index="0"] .so-thumbnail-visibility-btn').click()
      await presenter.keyboard.press('Escape')

      await expect(presenter.locator('.pv-next-preview')).toContainText('Fitting root')
      await expect(presenter.locator('.pv-next-preview .pv-overflow-warning')).toHaveCount(0)
      const ancestorHiddenPreview = await presenter.locator('.pv-next-preview').innerText()
      await expect(audience.locator('#status')).toHaveText('1 / 4')
      await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
      await expect(audience.locator('.glimt-slide:visible')).toHaveCount(0)

      await presenter.keyboard.press('O')
      await presenter.locator('.so-thumbnail[data-slide-index="0"] .so-thumbnail-visibility-btn').click()
      await presenter.keyboard.press('Escape')

      await expect(presenter.locator('.pv-next-preview')).toContainText('Overflow')
      await expect(presenter.locator('.pv-next-preview .pv-overflow-warning')).toContainText('Overflow')
      const ancestorRestoredPreview = (await presenter.locator('.pv-next-preview').innerText()).slice(0, 60)
      const ancestorRestoredBadge = await presenter.locator('.pv-next-preview .pv-overflow-warning').innerText()
      await expect(presenter.locator('.pv-progress-text')).toHaveText('1 / 4')
      await expect(audience.locator('#status')).toHaveText('1 / 4')
      await expect(audience.locator('.glimt-slide.is-active')).toContainText('First')
      console.log(JSON.stringify({
        visibilityOnlyRefresh: { hiddenPreview, hiddenBadge, restoredPreview, restoredBadgeCount, ancestorHiddenPreview, ancestorRestoredPreview, ancestorRestoredBadge },
        presenterPosition: '1 / 4',
        audiencePosition: await audience.locator('#status').innerText()
      }))
    } finally {
      await context.close()
      await fixtureServer.close()
    }
  })

  test('keeps all four arrow keys in the Overview grid', async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await page.keyboard.press('O')
    const overview = page.locator('#slide-overview')
    const columns = await overview.locator('.so-grid').evaluate(grid =>
      getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
    )

    await page.keyboard.press('ArrowRight')
    await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-index', '1')
    await page.keyboard.press('ArrowDown')
    await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-index', String(1 + columns))
    await page.keyboard.press('ArrowLeft')
    await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-index', String(columns))
    await page.keyboard.press('ArrowUp')
    await expect(overview.locator('.so-thumbnail-selected')).toHaveAttribute('data-slide-index', '0')
    await expect(page.locator('.pv-progress-text')).toHaveText('1 / 19')
    await page.keyboard.press('Escape')
  })

  test('keeps local Presentation mode on the same document-order and section policy', async ({ page }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    await page.keyboard.press('F')
    await page.waitForSelector('#presentation', { timeout: 5000 })

    const activeSlide = page.locator('.glimt-slide.is-active')
    await expect(activeSlide).toContainText('Introducing Glimt')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('It started with Markdown')
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('A matter of perspective')
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('Introducing Glimt')

    await page.keyboard.press('PageDown')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('It started with Markdown')
    await page.keyboard.press('PageUp')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('Introducing Glimt')
    await page.keyboard.press('Space')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('It started with Markdown')
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('.glimt-slide.is-active')).toContainText('Introducing Glimt')
  })

  test('blackouts and recovers across Presenter and Audience windows, including all-hidden state', async ({ page, context }) => {
    await page.goto('/?role=presenter&plain')
    await page.waitForSelector('#presenter-view', { timeout: 10000 })
    const audience = await context.newPage()
    const audienceConsole: string[] = []
    audience.on('console', message => audienceConsole.push(message.text()))
    await audience.goto('/?role=audience&plain')
    await expect(audience.locator('#status')).toHaveText('1 / 19')

    await page.keyboard.press('O')
    const overview = page.locator('#slide-overview')
    const roots = overview.locator('.so-thumbnail[data-slide-depth="0"]')
    await expect(roots).toHaveCount(5)
    for (let index = 0; index < 5; index++) {
      await roots.nth(index).locator('.so-thumbnail-visibility-btn').click()
    }

    await expect(page.locator('.pv-progress-text')).toHaveText('1 / 19')
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(0, 0, 0)')

    const thumbnails = overview.locator('.so-thumbnail')
    const count = await thumbnails.count()
    for (let index = 0; index < count; index++) {
      const thumbnail = thumbnails.nth(index)
      if (await thumbnail.getAttribute('data-slide-depth') !== '0') {
        await thumbnail.locator('.so-thumbnail-visibility-btn').click()
      }
    }
    await expect(overview.locator('.so-thumbnail[data-explicit-hidden="true"]')).toHaveCount(19)
    await expect(overview.locator('.so-thumbnail-visibility-btn:enabled')).toHaveCount(19)
    await expect(overview.locator('.so-thumbnail-btn:enabled')).toHaveCount(0)
    await overview.locator('.so-show-all-btn').focus()
    await page.keyboard.press('Tab')
    expect(await overview.evaluate(root => root.contains(document.activeElement))).toBe(true)

    await overview.locator('.so-close-btn').click()
    await expect(page.locator('#pv-toolbar-prev')).toBeDisabled()
    await expect(page.locator('#pv-toolbar-next')).toBeDisabled()
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(0, 0, 0)')

    await page.keyboard.press('O')
    await page.locator('.so-show-all-btn').click()
    await expect(page.locator('.so-thumbnail[data-explicit-hidden="true"]')).toHaveCount(0)
    await expect(audience.locator('#slides')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(audience.locator('.glimt-slide.is-active')).toContainText('Introducing Glimt')

    const rootOne = page.locator('.so-thumbnail[data-slide-reference="1"]')
    const childOne = page.locator('.so-thumbnail[data-slide-reference="1.1"]')
    await rootOne.locator('.so-thumbnail-visibility-btn').click()
    await expect(childOne).toHaveAttribute('data-inherited-hidden', 'true')
    await expect(childOne).toHaveAttribute('data-explicit-hidden', 'false')
    await expect(childOne.locator('.so-thumbnail-btn')).toBeDisabled()
    await page.locator('.so-thumbnail[data-slide-reference="2"] .so-thumbnail-btn').click()
    await expect(page.locator('.pv-current-preview')).toContainText('A matter of perspective')
    await expect(audience.locator('.glimt-slide.is-active')).toContainText('A matter of perspective')

    await page.keyboard.press('O')
    const restoredRootOne = page.locator('#slide-overview .so-thumbnail[data-slide-reference="1"]')
    const restoredChildOne = page.locator('#slide-overview .so-thumbnail[data-slide-reference="1.1"]')
    await restoredChildOne.locator('.so-thumbnail-visibility-btn').click()
    await restoredRootOne.locator('.so-thumbnail-visibility-btn').click()
    await expect(restoredChildOne).toHaveAttribute('data-inherited-hidden', 'false')
    await expect(restoredChildOne).toHaveAttribute('data-explicit-hidden', 'true')

    await page.locator('.so-show-all-btn').click()
    await expect(restoredChildOne).toHaveAttribute('data-explicit-hidden', 'false')
    expect(audienceConsole.some(message => /RANK_GAP|EMPTY_DOCUMENT/.test(message))).toBe(false)
    await audience.close()
  })
})