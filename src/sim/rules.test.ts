import { describe, expect, it } from 'vitest'
import { backedUpStand } from '../fixtures'
import {
  admit, boardingBands, dispatchRush, faultyTrace, newCrossing, practiceSteps,
  restoreCrossing, stepCrossing, type CrossingAction, type CrossingState,
  type ScannerSettings, type TaxiRun
} from './index'

function queues(run: TaxiRun) {
  return run.ticks.map(tick => [tick.queueA, tick.queueB])
}

describe('taxi dispatch', () => {
  it('moves the only stranded practice rider to spare seats without adding a rider', () => {
    const stages = practiceSteps()
    expect(stages.map(({ queueA, queueB }) => [queueA, queueB])).toEqual([[6, 0], [1, 0], [0, 1], [0, 0]])
    expect(stages.map(({ arrivalsA, arrivalsB, seatsA }) => [arrivalsA, arrivalsB, seatsA]))
      .toEqual([[6, 0, 5], [6, 0, 5], [0, 1, 5], [0, 1, 5]])
    expect(stages.map(({ boardedA, boardedB }) => [boardedA, boardedB])).toEqual([[0, 0], [5, 0], [0, 0], [0, 1]])
    expect(stages.flatMap(stage => stage.effects)).toEqual([
      { type: 'cabDeparted', stand: 'A' }, { type: 'riderMoved' }, { type: 'cabDeparted', stand: 'B' }
    ])
  })

  it.each([
    [2, [[1, 1], [0, 2], [0, 3], [0, 4]], false],
    [3, [[2, 0], [0, 0], [0, 0], [0, 0]], true],
    [4, [[3, 0], [2, 0], [1, 0], [0, 0]], true],
    [5, [[4, 0], [4, 0], [4, 0], [4, 0]], false],
    [6, [[5, 0], [6, 0], [7, 0], [8, 0]], false]
  ] as const)('applies arrivals then service for split A = %i', (splitA, results, cleared) => {
    const run = dispatchRush(splitA)
    expect(run.initial).toEqual({ queueA: backedUpStand.queueA, queueB: backedUpStand.queueB })
    expect(queues(run)).toEqual(results)
    expect(run.cleared).toBe(cleared)
    expect(dispatchRush(splitA)).toEqual(run)
  })

  it('conserves all riders and moves cabs only at stands that boarded riders', () => {
    for (let splitA = 0; splitA <= 12; splitA++) {
      const run = dispatchRush(splitA)
      expect(run.effects).toEqual([{ type: 'dispatch' }])
      let previous = run.initial
      for (const tick of run.ticks) {
        expect(tick.queueA + tick.boardedA).toBe(previous.queueA + splitA)
        expect(tick.queueB + tick.boardedB).toBe(previous.queueB + 12 - splitA)
        expect(tick.boardedA).toBeLessThanOrEqual(5)
        expect(tick.boardedB).toBeLessThanOrEqual(9)
        expect(tick.effects).toEqual([
          ...(tick.boardedA ? [{ type: 'cabDeparted', stand: 'A' }] : []),
          ...(tick.boardedB ? [{ type: 'cabDeparted', stand: 'B' }] : [])
        ])
        previous = tick
      }
    }
  })

  it('replays from the rush checkpoint after a failed attempt', () => {
    const first = dispatchRush(6)
    const retry = dispatchRush(4)
    expect(first.ticks[3].queueA).toBe(8)
    expect(retry.initial).toEqual(first.initial)
    expect(retry.cleared).toBe(true)
    for (const invalid of [-1, 13, 4.5, NaN]) expect(() => dispatchRush(invalid)).toThrow(RangeError)
  })
})

const repair: ScannerSettings = { stamp: 'boarding', fileReceipt: true }
const sendAndRetry = (start: CrossingState) => stepCrossing(stepCrossing(start, 'send').state, 'resend')

