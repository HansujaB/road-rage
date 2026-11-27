import { neon } from '@neondatabase/serverless'

const variants = ['at_the_sign', 'before_mission']
const events = ['enrolled', 'first_reached', 'first_stopped', 'first_missed', 'second_reached', 'second_stopped', 'second_missed']
const browserId = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i

export function validEvent(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body) &&
    typeof body.id === 'string' && browserId.test(body.id) &&
    variants.includes(body.variant) && events.includes(body.event)
}

export function experimentScope(env) {
  const deployment = env.VERCEL_ENV ?? 'development'
  const cohort = deployment === 'preview'
    ? `preview/${env.VERCEL_GIT_COMMIT_REF || env.VERCEL_URL || 'local'}`
    : deployment === 'development' ? `development/${env.EXPERIMENT_SCOPE || 'local'}` : deployment
  return `mission_1_quiz_timing/v1/${cohort}`
}

export function connect(env = process.env) {
  const client = neon(env.DATABASE_URL)
  return createStore((sql, params) => client.query(sql, params, {
    fetchOptions: { signal: AbortSignal.timeout(5000) }
  }), experimentScope(env))
}

export function createStore(query, scope) {
  async function record({ id, variant, event }) {
    const key = [scope, id, variant]
    if (event === 'enrolled') {
      // Concurrent tabs converge on one immutable assignment. A mismatched variant returns no row.
      const result = await query(`
        INSERT INTO mission_quiz_participants (experiment_scope, participant_id, variant)
        VALUES ($1, $2, $3)
        ON CONFLICT (experiment_scope, participant_id) DO UPDATE SET variant = EXCLUDED.variant
        WHERE mission_quiz_participants.variant = EXCLUDED.variant
        RETURNING true AS accepted`, key)
      return result.length === 1
    }

    // COALESCE preserves false as well as true. PostgreSQL serializes updates to the same row,
    // including contradictory outcomes arriving from separate tabs at the same time.
    const result = await query(`
      UPDATE mission_quiz_participants SET
        first_reached  = first_reached  OR $4 IN ('first_reached','first_stopped','first_missed'),
        second_reached = second_reached OR $4 IN ('second_reached','second_stopped','second_missed'),
        first_stopped  = COALESCE(first_stopped, CASE $4 WHEN 'first_stopped' THEN true WHEN 'first_missed' THEN false END),
        second_stopped = COALESCE(second_stopped, CASE $4 WHEN 'second_stopped' THEN true WHEN 'second_missed' THEN false END)
      WHERE experiment_scope = $1 AND participant_id = $2 AND variant = $3
      RETURNING true AS accepted`, [...key, event])
    return result.length === 1
  }

  async function totals() {
    const rows = await query(`
      SELECT variant, count(*)::int AS starters,
        (count(*) FILTER (WHERE first_reached))::int AS "firstReached",
        (count(*) FILTER (WHERE first_stopped))::int AS "firstStopped",
        (count(*) FILTER (WHERE second_reached))::int AS "secondReached",
        (count(*) FILTER (WHERE second_stopped))::int AS "secondStopped"
      FROM mission_quiz_participants WHERE experiment_scope = $1 GROUP BY variant`, [scope])
    const groups = Object.fromEntries(variants.map(variant => [
      variant, { starters: 0, firstReached: 0, firstStopped: 0, secondReached: 0, secondStopped: 0 }
    ]))
    for (const { variant, ...counts } of rows) groups[variant] = counts
    return groups
  }
  return { record, totals }
}
