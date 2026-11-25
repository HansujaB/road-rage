import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--disable-webgl'] } })

test('explains when WebGL 2 is unavailable', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/needs WebGL 2/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start shift' })).toHaveCount(0)
})
