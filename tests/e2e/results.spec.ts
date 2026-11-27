import { expect, test } from '@playwright/test'

const emptyGroup = { starters: 0, firstReached: 0, firstStopped: 0, secondReached: 0, secondStopped: 0 }

test('compares both quiz timings live without enrolling the viewer', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.clock.install({ time: new Date('2026-11-28T09:00:00Z') })
  let requests = 0
  let online = true
  let startedGame = false
  page.on('request', request => {
    if (request.method() !== 'GET' || /flagsmith|\.glb(?:$|\?)/i.test(request.url())) startedGame = true
  })
  await page.route('**/api/results', async route => {
    requests++
    if (!online) {
      await route.fulfill({ status: 503, body: '' })
      return
    }
    const first = requests === 1
    await route.fulfill({ json: {
      updatedAt: first ? '2026-11-28T09:00:00Z' : '2026-11-28T09:00:05Z',
      groups: {
        before_mission: first ? emptyGroup : { starters: 12, firstReached: 9, firstStopped: 6, secondReached: 4, secondStopped: 3 },
        at_the_sign: emptyGroup
      },
      analysis: first ? null : { analyzedAt: '2026-11-28T08:50:00Z', winProbability: .60, interval: [-.12, .24] }
    } })
  })
  await page.goto('/results')
  await expect(page.getByRole('heading', { name: 'Live results' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Quiz at the signs' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Waiting for the first')
  await expect(page.locator('#before_mission-firstStopped strong')).toHaveText('—')
  await page.clock.fastForward(5_000)
  const first = page.locator('#before_mission-firstStopped')
  await expect(first).toContainText('50%')
  await expect(first).toContainText('6 of 12 starters')
  const second = page.locator('#before_mission-secondStopped')
  await expect(second).toContainText('25%')
  await expect(second).toContainText('75% of those who reached it')
  await expect(page.getByRole('heading', { name: 'Too early to call' })).toBeVisible()
  await expect(page.locator('#updated')).toHaveAttribute('datetime', '2026-11-28T09:00:05Z')
  await expect(page.locator('#analyzed')).toHaveAttribute('datetime', '2026-11-28T08:50:00Z')
  await expect(page.locator('#analysis-detail')).toContainText(/[-−]12%/)

  online = false
  await page.clock.fastForward(5_000)
  await expect(page.getByRole('status')).toContainText('last available counts')
  await expect(first).toContainText('6 of 12 starters')
  online = true
  await page.clock.fastForward(5_000)
  await expect(page.locator('#status')).toBeEmpty()
  await page.screenshot({ path: test.info().outputPath('results-mobile.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  expect(startedGame).toBe(false)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const requestsBeforeHiding = requests
  await page.clock.fastForward(15_000)
  expect(requests).toBe(requestsBeforeHiding)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => requests).toBe(requestsBeforeHiding + 1)
  await page.setViewportSize({ width: 1100, height: 860 })
  await page.screenshot({ path: test.info().outputPath('results-desktop.png'), fullPage: true })
})

test('shows unavailable counts separately from a genuine zero', async ({ page }) => {
  await page.route('**/api/results', route => route.fulfill({ status: 503, body: '' }))
  await page.goto('/results')
  await expect(page.getByRole('status')).toContainText('Live counts are unavailable')
  await expect(page.locator('#at_the_sign-starters')).toHaveText('—')
  await expect(page.getByRole('link', { name: 'Back to game' })).toHaveAttribute('href', '/')
})
