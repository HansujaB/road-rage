import { chromium } from '@playwright/test'
import { setTimeout as delay } from 'node:timers/promises'

const baseURL = process.argv[2] ?? 'http://127.0.0.1:4173/'
const views = [
  { width: 1366, height: 768, mobile: false },
  { width: 390, height: 844, mobile: true },
  { width: 844, height: 390, mobile: true }
].filter(({ width, height }) => !process.argv[3] || process.argv[3] === `${width}x${height}`)
if (!views.length) throw new Error('Choose 1366x768, 390x844 or 844x390.')

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.env.QA_SOFTWARE_WEBGL ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : []
})

try {
  for (const { width, height, mobile } of views) {
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile
    })
    try {
      const page = await context.newPage()
      await page.addInitScript(() => {
        window.qaDrawCalls = 0
        const gl = WebGL2RenderingContext.prototype
        for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const draw = gl[name]
          gl[name] = function (...args) {
            window.qaDrawCalls++
            return draw.apply(this, args)
          }
        }
      })
      await page.goto(baseURL)
      const start = page.getByRole('button', { name: 'Start shift', exact: true })
      await start.waitFor({ timeout: 45_000 })
      const opening = await page.evaluate(async () => {
        await document.fonts.ready
        const assets = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        const gl = document.querySelector('canvas').getContext('webgl2')
        const debug = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          bundle: assets.map(asset => new URL(asset.name).pathname).find(path => path.endsWith('.js')),
          encodedBytes: assets.reduce((sum, asset) => sum + asset.encodedBodySize, 0),
          transferBytes: assets.reduce((sum, asset) => sum + asset.transferSize, 0),
          renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
        }
      })
      await start.click()
      const measurement = page.evaluate(() => new Promise(resolve => {
        const frameTimes = []
        const drawCalls = []
        let previous
        let started
        let draws = window.qaDrawCalls
        function frame(now) {
          started ??= now
          if (previous !== undefined) {
            frameTimes.push(now - previous)
            drawCalls.push(window.qaDrawCalls - draws)
          }
          draws = window.qaDrawCalls
          previous = now
          if (now - started < 30_000) requestAnimationFrame(frame)
          else resolve({ frameTimes, drawCalls })
        }
        requestAnimationFrame(frame)
      }))
      for (const key of ['w', 'd', 's', 'a', 'w', 'd', 's', 'a', 'w', 'd']) {
        await page.keyboard.down(key)
        await delay(3000)
        await page.keyboard.up(key)
      }
      const { frameTimes, drawCalls } = await measurement
      const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1]
      console.log(JSON.stringify({
        browser: browser.version(), viewport: `${width}×${height}`, ...opening,
        frames: frameTimes.length,
        medianFPS: Number((1000 / percentile(frameTimes, 0.5)).toFixed(1)),
        p95FrameMs: Number(percentile(frameTimes, 0.95).toFixed(1)),
        stallsOver50Ms: frameTimes.filter(ms => ms > 50).length,
        medianDrawCalls: percentile(drawCalls, 0.5),
        peakDrawCalls: Math.max(...drawCalls)
      }))
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
