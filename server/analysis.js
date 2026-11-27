// Flagsmith ExperimentResultsSerializer exposes results.as_of and results.payload.metrics.
// ci_low / ci_high are relative lift fractions; chance_to_win is the treatment's probability vs control.
export function readAnalysis(response, metricId) {
  const snapshot = response?.results
  if (typeof snapshot?.as_of !== 'string' || !Number.isFinite(Date.parse(snapshot.as_of))) return null
  const metrics = snapshot.payload?.metrics
  if (!Array.isArray(metrics)) return null
  const inference = metrics.find(metric => metric?.metric_id === metricId)?.inference?.before_mission
  if (!inference) return null
  const { ci_low: low, ci_high: high, chance_to_win: probability } = inference
  if (![probability, low, high].every(Number.isFinite) || low > high || probability < 0 || probability > 1) return null
  return { analyzedAt: new Date(snapshot.as_of).toISOString(), winProbability: probability, interval: [low, high] }
}

let lastRead
export function latestAnalysis(env = process.env, fetcher = fetch) {
  const key = env.FLAGSMITH_MANAGEMENT_API_KEY
  const environment = env.VITE_FLAGSMITH_ENVIRONMENT_ID
  const experiment = env.FLAGSMITH_EXPERIMENT_ID
  const metric = env.FLAGSMITH_PRIMARY_METRIC_ID
  if (!key || !environment || !/^[1-9]\d*$/.test(experiment) || !/^[1-9]\d*$/.test(metric)) return null
  const source = `${environment}/${experiment}/${metric}`
  if (lastRead?.source === source && Date.now() < lastRead.expires) return lastRead.pending
  const url = `https://api.flagsmith.com/api/v1/environments/${encodeURIComponent(environment)}/experiments/${experiment}/results/`
  // Read the latest official analysis; public scoreboard visits never trigger a recomputation.
  const pending = fetcher(url, {
    headers: { Authorization: `Api-Key ${key}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(2500), redirect: 'error'
  }).then(async response => response.ok ? readAnalysis(await response.json(), Number(metric)) : null).catch(() => null)
  lastRead = { source, expires: Date.now() + 300_000, pending }
  return pending
}
