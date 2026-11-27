import { environmentID, quizFlagsmith, type QuizVariant, type StopEvent } from './flagsmith'

type Event = 'enrolled' | StopEvent
interface Participant {
  id: string
  variant: QuizVariant | null
  quiz: number
  finished: boolean
  events: Event[]
  posted: Event[]
  tracked: Event[]
}

const key = 'road-rage.quiz-timing.v1:' + (environmentID || 'offline')
const sdk = quizFlagsmith()
let active = false
let quizFloor = 0
let syncing = false
let retryTimer: number | undefined

function read(): Participant | undefined {
  const raw = localStorage.getItem(key)
  if (!raw) return
  const row: Participant = JSON.parse(raw)
  if (!row || typeof row.id !== 'string' || ![null, 'at_the_sign', 'before_mission'].includes(row.variant) ||
    !Number.isInteger(row.quiz) || row.quiz < 0 || row.quiz > 4 || typeof row.finished !== 'boolean' ||
    !Array.isArray(row.events) || !Array.isArray(row.posted) || !Array.isArray(row.tracked)) throw Error('Invalid participant')
  return row
}

function write(row: Participant) {
  localStorage.setItem(key, JSON.stringify(row))
}

// Tabs take the same lock before read/modify/write so two simultaneous starts or stops
// cannot change identity, switch variants, or replace the first answer for a sign.
async function update(change: (row: Participant) => void) {
  return navigator.locks.request(key, () => {
    const row = read()
    if (row) { change(row); write(row) }
  })
}

async function deliver(channel: 'posted' | 'tracked') {
  // Delivery locks are separate from the gameplay lock. A slow API never holds up a quiz.
  await navigator.locks.request(key + ':' + channel, async () => {
    for (;;) {
      const row = read()
      if (!row?.variant) return
      const event = row.events.find(e => !row[channel].includes(e))
      if (!event) return
      if (channel === 'posted') {
        const response = await fetch('/api/experiment', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: row.id, variant: row.variant, event }),
          keepalive: true, signal: AbortSignal.timeout(5000),
        })
        if (!response.ok || (await response.json()).ok !== true) throw Error('Scoreboard unavailable')
      } else {
        await sdk.track(row.id, event)
      }
      await update(current => { if (!current[channel].includes(event)) current[channel].push(event) })
    }
  })
}

function sync() {
  if (syncing) return
  syncing = true
  window.clearTimeout(retryTimer)
  void Promise.allSettled([deliver('posted'), deliver('tracked')]).then(results => {
    syncing = false
    if (results.some(result => result.status === 'rejected')) retryTimer = window.setTimeout(sync, 15000)
    else {
      const row = read()
      if (row?.variant && row.events.some(e => !row.posted.includes(e) || !row.tracked.includes(e))) sync()
    }
  }).catch(() => { syncing = false })
}

// A player may close the game after the last sign and return directly to Mission 2.
// Deliver already-recorded outcomes even if that browser never opens Mission 1 again.
try {
  const saved = read()
  if (saved?.variant && saved.events.some(e => !saved.posted.includes(e) || !saved.tracked.includes(e))) {
    sync()
    window.addEventListener('online', sync)
  }
} catch { /* A browser with unavailable storage can play without participating. */ }

export const missionExperiment = {
  async begin(eligible: boolean): Promise<QuizVariant> {
    active = false
    quizFloor = 0
    try {
      const row = await navigator.locks.request(key, async () => {
        const existing = read()
        if (existing || !eligible) return existing
        const id = crypto.randomUUID()
        // Verify persistence before evaluating a flag: storage-denied players play offline.
        const participant: Participant = { id, variant: null, quiz: 0, finished: false,
          events: [], posted: [], tracked: [] }
        write(participant)
        participant.variant = await sdk.assign(id).catch(() => null)
        if (participant.variant) participant.events.push('enrolled')
        write(participant)
        return participant
      })
      if (row?.variant) {
        active = !row.finished
        quizFloor = row.quiz
        sync()
        window.addEventListener('online', sync)
        return row.variant
      }
    } catch { /* Unavailable storage or Web Locks: play the standard roadside lessons. */ }
    return 'at_the_sign'
  },
  quizProgress() {
    try { return Math.max(quizFloor, read()?.quiz || 0) } catch { return quizFloor }
  },
  answerQuiz(count: number) {
    quizFloor = Math.max(quizFloor, count)
    if (active) void update(row => { row.quiz = Math.max(row.quiz, count) }).catch(() => {})
  },
  record(event: StopEvent) {
    if (!active) return
    void update(row => {
      if (row.finished || !row.variant || row.events.includes(event)) return
      const sign = event.startsWith('first_') ? 'first' : 'second'
      if (row.events.includes(sign + '_stopped' as StopEvent) || row.events.includes(sign + '_missed' as StopEvent)) return
      row.events.push(event)
    }).then(sync).catch(() => {})
  },
  finish() {
    if (!active) return
    active = false
    void update(row => { row.finished = true }).then(sync).catch(() => {})
  },
}
