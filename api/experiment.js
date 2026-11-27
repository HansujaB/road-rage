import { connect, validEvent } from '../server/store.js'
import { json, readJson, sameOrigin } from '../server/http.js'

export default async function experiment(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return json(res, 405, { error: 'method_not_allowed' })
  }
  if (!sameOrigin(req)) return json(res, 403, { error: 'origin_not_allowed' })
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    return json(res, 415, { error: 'json_required' })
  }
  let input
  try {
    input = await readJson(req)
  } catch (error) {
    if (error.message === 'too_large') return json(res, 413, { error: 'body_too_large' })
    return json(res, 400, { error: 'invalid_json' })
  }
  if (!validEvent(input)) return json(res, 400, { error: 'invalid_event' })
  try {
    const accepted = await connect().record(input)
    if (!accepted) return json(res, 409, { error: 'enrollment_conflict' })
    return json(res, 200, { ok: true })
  } catch {
    return json(res, 503, { error: 'experiment_unavailable' })
  }
}
