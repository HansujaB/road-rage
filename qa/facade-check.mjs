import { chromium } from '@playwright/test'

const baseURL = process.argv[2] ?? 'http://127.0.0.1:5174/'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  await page.goto(baseURL)
  await page.getByRole('button', { name: 'Start shift' }).click()
  await page.getByRole('button', { name: 'Pause' }).waitFor()
  await page.screenshot({ path: 'qa/facade-after-still.png' })
  for (const [shot, dx, dy] of [['pan', -15, 0], ['crown', 0, -50], ['south', -480, 0]]) {
    await page.mouse.move(760,330)
    await page.mouse.down({button:'right'})
    await page.mouse.move(760+dx,330+dy,{steps:8})
    await page.mouse.up({button:'right'})
    await page.screenshot({ path: 'qa/facade-after-' + shot + '.png' })
  }
} finally {
  await browser.close()
}
