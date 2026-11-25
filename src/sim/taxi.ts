import type { WorldEffect } from '../contracts'
import { backedUpStand } from '../fixtures'

export interface Queues { queueA: number; queueB: number }

export interface TaxiTick extends Queues {
  boardedA: number
  boardedB: number
  effects: WorldEffect[]
}

export interface TaxiRun {
  initial: Queues
  splitA: number
  splitB: number
  capacityA: number
  capacityB: number
  ticks: TaxiTick[]
  cleared: boolean
  effects: WorldEffect[]
}

function board(queues: Queues, capacityA: number, capacityB: number): TaxiTick {
  const boardedA = Math.min(capacityA, queues.queueA)
  const boardedB = Math.min(capacityB, queues.queueB)
  const effects: WorldEffect[] = []
  if (boardedA > 0) effects.push({ type: 'cabDeparted', stand: 'A' })
  if (boardedB > 0) effects.push({ type: 'cabDeparted', stand: 'B' })
  return { queueA: queues.queueA - boardedA, queueB: queues.queueB - boardedB, boardedA, boardedB, effects }
}

function dispatch(scenario: typeof backedUpStand, splitA: number): TaxiRun {
  const { queueA, queueB, arrivals, capacityA, capacityB } = scenario
  if (!Number.isInteger(splitA) || splitA < 0 || splitA > arrivals) {
    throw new RangeError('Stand A needs a whole number of the arriving riders')
  }
  const splitB = arrivals - splitA
  const initial = { queueA, queueB }
  let queues = initial
  const ticks: TaxiTick[] = []
  for (let minute = 0; minute < 4; minute++) {
    const tick = board({ queueA: queues.queueA + splitA, queueB: queues.queueB + splitB }, capacityA, capacityB)
    queues = tick
    ticks.push(tick)
  }
  return {
    initial, splitA, splitB, capacityA, capacityB, ticks,
    cleared: queues.queueA === 0 && queues.queueB === 0,
    effects: [{ type: 'dispatch' }]
  }
}

export function practiceSteps() {
  const seatsA = backedUpStand.capacityA
  const seatsB = backedUpStand.capacityB
  const initial = { queueA: 6, queueB: 0, boardedA: 0, boardedB: 0, arrivalsA: 6, arrivalsB: 0, seatsA, seatsB, effects: [] }
  const firstDispatch = { ...initial, ...board(initial, seatsA, seatsB) }
  const moved = {
    ...initial, queueA: 0, queueB: firstDispatch.queueA, arrivalsA: 0, arrivalsB: firstDispatch.queueA,
    effects: [{ type: 'riderMoved' } satisfies WorldEffect]
  }
  return [initial, firstDispatch, moved, { ...moved, ...board(moved, seatsA, seatsB) }]
}

export function dispatchRush(splitA: number): TaxiRun {
  return dispatch(backedUpStand, splitA)
}
