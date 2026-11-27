import type { DriveFrame, Mission, MissionCheckpoint, Progress } from './types'

export const progressKey = 'road-rage-india.career.v1'
const rewards = [0, 2000, 4000, 7000, 10000, 0]
export const freshProgress = (): Progress => ({ completed: [], cash: 0, xp: 0, reputation: 0 })

function number(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

function validDrive(value: NonNullable<Progress['drives']>[number]) {
  const c: MissionCheckpoint | undefined = value?.checkpoint
  const f = c?.frame
  return !!c && !!f && [1, 2, 3, 4].includes(f.mission) && f.status === 'driving'
    && Number.isInteger(c.stage) && c.stage >= 0 && c.stage <= 4 && typeof c.label === 'string'
    && [c.stageTime, c.signalEpoch, c.crossingAt ?? 0, f.x, f.d, f.time, f.target?.x, f.target?.d,
      f.health, f.damage, f.friendHealth, f.xp, f.fines, f.collisions, f.violations, f.rules, f.nearMisses,
      f.smoothness, f.response, f.pedSafety, f.emergency, f.alert].every(Number.isFinite)
    && typeof f.target.label === 'string' && typeof f.objective === 'string'
    && Array.isArray(c.rewarded) && c.rewarded.every(key => typeof key === 'string')
    && Array.isArray(value.seen) && value.seen.every(Number.isInteger)
}

export function readProgress(storage: Pick<Storage, 'getItem'>): Progress {
  try {
    const saved = JSON.parse(storage.getItem(progressKey) ?? 'null')
    if (!saved || !Array.isArray(saved.completed)) return freshProgress()
    const completed: number[] = []
    for (let i = 1; i <= 4 && saved.completed.includes(i); i++) completed.push(i)
    const drives = Array.isArray(saved.drives) ? saved.drives.filter(validDrive) : []
    return { completed, cash: number(saved.cash), xp: number(saved.xp), reputation: number(saved.reputation),
      ...(drives.length ? { drives } : {}) }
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
    ...prior,
    completed,
    cash: Math.max(0, prior.cash + payout - frame.fines),
    xp: prior.xp + number(frame.xp),
    reputation: Math.max(0, prior.reputation + reputationEarned - frame.violations)
  }
  return { progress, payout }
}
