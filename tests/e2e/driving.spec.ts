import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const stage = (page: Page) => page.locator('#hud')
const use = (page: Page) => page.locator('[data-do="use"]')
const speed = (page: Page) => page.locator('[data-value="speed"]')
const participantKey = 'road-rage.quiz-timing.v1:' + (process.env.VITE_FLAGSMITH_ENVIRONMENT_ID || 'offline')

async function seedParticipant(page: Page, variant: 'before_mission' | 'at_the_sign') {
  await page.route('**/api/experiment', route => route.fulfill({ json: { ok: true } }))
  await page.route('**/*.flagsmith.com/**', route => route.abort())
  await page.addInitScript(({ key, variant }) => {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, JSON.stringify({
      id: crypto.randomUUID(), variant, quiz: 0, finished: false,
      events: ['enrolled'], posted: ['enrolled'], tracked: ['enrolled'],
    }))
  }, { key: participantKey, variant })
}

async function participant(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), participantKey)
}

async function savedCareer(page: Page, completed: number[]) {
  await page.addInitScript(finished => {
    if (sessionStorage.getItem('test-career-seeded')) return
    sessionStorage.setItem('test-career-seeded', '1')
    localStorage.setItem('road-rage-india.career.v1', JSON.stringify({
      completed: finished, cash: 6000, reputation: 24, xp: 400
    }))
  }, completed)
}

async function startIntro(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start mission', exact: true }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'intro')
}

async function skipIntro(page: Page) {
  await page.getByRole('button', { name: 'Skip intro' }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'foot')
}

/** Hold a real virtual pedal or D-pad direction until its observable effect. */
async function holdTouchUntil(page: Page, button: Locator, effect: () => Promise<void>) {
  const rect = await button.boundingBox()
  if (!rect) throw new Error('Touch control is outside the viewport')
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }]
  })
  try { await effect() }
  finally {
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await client.detach()
  }
}

async function walkForwardToAction(page: Page, touch: boolean, action: string) {
  const ready = async () => {
    await page.waitForFunction(text => {
      const button = document.querySelector<HTMLButtonElement>('[data-do="use"]')
      return button && !button.hidden && !button.disabled && button.textContent?.includes(text)
    }, action)
  }
  if (touch) {
    await holdTouchUntil(page, page.getByRole('button', { name: 'Walk forward', exact: true }), ready)
  } else {
    await page.keyboard.down('w')
    try { await ready() } finally { await page.keyboard.up('w') }
  }
}

async function leaveHomeAndBoard(page: Page, { home, touch = false, capture = false }: {
  home: boolean; touch?: boolean; capture?: boolean
}) {
  const interact = async () => {
    if (touch) await use(page).tap()
    else await page.keyboard.press('e')
  }

  if (home) {
    await expect(stage(page)).toContainText('18 Palmetto Lane')
    if (capture) await page.screenshot({ path: test.info().outputPath('palmetto-home.png') })
    await page.keyboard.press('e')
    await expect(stage(page)).toHaveAttribute('data-screen', 'foot')
    await walkForwardToAction(page, touch, 'Leave home')
    await interact()
    await expect(page.locator('[data-place]')).toHaveText('Palmetto Lane')
  }
  await walkForwardToAction(page, touch, 'Open driver')
  await expect(use(page)).toContainText(/open/i)
  await interact()
  // Opening the door and taking the seat are distinct player actions.
  await expect(use(page)).toContainText(/sit|get in|enter|seat/i)
  await expect(use(page)).toBeEnabled()
  await expect(stage(page)).toHaveAttribute('data-screen', 'foot')
  if (capture) await page.screenshot({ path: test.info().outputPath('open-driver-door.png') })
  await interact()
  await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
  await expect(speed(page)).toHaveText('0')
}

async function driveToLesson(page: Page, button: Locator, cruise: number) {
  const deadline = Date.now() + 45_000
  let gas = false
  try {
    while (Date.now() < deadline) {
      const kmh = await page.evaluate(() => document.querySelector('[data-value="speed"]')?.textContent)
      if (kmh == null) break
      const accelerate = Number(kmh) < cruise
      if (accelerate && !gas) await page.keyboard.down('w')
      if (!accelerate && gas) await page.keyboard.up('w')
      gas = accelerate
      await page.waitForTimeout(120)
    }
  } finally { await page.keyboard.up('w') }
  await expect(button).toBeVisible()
}

