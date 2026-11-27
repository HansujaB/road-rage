import { connect } from '../server/store.js'
import { latestAnalysis } from '../server/analysis.js'
import { json } from '../server/http.js'

export default async function results(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return json(res, 405, { error: 'method_not_allowed' })
  }
  try {
    const [groups, analysis] = await Promise.all([connect().totals(), latestAnalysis()])
    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=4')
    return json(res, 200, { updatedAt: new Date().toISOString(), groups, analysis })
  } catch {
    return json(res, 503, { error: 'results_unavailable' })
  }
}