describe('two-band crossing', () => {
  it.each([
    ['transmission', true], ['transmission', false], ['boarding', false]
  ] as const)('shows duplicate work with %s keys and file receipt = %s', (stamp, fileReceipt) => {
    const { state, effects } = sendAndRetry(newCrossing({ stamp, fileReceipt }))
    const [first, retry] = state.attempts
    expect(first.band).toBe(boardingBands[0])
    expect(first.confirmed).toBe(false)
    expect(retry.confirmed).toBe(true)
    expect(first.key === retry.key).toBe(stamp === 'boarding')
    expect(state.ledger.entries.map(entry => entry.receiptId)).toEqual(fileReceipt ? ['PIER-001', 'PIER-002'] : [null, null])
    expect(effects.map(effect => effect.type)).toEqual(['scan', 'gateOpened', 'duplicate'])
    expect(state.admissions).toBe(2)
    expect(state.phase).toBe('failed')
  })

  it('recovers a lost acknowledgment by returning the filed receipt after restore', () => {
    const first = stepCrossing(newCrossing(repair), 'send')
    expect(first.effects.map(effect => effect.type)).toEqual(['scan', 'gateOpened'])
    expect(first.state.phase).toBe('missing')
    expect(first.state.confirmed).toEqual([])
    const restored = restoreCrossing(JSON.parse(JSON.stringify(first.state)))
    expect(restored).toEqual(first.state)
    expect(restored!.pendingKey).toBe(boardingBands[0])
    const { state, effects } = stepCrossing(restored!, 'resend')
    expect(effects).toEqual([{ type: 'scan' }])
    expect(state.admissions).toBe(1)
    expect(state.ledger).toEqual(first.state.ledger)
    expect(state.attempts[1].receiptId).toBe(first.state.attempts[0].receiptId)
    expect(state.attempts[1].outcome).toBe('returned')
    expect(state.confirmed).toEqual([boardingBands[0]])
    expect(state.phase).toBe('ready')
  })

  it('admits the second band only when its missing request actually arrives', () => {
    const before = sendAndRetry(newCrossing(repair)).state
    const lost = stepCrossing(before, 'send')
    expect(lost.state.attempts[2].outcome).toBe('request_lost')
    expect(lost.state.ledger).toEqual(before.ledger)
    expect(lost.effects).toEqual([{ type: 'scan' }])
    for (const action of ['wait', 'inspect', 'send'] as const) {
      expect(stepCrossing(lost.state, action)).toEqual({ state: lost.state, effects: [] })
    }
    const retry = stepCrossing(lost.state, 'resend')
    expect(retry.effects.map(effect => effect.type)).toEqual(['scan', 'gateOpened'])
    expect(retry.state.attempts[3].key).toBe(lost.state.attempts[2].key)
    expect(retry.state.attempts[3].outcome).toBe('admitted')
    expect(retry.state.confirmed).toEqual(boardingBands)
    expect(retry.state.ledger.entries.map(entry => entry.band)).toEqual(boardingBands)
    expect(retry.state.phase).toBe('complete')
    expect(retry.state.admissions).toBe(2)
    expect(stepCrossing(retry.state, 'resend')).toEqual({ state: retry.state, effects: [] })
  })

  it('rejects one key for two bands before authorizing the gate', () => {
    for (const fileReceipt of [true, false]) {
      const first = admit({ entries: [] }, 'same-key', boardingBands[0], fileReceipt)
      const invalid = admit(first.ledger, 'same-key', boardingBands[1], fileReceipt)
      expect(invalid).toEqual({ ledger: first.ledger, outcome: 'invalid', gateOpened: false, receiptId: null })
    }
  })

  it('keeps faulty-cycle evidence while resetting the repair checkpoint', () => {
    const trace = faultyTrace()
    expect(trace.attempts.map(attempt => attempt.outcome)).toEqual(['admitted', 'duplicate'])
    const repairRun = sendAndRetry(newCrossing(repair)).state
    const reset = stepCrossing(repairRun, 'reset')
    expect(reset).toEqual({ state: newCrossing(repair), effects: [] })
    expect(trace).toEqual(faultyTrace())
    expect(trace.admissions).toBe(2)
  })

  it('replays identically across idle actions and checkpoint loads', () => {
    let state = newCrossing(repair)
    const effects = []
    const script: CrossingAction[] = ['resend', 'send', 'wait', 'inspect', 'resend', 'send', 'inspect', 'resend']
    for (const action of script) {
      const oldSnapshot = JSON.stringify(state)
      const next = stepCrossing(state, action)
      expect(next).toEqual(stepCrossing(restoreCrossing(JSON.parse(oldSnapshot))!, action))
      expect(JSON.stringify(state)).toBe(oldSnapshot)
      effects.push(...next.effects)
      state = next.state
    }
    expect(effects.filter(effect => effect.type === 'gateOpened')).toHaveLength(2)
    expect(restoreCrossing(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })

  it('rejects malformed or impossible saved attempts', () => {
    const initial = newCrossing(repair)
    expect(restoreCrossing(null)).toBeNull()
    expect(restoreCrossing({ ...initial, settings: { stamp: 'broken' } })).toBeNull()
    expect(restoreCrossing({ ...initial, attempts: [{ outcome: 'returned' }] })).toBeNull()
    const failed = faultyTrace()
    expect(restoreCrossing({ ...failed, attempts: [...failed.attempts, failed.attempts[1]] })).toBeNull()
  })

  it.each(['INEZ-01', 'LUCIA-01'])('restores a saved %s request and its filed receipt under the neutral ID', legacyBand => {
    const first = stepCrossing(newCrossing(repair), 'send').state
    const legacy = JSON.parse(JSON.stringify(first, (_key, value) => value === boardingBands[0] ? legacyBand : value))
    const restored = restoreCrossing(legacy)
    expect(restored).toEqual(first)
    const retry = stepCrossing(restored!, 'resend')
    expect(retry.effects).toEqual([{ type: 'scan' }])
    expect(retry.state.attempts[1]).toMatchObject({ band: 'BAND-01', key: 'BAND-01', receiptId: 'PIER-001', outcome: 'returned' })
  })
})
