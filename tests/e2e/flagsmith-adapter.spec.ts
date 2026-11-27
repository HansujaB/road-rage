import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'
import type { missionExperiment } from '../../src/driving/experiment/client'

declare global {
  interface Window { quizExperimentTest: { missionExperiment: typeof missionExperiment } }
}

const envKey = 'public-test-environment'
const feature = 'mission_1_quiz_timing'
let bundle: string

// Exercise the production client and installed SDK, even for a preview built without
// a cloud key. The test page and both official origins are intercepted by Playwright.
test.beforeAll(async () => {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID': JSON.stringify(envKey) },
    build: { write: false, lib: {
      entry: 'src/driving/experiment/client.ts', formats: ['iife'], name: 'quizExperimentTest',
    } },
  })
  const result = Array.isArray(output) ? output[0] : output
  if (!('output' in result)) throw Error('Expected a completed test build')
  const js = result.output.find(file => file.type === 'chunk')
  if (!js || js.type !== 'chunk') throw Error('Experiment test bundle missing')
  bundle = js.code
})

interface SDKEvent {
  event: string
  identifier: string
  value: string | null
  feature_name: string | null
  metadata: { experiment_id?: number; sdk_version: string }
  timestamp: number
}

async function cloud(page: Page) {
  const state = {
    online: true, enrolled: true, identities: [] as string[],
    requests: [] as SDKEvent[], accepted: [] as SDKEvent[],
  }
  await page.route('**/experiment-browser-test', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><title>Experiment test</title>',
  }))
  await page.route('**/api/experiment', route => route.fulfill({ json: { ok: true } }))
  await page.route('https://edge.api.flagsmith.com/api/v1/identities/**', async route => {
    const request = route.request()
    const id = new URL(request.url()).searchParams.get('identifier')!
    expect(request.headers()['x-environment-key']).toBe(envKey)
    state.identities.push(id)
    await route.fulfill({ json: {
      identifier: id, traits: [], flags: [{
        feature: { id: 7, name: feature }, enabled: true, feature_state_value: 'before_mission',
        variant: 'Pre-drive quiz', metadata: { experiment: {
          id: 19, name: 'Mission 1 quiz timing', in_experiment: state.enrolled,
        } },
      }],
    } })
  })
  await page.route('https://events.api.flagsmith.com/v1/events', async route => {
    const request = route.request()
    expect(request.method()).toBe('POST')
    expect(request.headers()['x-environment-key']).toBe(envKey)
    const { events } = request.postDataJSON() as { events: SDKEvent[] }
    state.requests.push(...events)
    if (state.online) state.accepted.push(...events)
    await route.fulfill({ status: state.online ? 202 : 503, body: '' })
  })
  await page.goto('/experiment-browser-test')
  await page.addScriptTag({ content: bundle })
  return state
}

test('sends the SDK exposure and first-stop metric for the same browser identity', async ({ page }) => {
  const state = await cloud(page)
  const variant = await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(true))
  expect(variant).toBe('before_mission')
  await page.evaluate(() => {
    const client = window.quizExperimentTest.missionExperiment
    client.record('first_reached')
    client.record('first_stopped')
    client.record('first_stopped')
  })
  await expect.poll(() => state.accepted.length).toBe(3)
  const [id] = state.identities
  expect(id).toMatch(/^[a-f0-9-]{36}$/)
  expect(state.accepted[0]).toMatchObject({
    identifier: id, event: '$flag_exposure', feature_name: feature, value: 'Pre-drive quiz',
    metadata: { experiment_id: 19, sdk_version: expect.any(String) }, timestamp: expect.any(Number),
  })
  expect(state.accepted.slice(1).map(({ event, identifier }) => [event, identifier])).toEqual([
    ['mission1_first_reached', id], ['mission1_first_stopped', id],
  ])
})

test('retries the original failed exposure after reload even when enrollment has closed', async ({ page }) => {
  const state = await cloud(page)
  state.online = false
  expect(await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(true))).toBe('before_mission')
  await expect.poll(() => state.requests.length).toBeGreaterThan(0)
  const first = state.requests[0]
  expect(state.accepted).toEqual([])
  state.enrolled = false
  state.online = true
  await page.reload()
  await page.addScriptTag({ content: bundle })
  expect(await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(false))).toBe('before_mission')
  await expect.poll(() => state.accepted).toEqual([first])
  expect(state.identities).toHaveLength(1)
})

test('an enabled flag outside a running experiment does not submit an exposure', async ({ page }) => {
  const state = await cloud(page)
  state.enrolled = false
  expect(await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(true))).toBe('at_the_sign')
  expect(state.identities).toHaveLength(1)
  expect(state.requests).toEqual([])
})

test('an unacknowledged road metric survives a reload with its original timestamp', async ({ page }) => {
  const state = await cloud(page)
  await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(true))
  await expect.poll(() => state.accepted.map(event => event.event)).toEqual(['$flag_exposure'])
  state.online = false
  await page.evaluate(() => window.quizExperimentTest.missionExperiment.record('first_reached'))
  await expect.poll(() => state.requests.at(-1)?.event).toBe('mission1_first_reached')
  const original = state.requests.at(-1)
  await page.reload()
  state.online = true
  await page.addScriptTag({ content: bundle })
  await page.evaluate(() => window.quizExperimentTest.missionExperiment.begin(false))
  await expect.poll(() => state.accepted.slice(1)).toEqual([original])
  expect(state.identities).toHaveLength(1)
})
