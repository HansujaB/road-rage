import type { DriveFrame, Mission, Progress } from './types'

export const progressKey = 'road-rage-india.career.v1'
const rewards = [0, 2000, 4000, 7000, 10000, 0]
export const freshProgress = (): Progress => ({ completed: [], cash: 0, xp: 0, reputation: 0 })

function number(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

export function readProgress(storage: Pick<Storage, 'getItem'>): Progress {
  try {
    const saved = JSON.parse(storage.getItem(progressKey) ?? 'null')
    if (!saved || !Array.isArray(saved.completed)) return freshProgress()
    const completed: number[] = []
    for (let i = 1; i <= 4 && saved.completed.includes(i); i++) completed.push(i)
    return { completed, cash: number(saved.cash), xp: number(saved.xp), reputation: number(saved.reputation) }
  } catch {
    return freshProgress()
  }
}

export function canDrive(mission: Mission, progress: Progress) {
  return mission === 1 || progress.completed.includes(mission - 1)
}

export function settleDrive(frame: DriveFrame, prior: Progress) {
  const passed = frame.status === 'passed' && frame.mission <= 4
  const payout = passed ? rewards[frame.mission] : 0
  const completed = passed && !prior.completed.includes(frame.mission)
    ? [...prior.completed, frame.mission]
    : prior.completed
  const reputationEarned = passed ? { S: 15, A: 12, B: 9, C: 6, D: 3, F: 0 }[frame.rank] : 0
  const progress: Progress = {
    completed,
    cash: Math.max(0, prior.cash + payout - frame.fines),
    xp: prior.xp + number(frame.xp),
    reputation: Math.max(0, prior.reputation + reputationEarned - frame.violations)
  }
  return { progress, payout }
}