// Drive with the keyboard and the same speedometer, signal and distance cues as the player.
async function finishFirstRoute(page: Page) {
  let pedal = ''
  const roadsideAnswers: string[] = []
  let clearedToEnter = false
  let crossingWait = 0
  const held = async (next: string) => {
    if (pedal === next) return
    if (pedal) await page.keyboard.up(pedal)
    if (next) await page.keyboard.down(next)
    pedal = next
  }
  const deadline = Date.now() + 200_000
  try {
    while (Date.now() < deadline) {
      const state = await page.evaluate(() => ({
        screen: document.querySelector<HTMLElement>('#hud')?.dataset.screen,
        target: document.querySelector('[data-value="target"]')?.textContent ?? '',
        speed: Number(document.querySelector('[data-value="speed"]')?.textContent ?? '0')
      }))
      if (state.screen === 'report') break
      if (state.screen === 'encounter') {
        await held('')
        const answer = page.getByRole('button', { name: /^(Find another way|Stay at or below 40 km\/h|Slow down and give way)$/ })
        roadsideAnswers.push(await answer.innerText())
        await answer.click()
        continue
      }
      const distance = Number(state.target.match(/(\d+) m$/)?.[1] ?? '100')
      const signalLine = state.target.includes('Traffic signal') && distance <= 7
      if (signalLine && state.target.includes('green')) clearedToEnter = true
      const crossing = state.target.includes('Zebra crossing') && distance <= 30
      const yielding = crossing && distance <= 7 && crossingWait < 6500
      if (yielding && state.speed === 0) crossingWait += 150
      const stop = (state.target.includes('Stop line') && distance <= 7) ||
        (signalLine && !clearedToEnter) || yielding || (state.target.includes('Motor Works') && distance <= 5)
      const cruise = distance > 30 ? 39 : crossing ? 7 : 12
      if (stop) await held(state.speed > 0 || pedal === 's' ? 's' : '')
      else if (state.speed > cruise + 2) await held('s')
      else if (state.speed < cruise - 2) await held('w')
      else if (state.speed >= cruise || pedal === 's') await held('')
      await page.clock.fastForward(distance > 35 ? 350 : 150)
    }
  } finally { await held('') }
  await expect(page.getByRole('heading', { name: 'Mission passed' })).toBeVisible()
  return roadsideAnswers
}

test('Jason walks out from home, drives to Motor Works and hands the story to Lucia', async ({ page }) => {
  const errors: string[] = []
  await seedParticipant(page, 'at_the_sign')
  await page.setViewportSize({ width: 800, height: 500 })
  await page.clock.install({ time: new Date('2025-01-01T09:00:00Z') })
  const loadedModels = new Set<string>()
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    const model = new URL(response.url()).pathname.match(/\/art\/(jason|lucia|fastback)\.glb$/)
    if (model && response.ok()) loadedModels.add(model[1])
  })
  page.on('console', message => {
    if (/Using the (lightweight (jason|lucia) figure|compact backup car)/.test(message.text())) errors.push(message.text())
  })
  await startIntro(page)
  await expect(stage(page)).toContainText(/Jason/i)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Begin mission' }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'foot')
  await leaveHomeAndBoard(page, { home: true, capture: true })
  await expect(stage(page)).toContainText(/Jason/i)
  await driveToLesson(page, page.getByRole('button', { name: 'Come to a full stop' }), 38)
  await expect(stage(page)).toHaveAttribute('data-screen', 'encounter')
  await expect(page.getByRole('button', { name: 'Accelerate' })).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('roadside-stop-lesson.png') })
  await page.getByRole('button', { name: 'Roll through slowly' }).click()
  await expect(page.getByRole('status')).toContainText(/stop/i)
  await page.getByRole('button', { name: 'Come to a full stop' }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Keep driving' }).click()
  await page.clock.pauseAt(new Date('2025-01-01T10:00:00Z'))
  expect(await finishFirstRoute(page)).toEqual(['Find another way', 'Stay at or below 40 km/h', 'Slow down and give way'])
  await expect.poll(() => participant(page)).toMatchObject({
    finished: true, events: ['enrolled', 'first_reached', 'first_stopped', 'second_reached', 'second_missed'],
  })
  await page.clock.resume()
  await page.getByRole('button', { name: 'Play as Lucia' }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'intro')
  await expect(stage(page)).toContainText(/Lucia/i)
  await skipIntro(page)
  await expect(page.locator('[data-cast]')).toContainText(/Lucia/i)
  await expect(page.locator('[data-place]')).toHaveText('Motor Works')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bumper to Bumper' })).toBeVisible()
  expect(errors).toEqual([])
  expect([...loadedModels].sort()).toEqual(['fastback', 'jason', 'lucia'])
})

