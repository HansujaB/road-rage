import { defineConfig } from '@playwright/test'

const preview = 'http://127.0.0.1:4173'
const baseURL = process.env.QA_BASE_URL ?? preview

export default defineConfig({
  testDir: './tests/e2e',
  // The shift suite belongs to the walking game's entry point on main.
  testIgnore: ['**/shift.spec.ts'],
  workers: 1,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    baseURL,
    channel: 'chrome',
    actionTimeout: 25_000,
    reducedMotion: 'no-preference',
    trace: { mode: 'retain-on-failure', screenshots: false },
    launchOptions: {
      args: process.env.QA_SOFTWARE_WEBGL ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : []
    }
  },
  webServer: process.env.QA_BASE_URL ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: preview,
    reuseExistingServer: !process.env.CI
  }
})
