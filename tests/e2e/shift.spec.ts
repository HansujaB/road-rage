import { expect, test, type CDPSession, type Locator, type Page, type TestInfo } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

function button(page: Page | Locator, name: string | RegExp) {
  return page.getByRole('button', { name, exact: typeof name === 'string' })
}

function heading(page: Page, name: string) {
  return page.getByRole('heading', { name, exact: true })
}

type Character = 'Jason Duval' | 'Lucia Caminos'
type Activate = (control: Locator) => Promise<void>

const keyboard: Activate = control => control.press('Enter')
const tap: Activate = control => control.tap()

function character(page: Page, name: Character) {
  return page.getByRole('radio', { name, exact: true })
}

function district(page: Page, name: Character) {
  return page.getByLabel(`Vice City waterfront — playing as ${name}`, { exact: true })
}

function gateBook(page: Page) {
  return page.locator('.gate-book')
}

async function capture(page: Page, info: TestInfo, name: string) {
  const path = process.env.QA_CAPTURE_DIR ? resolve(process.env.QA_CAPTURE_DIR, `${name}.png`) : info.outputPath(`${name}.png`)
  if (process.env.QA_CAPTURE_DIR) await mkdir(process.env.QA_CAPTURE_DIR, { recursive: true })
  await page.screenshot({ path, timeout: 25_000 })
  await info.attach(name, { path, contentType: 'image/png' })
}

async function screenBounds(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new Error(`${selector} is outside the visible game layout.`)
  return box
}

