import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuizVariant, StopEvent } from './flagsmith'

const sdk = vi.hoisted(() => ({
  assign: vi.fn<(id: string) => Promise<QuizVariant | null>>(),
  track: vi.fn<(id: string, event: StopEvent | 'enrolled') => Promise<void>>(),
}))
vi.mock('./flagsmith', () => ({ environmentID: 'test-environment', quizFlagsmith: () => sdk }))

const id = 'b0e4c91d-a462-4151-a239-b01560bec514'
const rows = new Map<string, string>()
const storage = {
  getItem: (key: string) => rows.get(key) ?? null,
  setItem: (key: string, value: string) => { rows.set(key, value) },
}
const send = vi.fn<typeof fetch>()
const retry = vi.fn<(callback: () => void, delay: number) => number>()
const success = () => Promise.resolve(Response.json({ ok: true }))
const load = async () => (await import('./client')).missionExperiment
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

function sentEvents() {
  return send.mock.calls.map(([, options]) => JSON.parse(String(options?.body)))
}

function lockManager() {
  const queues = new Map<string, Promise<unknown>>()
  return {
    request<T>(name: string, callback: () => T): Promise<T> {
      const result = (queues.get(name) ?? Promise.resolve()).then(callback)
      queues.set(name, result.catch(() => {}))
      return result
    },
  }
}

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  rows.clear()
  vi.stubGlobal('crypto', { randomUUID: () => id })
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('navigator', { locks: lockManager() })
  vi.stubGlobal('window', {
    addEventListener: vi.fn(), setTimeout: retry.mockReturnValue(1), clearTimeout: vi.fn(),
  })
  vi.stubGlobal('fetch', send.mockImplementation(success))
  sdk.assign.mockResolvedValue('before_mission')
  sdk.track.mockResolvedValue(undefined)
})

afterEach(() => { vi.unstubAllGlobals() })

describe('Mission 1 participation', () => {
  it.each(['at_the_sign', 'before_mission'] as const)('assigns %s once across concurrent starts', async variant => {
    sdk.assign.mockResolvedValue(variant)
    const first = await load()
    vi.resetModules()
    const otherTab = await load()
    expect(await Promise.all([first.begin(true), otherTab.begin(true)])).toEqual([variant, variant])
    await settle()
    expect(sdk.assign.mock.calls).toEqual([[id]])
    expect(sentEvents()).toEqual([{ id, variant, event: 'enrolled' }])
    expect(sdk.track.mock.calls).toEqual([[id, 'enrolled']])
  })

  it('keeps an ineligible first visit out of the experiment', async () => {
    const client = await load()
    expect(await client.begin(false)).toBe('at_the_sign')
    client.record('first_reached')
    await settle()
    expect(rows.size).toBe(0)
    expect(sdk.assign).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
    expect(sdk.track).not.toHaveBeenCalled()
  })

  it('keeps roadside gameplay available and uncounted when assignment fails', async () => {
    sdk.assign.mockRejectedValue(new Error('offline'))
    const client = await load()
    expect(await client.begin(true)).toBe('at_the_sign')
    client.record('first_stopped')
    vi.resetModules()
    expect(await (await load()).begin(false)).toBe('at_the_sign')
    await settle()
    expect(send).not.toHaveBeenCalled()
    expect(sdk.track).not.toHaveBeenCalled()
  })

  it('uses the roadside fallback when the browser cannot persist an identity', async () => {
    vi.stubGlobal('localStorage', { ...storage, setItem() { throw new Error('storage denied') } })
    const client = await load()
    expect(await client.begin(true)).toBe('at_the_sign')
    client.record('first_missed')
    await settle()
    expect(sdk.assign).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
    expect(sdk.track).not.toHaveBeenCalled()
  })

  it('resumes the assigned quiz and keeps the first outcome at each sign across retries and replays', async () => {
    const client = await load()
    await client.begin(true)
    client.answerQuiz(2)
    client.answerQuiz(1)
    client.record('first_reached')
    client.record('first_missed')
    client.record('first_stopped')
    await settle()
    vi.resetModules()
    const resumed = await load()
    expect(await resumed.begin(false)).toBe('before_mission')
    expect(resumed.quizProgress()).toBe(2)
    resumed.record('first_missed')
    resumed.record('first_reached')
    resumed.record('second_reached')
    resumed.record('second_stopped')
    resumed.record('second_missed')
    resumed.finish()
    await settle()
    await resumed.begin(true)
    resumed.record('second_missed')
    await settle()
    const events = ['first_reached', 'first_missed', 'second_reached', 'second_stopped']
    expect(sentEvents().map(body => body.event)).toEqual(['enrolled', ...events])
    expect(sdk.track.mock.calls).toEqual(['enrolled', ...events].map(event => [id, event]))
    expect(sdk.assign).toHaveBeenCalledTimes(1)
  })

  it.each(['scoreboard', 'Flagsmith'] as const)('delivers to the healthy channel during a %s outage', async outage => {
    if (outage === 'scoreboard') send.mockResolvedValue(Response.json({}, { status: 503 }))
    else sdk.track.mockRejectedValue(new Error('offline'))
    const client = await load()
    await client.begin(true)
    client.record('first_reached')
    await settle()
    const tracked = [[id, 'enrolled'], [id, 'first_reached']]
    if (outage === 'scoreboard') expect(sdk.track.mock.calls).toEqual(tracked)
    else expect(sentEvents().map(body => body.event)).toEqual(['enrolled', 'first_reached'])
    const previousPosts = send.mock.calls.length
    const previousTracks = sdk.track.mock.calls.length
    send.mockImplementation(success)
    sdk.track.mockResolvedValue(undefined)
    // Fire the pending retry as the browser would when connectivity returns.
    expect(retry).toHaveBeenCalled()
    retry.mock.lastCall![0]()
    await settle()
    if (outage === 'scoreboard') {
      expect(sentEvents().slice(previousPosts).map(body => body.event)).toEqual(['enrolled', 'first_reached'])
      expect(sdk.track).toHaveBeenCalledTimes(previousTracks)
    } else {
      expect(sdk.track.mock.calls.slice(previousTracks)).toEqual(tracked)
      expect(send).toHaveBeenCalledTimes(previousPosts)
    }
  })
})
