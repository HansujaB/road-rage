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
    const waitingA = queues.queueA + splitA
    const waitingB = queues.queueB + splitB
    const boardedA = Math.min(capacityA, waitingA)
    const boardedB = Math.min(capacityB, waitingB)
    queues = { queueA: waitingA - boardedA, queueB: waitingB - boardedB }
    const effects: WorldEffect[] = []
    if (boardedA > 0) effects.push({ type: 'cabDeparted', stand: 'A' })
    if (boardedB > 0) effects.push({ type: 'cabDeparted', stand: 'B' })
    ticks.push({ ...queues, boardedA, boardedB, effects })
  }
  return {
    initial, splitA, splitB, capacityA, capacityB, ticks,
    cleared: queues.queueA === 0 && queues.queueB === 0,
    effects: [{ type: 'dispatch' }]
  }
}

export function practiceRun(): TaxiRun {
  return dispatch({ queueA: 8, queueB: 0, arrivals: 12, capacityA: 8, capacityB: 8 }, 6)
}

export function dispatchRush(splitA: number): TaxiRun {
  return dispatch(backedUpStand, splitA)
}