// Count animation time so the walking route also works with a slow software renderer.
function animationSeconds(page: Page, duration: number) {
  return page.evaluate(duration => new Promise<void>(resolve => {
    let elapsed = 0
    let previous = performance.now()
    function frame(now: number) {
      elapsed += Math.min(0.08, Math.max(0, (now - previous) / 1000))
      previous = now
      if (elapsed >= duration) resolve()
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }), duration)
}

async function walk(page: Page, key: string, stop: number | (() => Promise<void>), run = false) {
  if (run) await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try {
    if (typeof stop === 'number') await animationSeconds(page, stop)
    else await stop()
  } finally {
    await page.keyboard.up(key)
    if (run) await page.keyboard.up('Shift')
  }
}

async function desktopUse(page: Page, equipment: 'switchbox' | 'scanner') {
  await expect(button(page, new RegExp(`Inspect ${equipment}`))).toBeVisible()
  await page.keyboard.press('e')
}

async function expectUnavailable(control: Locator) {
  await expect.poll(async () => await control.isVisible() && await control.isEnabled()).toBe(false)
}

async function readyForRush(page: Page, activate: Activate, evidence?: TestInfo) {
  const practice = page.getByRole('region', { name: 'A little practice' })
  const dispatch = button(practice, 'Send next wave')
  const moveRider = button(practice, 'Move one rider to B')
  await expect(practice).toBeVisible()
  await expectUnavailable(button(practice, 'Continue'))
  if (evidence) await animationSeconds(page, 1.7)
  await expect(practice.getByLabel('Stand A: 5 seats, 6 riders waiting, 0 boarded')).toBeVisible()
  await activate(dispatch)
  await expect(practice.getByLabel('Stand A: 5 seats, 1 riders waiting, 5 boarded')).toBeVisible()
  await expect(practice).toContainText('Five seats served five riders.')
  if (evidence) await capture(page, evidence, '16-guided-taxi-stranded')
  await expectUnavailable(button(practice, 'Continue'))
  await activate(moveRider)
  await expect(practice.getByLabel(/Stand B: \d+ seats, 1 riders waiting, 0 boarded/)).toBeVisible()
  await activate(dispatch)
  await expect(practice.getByLabel(/Stand B: \d+ seats, 0 riders waiting, 1 boarded/)).toBeVisible()
  await activate(button(practice, 'Continue'))
  await expect(page.getByRole('slider')).toHaveValue('6')
}

async function setSplit(page: Page, splitA: number) {
  const slider = page.getByRole('slider')
  await slider.press('Home')
  for (let rider = 0; rider < splitA; rider++) await slider.press('ArrowRight')
  await expect(slider).toHaveValue(String(splitA))
}

async function openPierTest(page: Page, activate: Activate, evidence?: TestInfo) {
  const trace = page.getByRole('region', { name: 'Follow the signal' })
  const goToScanner = button(trace, 'Continue to scanner')
  await expect(trace).toBeVisible()
  await expectUnavailable(goToScanner)
  await activate(button(trace, 'Send request'))
  await expect(trace).toContainText('TX-001')
  await activate(button(trace, 'Record admission'))
  await expect(trace).toContainText('PIER-001')
  await activate(button(trace, 'Send reply'))
  await expect(trace).toContainText('The reply disappeared.')
  await expectUnavailable(button(trace, 'Show retry'))
  await expectUnavailable(goToScanner)
  await activate(button(trace, 'Check gate book'))
  await expect(gateBook(page)).toContainText('PIER-001')
  if (evidence) await capture(page, evidence, '17-guided-scanner-gate-book')
  await activate(button(trace, 'Show retry'))
  await expect(trace).toContainText('TX-002')
  await expect(trace).toContainText('PIER-002')
  await activate(goToScanner)
  await expect(heading(page, 'Repair the crossing')).toBeVisible()
}

async function checkGateBook(page: Page, activate: Activate, band: 'BAND-01' | 'BAND-02') {
  await expect(page.getByText('The confirmation light went dark. Check the gate book before resending.', { exact: true })).toBeVisible()
  await expect(gateBook(page)).toHaveCount(0)
  await expectUnavailable(button(page, 'Resend'))
  await activate(button(page, 'Inspect'))
  await expect(page.getByText(`GATE BOOK / ${band}`, { exact: true })).toBeVisible()
  if (band === 'BAND-02') await expect(page.getByText('No entry for this band.', { exact: true })).toBeVisible()
  await expect(button(page, 'Resend')).toBeEnabled()
}

async function start(page: Page, name: Character, activate: Activate, resumed = false) {
  const startShift = button(page, resumed ? 'Continue shift' : 'Start shift')
  await expect(startShift).toBeVisible({ timeout: 45_000 })
  await expect(character(page, name)).toBeChecked()
  await activate(startShift)
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(district(page, name)).toBeVisible()
}

test('Jason completes both lessons on keyboard, restores his shift and replays', async ({ page }, info) => {
  const player = 'Jason Duval'
  await page.setViewportSize({ width: 1366, height: 768 })
  const browserErrors: string[] = []
  const models = new Set<string>()
  page.on('pageerror', error => browserErrors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()) })
  page.on('response', response => {
    const name = new URL(response.url()).pathname
    if (name.endsWith('.glb') && response.ok()) models.add(name)
    if (response.status() >= 400) browserErrors.push(`${response.status()} ${name}`)
  })
  await page.goto('/')
  await expect(button(page, 'Start shift')).toBeVisible({ timeout: 45_000 })
  const lucia = character(page, 'Lucia Caminos')
  const jason = character(page, player)
  await expect(lucia).toBeChecked()
  await lucia.focus()
  for (const next of [jason, lucia, jason]) {
    await page.keyboard.press('ArrowRight')
    await expect(next).toBeChecked()
    await expect(next).toBeFocused()
  }
  await expect(page.getByText(/so Lucia and the instruments make the crossing/i)).toBeVisible()
  await expect(button(page, 'Pause')).toHaveCount(0)
  await page.reload()
  await expect(button(page, 'Start shift')).toBeVisible({ timeout: 45_000 })
  await expect(jason).toBeChecked()
  await capture(page, info, '01-jason-selected')
  await start(page, player, keyboard)
  await expect(page.getByText(/find the amber split box/i)).toBeVisible()
  const route = page.locator('[data-route]')
  await expect(route).toHaveText(/Curb switchbox · 19 m · .*Ahead/i)
  await expect(button(page, /Inspect switchbox/)).toHaveCount(0)
  await page.keyboard.press('e')
  await expect(heading(page, 'A little practice')).toHaveCount(0)
  await capture(page, info, '02-jason-spawn')

  // One right-drag aligns the spawn camera with the boulevard, then the route follows the streets.
  await page.mouse.move(760, 330)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(693, 330, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  await walk(page, 'w', 2.65, true)
  await walk(page, 'd', 1.12, true)
  await desktopUse(page, 'switchbox')
  await readyForRush(page, keyboard, info)
  await setSplit(page, 5)
  await keyboard(button(page, 'Send next wave'))
  await expect(page.getByText(/A still has 4 riders waiting.*no spare seat/i)).toBeVisible()
  await capture(page, info, '03-taxi-stalled')
  await keyboard(button(page, 'Rewind dispatch'))
  await setSplit(page, 4)
  await keyboard(button(page, 'Send next wave'))
  await expect(heading(page, 'Dispatch receipt')).toBeVisible()
  await expect(page.getByText(/First split\s+5 \/ 7[\s\S]+Clearing split\s+4 \/ 8[\s\S]+Waiting after four waves\s+A 0 · B 0/)).toBeVisible()
  await expect(page.locator('.receipt-copy')).toContainText('Load balancing routes requests to servers with spare capacity')
  await capture(page, info, '04-taxi-cleared')
  await keyboard(button(page, 'Continue to the pier'))
  await expect(page.getByText(/follow the promenade/i)).toBeVisible()
  await expect(route).toHaveText(/Pier scanner · \d+ m ·/i)
  await walk(page, 'd', 6.72, true)
  await walk(page, 'w', () => expect(button(page, /Inspect scanner/)).toBeVisible(), true)
  await desktopUse(page, 'scanner')
  await openPierTest(page, keyboard, info)

  const receipt = page.getByRole('checkbox', { name: 'File receipt on admission' })
  const band = 'BAND-01'
  const pendingAdmission = `${band} · ${band} · Gate opened · PIER-001 · No confirmation`
  await expect(heading(page, 'Repair the crossing')).toBeFocused()
  for (const control of [button(page, 'Watch'), button(page, 'Back'), button(page, 'New transmission number'), button(page, 'Boarding number'), receipt, button(page, 'Run crossing')]) {
    await page.keyboard.press('Tab')
    await expect(control).toBeFocused()
  }
  await keyboard(button(page, 'Boarding number'))
  await expect(receipt).not.toBeChecked()
  await keyboard(button(page, 'Run crossing'))
  await checkGateBook(page, keyboard, band)
  await expect(gateBook(page)).toContainText('No receipt filed')
  await keyboard(button(page, 'Resend'))
  await expect(page.getByText(`${band} · ${band} · Duplicate admission`, { exact: true })).toBeVisible()
  await expect(page.getByText(/there was no receipt for the gate to return\. The band was admitted twice\./i)).toBeVisible()
  await capture(page, info, '05-scanner-duplicate')
  await keyboard(button(page, 'Reset test'))
  await receipt.press('Space')
  await expect(receipt).toBeChecked()
  await keyboard(button(page, 'Run crossing'))
  await expect(page.getByText(`${band} · ${band} · No confirmation`, { exact: true })).toBeVisible()
  await checkGateBook(page, keyboard, band)
  await expect(page.getByText(pendingAdmission, { exact: true })).toBeVisible()

  await page.reload()
  await start(page, player, keyboard, true)
  await desktopUse(page, 'scanner')
  await expect(page.getByText(pendingAdmission, { exact: true })).toBeVisible()
  await expect(gateBook(page)).toContainText('PIER-001')
  await expect(button(page, 'Resend')).toBeEnabled()
  await capture(page, info, '06-scanner-restored')
  await keyboard(button(page, 'Resend'))
  await expect(page.getByText(/Returned PIER-001 · Gate stayed closed/i)).toBeVisible()
  await keyboard(button(page, 'Run crossing'))
  await checkGateBook(page, keyboard, 'BAND-02')
  await keyboard(button(page, 'Watch'))
  await animationSeconds(page, 0.4)
  await capture(page, info, '07-ferry-at-pier')
  await keyboard(button(page, 'Expand'))
  await keyboard(button(page, 'Resend'))
  await expect(heading(page, 'Your shift, in receipts')).toBeVisible()
  const endReceipt = page.locator('.receipt-copy')
  await expect(endReceipt).toContainText('2 admissions · 2 confirmations')
  await expect(endReceipt).toContainText(`${band} PIER-001`)
  await expect(endReceipt).toContainText('BAND-02 PIER-002')
  await expect(endReceipt).toContainText('Idempotency means a retry with the same boarding number can return the filed receipt')
  const receiptBody = await screenBounds(page, '.sheet-body')
  const receiptCopy = await screenBounds(page, '.receipt-copy')
  expect(receiptCopy.y).toBeGreaterThanOrEqual(receiptBody.y)
  await capture(page, info, '08-final-receipts')
  await keyboard(button(page, 'Watch'))
  await expect(page.getByText(/Two tickets\. Two passengers\. We.re clear\./i)).toBeVisible()
  await animationSeconds(page, 2.1)
  const signOff = await screenBounds(page, '.radio-caption')
  const collapsedTray = await screenBounds(page, '.equipment')
  expect(signOff.y + signOff.height).toBeLessThanOrEqual(collapsedTray.y)
  await capture(page, info, '09-ferry-departure')

  await page.keyboard.press('Escape')
  await expect(page.locator('#district')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(heading(page, 'Take a breath.')).toBeVisible()
  await keyboard(button(page, 'Sound on'))
  await keyboard(button(page, 'Reduced motion off'))
  await page.reload()
  await expect(button(page, /Sound off/)).toBeVisible({ timeout: 45_000 })
  await start(page, player, keyboard, true)
  await expect(page.getByText(/Shift complete/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Reduced motion on')).toBeVisible()
  await keyboard(button(page, 'Resume shift'))
  await desktopUse(page, 'scanner')
  await expect(page.getByText(/2 admissions · 2 confirmations/)).toBeVisible()
  await keyboard(button(page, 'Replay dispatch'))
  await expect(page.getByText(/clear both taxi queues/i)).toBeVisible()
  await walk(page, 'w', 2.83, true)
  await desktopUse(page, 'switchbox')
  await setSplit(page, 3)
  await keyboard(button(page, 'Send next wave'))
  await expect(heading(page, 'Your shift, in receipts')).toBeVisible()
  await expect(page.getByText(/2 admissions · 2 confirmations/)).toBeVisible()
  await keyboard(button(page, 'Replay scanner'))
  await expect(page.getByText(/follow the promenade/i)).toBeVisible()
  await walk(page, 'w', 0.30)
  await desktopUse(page, 'scanner')
  await openPierTest(page, keyboard)
  await expect(page.getByText('ADMISSIONS').locator('..').locator('strong')).toHaveText('0')
  expect([...models].sort()).toEqual(['/art/booth.glb', '/art/ferry.glb', '/art/taxi.glb'])
  expect(browserErrors).toEqual([])
})

type Finger = { x: number; y: number; id: number }

function touch(session: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', touchPoints: Finger[] = []) {
  return session.send('Input.dispatchTouchEvent', { type, touchPoints })
}

async function thumbstick(page: Page, session: CDPSession, start: Finger, direction: { x: number; y: number }, stop: number | (() => Promise<void>)) {
  await touch(session, 'touchStart', [start])
  await expect(page.locator('.game-thumbstick')).toBeVisible()
  await touch(session, 'touchMove', [{ ...start, x: start.x + direction.x, y: start.y + direction.y }])
  try {
    if (typeof stop === 'number') await animationSeconds(page, stop)
    else await stop()
  } finally {
    await touch(session, 'touchEnd')
  }
  await expect(page.locator('.game-thumbstick')).toBeHidden()
}

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

  test('Lucia completes both lessons by touch and operates the scanner in landscape', async ({ page }, info) => {
    const player = 'Lucia Caminos'
    await page.setViewportSize({ width: 844, height: 390 })
    await page.goto('/')
    const session = await page.context().newCDPSession(page)
    await button(page, 'Controls').tap({ timeout: 45_000 })
    await expect(page.getByText('Left thumbstick')).toBeVisible()
    await expect(page.getByText('Tap Jump or Use')).toBeVisible()
    const guideIsInView = async () => {
      const controls = await screenBounds(page, '#title-controls')
      return controls.y >= 0 && controls.y + controls.height <= 390
    }
    if (!(await guideIsInView())) {
      const finger = { x: 700, y: 340, id: 3 }
      await touch(session, 'touchStart', [finger])
      for (const y of [300, 255, 205]) await touch(session, 'touchMove', [{ ...finger, y }])
      await touch(session, 'touchEnd')
    }
    await expect.poll(guideIsInView).toBe(true)
    await capture(page, info, '13-phone-landscape-controls')
    await button(page, 'Hide controls').tap()
    await page.setViewportSize({ width: 390, height: 844 })
    const picker = page.getByRole('group', { name: 'Play as' })
    for (const next of ['Jason Duval', player] as const) {
      await picker.getByText(next, { exact: true }).tap()
      await expect(character(page, next)).toBeChecked()
    }
    await expect(page.getByText(/so Jason and the instruments make the crossing/i)).toBeVisible()
    await capture(page, info, '15-lucia-selected')
    await start(page, player, tap)
    await expect(button(page, 'JUMP')).toBeVisible()
    const origin = { x: 96, y: 600, id: 1 }
    const look = { x: 335, y: 330, id: 2 }
    await touch(session, 'touchStart', [origin, look])
    await expect(page.locator('.game-thumbstick')).toBeVisible()
    await touch(session, 'touchMove', [{ ...origin, y: 582 }, { ...look, x: 268 }])
    await animationSeconds(page, 0.35)
    await capture(page, info, '10-phone-thumbstick')
    await touch(session, 'touchCancel')
    await expect(page.locator('.game-thumbstick')).toBeHidden()
    await button(page, 'JUMP').tap()
    await animationSeconds(page, 0.95)
    await thumbstick(page, session, origin, { x: 54, y: 0 }, 1.10)
    await thumbstick(page, session, origin, { x: 0, y: -54 }, () => expect(button(page, /Inspect switchbox/)).toBeVisible())
    await button(page, /Inspect switchbox/).tap()
    await readyForRush(page, tap)
    await capture(page, info, '11-phone-taxi-sheet')

    const slider = page.getByRole('slider')
    await slider.scrollIntoViewIfNeeded()
    const bounds = await slider.boundingBox()
    if (!bounds) throw new Error('The rider split slider is outside the sheet.')
    await page.touchscreen.tap(bounds.x + 9 + (bounds.width - 18) * 4 / 12, bounds.y + bounds.height / 2)
    await expect(slider).toHaveValue('4')
    await button(page, 'Send next wave').tap()
    await expect(heading(page, 'Dispatch receipt')).toBeVisible()
    await button(page, 'Continue to the pier').tap()
    await thumbstick(page, session, origin, { x: 54, y: 0 }, 6.60)
    await thumbstick(page, session, origin, { x: 0, y: -54 }, () => expect(button(page, /Inspect scanner/)).toBeVisible())
    await button(page, /Inspect scanner/).tap()
    await openPierTest(page, tap)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(heading(page, 'Repair the crossing')).toBeVisible()
    await button(page, 'Boarding number').tap()
    const receipt = page.getByRole('checkbox', { name: 'File receipt on admission' })
    if (!(await receipt.isChecked())) await receipt.tap()
    await button(page, 'Run crossing').tap()
    await checkGateBook(page, tap, 'BAND-01')
    await button(page, 'Resend').scrollIntoViewIfNeeded()
    await capture(page, info, '12-phone-landscape-scanner')
    await button(page, 'Resend').tap()
    await expect(page.getByText(/Returned PIER-001 · Gate stayed closed/i)).toBeVisible()
    await button(page, 'Run crossing').tap()
    await checkGateBook(page, tap, 'BAND-02')
    await button(page, 'Resend').tap()
    await expect(heading(page, 'Your shift, in receipts')).toBeVisible()
    await expect(page.getByText(/Shift complete/)).toBeVisible({ timeout: 35_000 })
  })
})