test('upfront quiz resumes on its next question and keeps the full drive free of lesson popups', async ({ page }) => {
  await seedParticipant(page, 'before_mission')
  await page.setViewportSize({ width: 800, height: 500 })
  await page.clock.install({ time: new Date('2025-01-01T09:00:00Z') })
  await startIntro(page)
  await page.getByRole('button', { name: 'Skip intro' }).click()
  const quiz = page.getByRole('region', { name: 'Test your road sense' })
  await expect(quiz).toContainText('1 / 4')
  await quiz.getByRole('button', { name: 'Roll through slowly' }).click()
  await expect(quiz.getByRole('status')).toContainText('complete stop')
  await quiz.getByRole('button', { name: 'Come to a full stop' }).click()
  await expect.poll(async () => (await participant(page)).quiz).toBe(1)
  await page.reload()
  await page.getByRole('button', { name: 'Start mission', exact: true }).click()
  await expect(quiz).toContainText('2 / 4')
  for (const answer of ['Find another way', 'Stay at or below 40 km/h', 'Slow down and give way']) {
    await quiz.getByRole('button', { name: answer }).click()
  }
  await expect(stage(page)).toHaveAttribute('data-screen', 'foot')
  await leaveHomeAndBoard(page, { home: true })
  await page.clock.pauseAt(new Date('2025-01-01T10:00:00Z'))
  expect(await finishFirstRoute(page)).toEqual([])
  await expect.poll(() => participant(page)).toMatchObject({
    finished: true, quiz: 4, events: ['enrolled', 'first_reached', 'first_stopped', 'second_reached', 'second_missed'],
  })
})

test('Lucia counts one gap and answers once at the auto stand, including after a retry', async ({ page }) => {
  await savedCareer(page, [1])
  await page.setViewportSize({ width: 800, height: 500 })
  await startIntro(page)
  await skipIntro(page)
  await leaveHomeAndBoard(page, { home: false })

  const count = page.getByRole('button', { name: 'Start count', exact: true })
  await driveToLesson(page, count, 17)
  await count.dblclick()
  await expect(stage(page)).toHaveAttribute('data-screen', 'encounter')
  await page.keyboard.press('Escape')
  const resume = page.getByRole('button', { name: 'Keep driving' })
  await expect(resume).toBeVisible()
  await page.waitForTimeout(3200)
  await expect(stage(page)).toHaveAttribute('data-screen', 'encounter')
  await resume.click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
  const target = page.locator('[data-value="target"]')
  await expect(target).toContainText('Market traffic')

  const easeOff = page.getByRole('button', { name: 'Ease off and leave space' })
  await driveToLesson(page, easeOff, 17)
  await easeOff.click()
  await expect(target).toContainText('Auto stand')

  // Rush the stopped auto, retry before reaching it, and drive past both triggers again.
  const retry = page.getByRole('button', { name: 'Retry from checkpoint' })
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.keyboard.down('w')
    try { await expect(retry).toBeVisible({ timeout: 40_000 }) }
    finally { await page.keyboard.up('w') }
    if (attempt === 0) {
      await retry.click()
      await expect(target).toContainText('Auto stand')
    }
  }
})

test('Jason brings Niko to the car for the hospital run', async ({ page }) => {
  await savedCareer(page, [1, 2])
  await startIntro(page)
  await expect(stage(page)).toContainText(/Jason/i)
  await skipIntro(page)
  await leaveHomeAndBoard(page, { home: true })
  await expect(stage(page)).toContainText(/Niko/i)
  await expect(page.locator('[data-value="friendHealth"]')).toHaveJSProperty('value', 100)
  await page.keyboard.press('l')
  await expect(page.locator('[data-value="state"]')).toContainText('Lights on')
})

