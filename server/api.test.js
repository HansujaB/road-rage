import { afterEach, describe, expect, it, vi } from 'vitest'
import { neon } from '@neondatabase/serverless'
import experiment from '../api/experiment.js'
import results from '../api/results.js'
import { experimentScope } from './store.js'
import { readAnalysis } from './analysis.js'

vi.mock('@neondatabase/serverless', () => ({ neon: vi.fn() }))
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs() })

const starter = { id: 'befbfb2b-fe2d-47bb-8b12-640d14139152', variant: 'before_mission', event: 'enrolled' }
async function request(handler, method, body, headers = {}) {
  const res = { setHeader: vi.fn(), end(text) { this.body = JSON.parse(text) } }
  await handler({ method, headers: { 'content-type': 'application/json', host: 'game.test', ...headers }, body }, res)
  return { status: res.statusCode, body: res.body }
}

describe('public experiment endpoints', () => {
  it('validates the participant and event before opening a database connection', async () => {
    for (const body of [{ ...starter, id: 'guest' }, { ...starter, variant: 'new' }, { ...starter, event: 'passed' }, null, '{']) {
      expect((await request(experiment, 'POST', body)).status).toBe(400)
    }
    expect((await request(experiment, 'POST', starter, { origin: 'https://elsewhere.test' })).status).toBe(403)
    expect((await request(experiment, 'POST', starter, { 'content-length': '100000' })).status).toBe(413)
    expect((await request(experiment, 'GET')).status).toBe(405)
    expect(neon).not.toHaveBeenCalled()
  })

  it('accepts confirmed writes and reports missing or conflicting enrollment', async () => {
    const query = vi.fn().mockResolvedValueOnce([{ accepted: true }]).mockResolvedValueOnce([])
    vi.mocked(neon).mockReturnValue({ query })
    expect(await request(experiment, 'POST', starter)).toEqual({ status: 200, body: { ok: true } })
    expect((await request(experiment, 'POST', { ...starter, event: 'first_stopped' })).status).toBe(409)
  })

  it('returns real zero counts for an empty variation, independently of analysis availability', async () => {
    vi.stubEnv('FLAGSMITH_MANAGEMENT_API_KEY', '')
    vi.mocked(neon).mockReturnValue({ query: async () => [
      { variant: 'at_the_sign', starters: 3, firstReached: 2, firstStopped: 1, secondReached: 0, secondStopped: 0 }
    ] })
    const { status, body } = await request(results, 'GET')
    expect(status).toBe(200)
    expect(body.groups.at_the_sign).toEqual({ starters: 3, firstReached: 2, firstStopped: 1, secondReached: 0, secondStopped: 0 })
    expect(body.groups.before_mission).toEqual({ starters: 0, firstReached: 0, firstStopped: 0, secondReached: 0, secondStopped: 0 })
    expect(body.analysis).toBeNull()
  })

  it('reports an unavailable store without publishing zeroes or driver errors', async () => {
    vi.mocked(neon).mockImplementation(() => { throw new Error('private connection details') })
    expect(await request(results, 'GET')).toEqual({ status: 503, body: { error: 'results_unavailable' } })
  })

  it('separates local data, preview branches, and production even with a shared database', () => {
    const local = experimentScope({})
    const preview = experimentScope({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'new-quiz' })
    const otherPreview = experimentScope({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'main' })
    const production = experimentScope({ VERCEL_ENV: 'production', EXPERIMENT_SCOPE: 'local' })
    expect(new Set([local, preview, otherPreview, production]).size).toBe(4)
  })
})

it('reads the configured official metric and treatment; missing or malformed analysis stays unavailable', () => {
  const snapshot = { results: { as_of: '2026-11-27T12:00:00Z', payload: { metrics: [{
    metric_id: 32, inference: { before_mission: { ci_low: -.08, ci_high: .25, chance_to_win: .78 } }
  }] } } }
  expect(readAnalysis(snapshot, 32)).toEqual({
    analyzedAt: '2026-11-27T12:00:00.000Z', interval: [-.08, .25], winProbability: .78
  })
  expect(readAnalysis(snapshot, 31)).toBeNull()
  snapshot.results.payload.metrics[0].inference.before_mission.chance_to_win = 78
  expect(readAnalysis(snapshot, 32)).toBeNull()
  expect(readAnalysis({ results: null }, 32)).toBeNull()
})