test('retry from checkpoint puts Jason back at the monsoon diversion after stalling', async ({ page }) => {
  await savedCareer(page, [1, 2])
  await page.setViewportSize({ width: 800, height: 500 })
  await startIntro(page)
  const readCareer = () => page.evaluate(() => {
    const { completed, cash, xp, reputation } = JSON.parse(localStorage.getItem('road-rage-india.career.v1')!)
    return { completed, cash, xp, reputation }
  })
  const originalCareer = await readCareer()
  await skipIntro(page)
  await leaveHomeAndBoard(page, { home: true })
  await page.keyboard.press('l')

  const driveUntilVisible = async (target: Locator) => {
    await page.keyboard.down('w')
    try { await expect(target).toBeVisible({ timeout: 45_000 }) }
    finally { await page.keyboard.up('w') }
  }
  for (const name of ['Low beams, more space, slow early', 'Take the signed diversion']) {
    const answer = page.getByRole('button', { name, exact: true })
    await driveUntilVisible(answer)
    await answer.click()
  }

  const retry = page.getByRole('button', { name: 'Retry from checkpoint', exact: true })
  for (let attempt = 0; attempt < 2; attempt++) {
    // Deliberately continue straight into the flood. A repeated lesson would interrupt this drive.
    await driveUntilVisible(retry)
    await expect(stage(page)).toContainText('Floodwater stalled the engine')
    await retry.click()
    await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
    await expect(page.locator('[data-value="lead"]')).toHaveText('Jason Duval')
    await expect(page.locator('[data-value="target"]')).toContainText('Turn left')
    await expect(speed(page)).toHaveText('0')
    await expect(page.locator('[data-value="state"]')).toContainText('Lights on')
    expect(await readCareer()).toEqual(originalCareer)
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Leave drive' }).click()
  await expect(page.getByRole('button', { name: 'Resume checkpoint', exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Resume checkpoint', exact: true }).click()
  await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
  await expect(page.locator('[data-value="target"]')).toContainText('Turn left')
  await expect(page.locator('[data-value="state"]')).toContainText('Lights on')
  expect(await readCareer()).toEqual(originalCareer)
})

test('Lucia stops in the checkpoint bay, presents the papers and waits for the ambulance', async ({ page }) => {
  await savedCareer(page, [1, 2, 3])
  await page.setViewportSize({ width: 800, height: 500 })
  await page.clock.install({ time: new Date('2025-01-01T09:00:00Z') })
  await startIntro(page)
  await expect(page.locator('[data-cast]')).toHaveText('Lucia Caminos')
  await skipIntro(page)
  await expect(page.locator('[data-place]')).toHaveText('Waterfront Hospital')
  await leaveHomeAndBoard(page, { home: false })
  await expect(page.locator('[data-value="lead"]')).toContainText('Lucia')

  const stopSign = page.getByRole('button', { name: 'Stop where directed' })
  await driveToLesson(page, stopSign, 20)

  // Reproducible steering and braking on fast GPUs and software renderers.
  await page.clock.pauseAt(new Date('2025-01-01T10:00:00Z'))
  await stopSign.click()
  const target = page.locator('[data-value="target"]')
  const distance = async () => Number((await target.innerText()).match(/(\d+) m$/)?.[1])
  async function driveFor(key: string, ms: number) {
    if (key) await page.keyboard.down(key)
    try { await page.clock.fastForward(ms) }
    finally { if (key) await page.keyboard.up(key) }
  }
  // Ease left toward the gold marker. Leave the indicator off for this regression.
  const papers = page.getByRole('heading', { name: /asks for your papers/ })
  await expect(page.locator('[data-value="state"]')).not.toContainText('Signal')
  await driveFor('a', 150)
  for (let i = 0; i < 60 && !(await papers.isVisible()) && await distance() > 5; i++) {
    const kmh = Number(await speed(page).innerText())
    await driveFor(kmh > 24 ? 's' : kmh < 16 ? 'w' : '', 150)
  }
  if (!(await papers.isVisible())) {
    expect(await distance()).toBeLessThanOrEqual(5)
    await driveFor('d', 160)
    for (let i = 0; i < 15 && !(await papers.isVisible()) && await distance() > 2; i++) await driveFor('', 150)
    await page.keyboard.down('s')
    try {
      for (let i = 0; i < 10 && !(await papers.isVisible()); i++) await page.clock.fastForward(150)
    } finally { await page.keyboard.up('s') }
  }
  await expect(papers).toBeVisible()
  const submit = page.getByRole('button', { name: 'Present papers' })
  await expect(submit).toBeDisabled()
  for (const document of ['Driving licence', 'Registration certificate (RC)', 'Valid insurance', 'PUC certificate, where applicable']) {
    await page.getByRole('checkbox', { name: document }).check()
  }
  await submit.click()
  await expect(stage(page)).toContainText('Let the ambulance pass')
  await page.clock.resume()
  await page.getByRole('button', { name: 'Proceed when clear' }).click()
  await expect(target).toContainText('Officer’s diversion')
  await page.keyboard.down('w')
  try {
    // The diversion starts 70 m beyond the bay. This takes us past the miss trigger.
    await expect.poll(distance).toBeLessThan(57)
  } finally { await page.keyboard.up('w') }
  await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
  await expect(page.locator('[data-value="objective"]')).toContainText('Yield at the crossing')
})

test('post-campaign drivers can switch seats while parked', async ({ page }) => {
  await savedCareer(page, [1, 2, 3, 4])
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter free roam' }).click()
  await leaveHomeAndBoard(page, { home: true })
  await page.getByRole('button', { name: 'Switch to Lucia' }).click()
  await expect(page.locator('[data-value="lead"]')).toContainText('Lucia')
  await page.keyboard.down('w')
  try {
    await expect(page.getByRole('button', { name: 'Switch to Jason' })).toBeHidden()
  } finally { await page.keyboard.up('w') }
})

test.describe('Reset game', () => {
  const careerKey = 'road-rage-india.career.v1'
  const career = JSON.stringify({ completed: [1], cash: 2000, xp: 100, reputation: 15 })
  const preferenceKey = 'other-game.sound'

  test.use({
    storageState: async ({ baseURL }, useState) => {
      await useState({ cookies: [], origins: [{
        origin: new URL(baseURL!).origin,
        localStorage: [{ name: careerKey, value: career }, { name: preferenceKey, value: 'muted' }]
      }] })
    }
  })

  for (const entry of ['title', 'pause']) {
    test(`cancel and confirm from the ${entry} screen`, async ({ page }) => {
      await page.goto('/')
      const missionTwo = page.getByRole('heading', { name: 'Bumper to Bumper' })
      await expect(missionTwo).toBeVisible()
      const pauseMenu = page.getByRole('dialog', { name: 'Drive paused' })
      if (entry === 'pause') {
        await page.getByRole('button', { name: 'Start mission' }).click()
        await skipIntro(page)
        await leaveHomeAndBoard(page, { home: false })
        await page.keyboard.press('Escape')
        await expect(pauseMenu).toBeVisible()
      }

      const openReset = (entry === 'pause' ? pauseMenu : stage(page)).getByRole('button', { name: 'Reset game', exact: true })
      const confirmation = page.getByRole('dialog', { name: 'Reset game?', exact: true })
      const beforeReset = await page.evaluate(key => localStorage.getItem(key), careerKey)
      await openReset.click()
      await confirmation.getByRole('button', { name: 'Cancel' }).click()
      await expect(confirmation).toBeHidden()
      expect(await page.evaluate(key => localStorage.getItem(key), careerKey)).toBe(beforeReset)
      if (entry === 'pause') {
        await pauseMenu.getByRole('button', { name: 'Keep driving' }).click()
        await expect(stage(page)).toHaveAttribute('data-screen', 'hud')
        await page.keyboard.press('Escape')
      } else {
        await expect(missionTwo).toBeVisible()
      }

      await openReset.click()
      await confirmation.getByRole('button', { name: 'Reset game', exact: true }).click()
      const missionOne = page.getByRole('heading', { name: 'License to Survive' })
      await expect(missionOne).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await page.reload()
      await expect(missionOne).toBeVisible()
      expect(await page.evaluate(key => localStorage.getItem(key), careerKey)).toBeNull()
      expect(await page.evaluate(key => localStorage.getItem(key), preferenceKey)).toBe('muted')
    })
  }
})

test.describe('phone driver', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('Lucia walks to the car at Motor Works, opens it and operates the gas pedal', async ({ page }) => {
    await savedCareer(page, [1])
    await startIntro(page)
    await expect(stage(page)).toContainText(/Lucia/i)
    await skipIntro(page)
    await leaveHomeAndBoard(page, { home: false, touch: true })
    await holdTouchUntil(page, page.getByRole('button', { name: 'Accelerate' }), async () => {
      await expect.poll(async () => Number(await speed(page).textContent())).toBeGreaterThan(1)
    })
    await page.getByRole('button', { name: 'Pause', exact: true }).tap()
    await page.getByRole('button', { name: 'Leave drive' }).tap()
    await expect(page.getByRole('button', { name: 'Resume checkpoint', exact: true })).toBeVisible()
  })
})
