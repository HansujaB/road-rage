export type Mission = 1 | 2 | 3 | 4 | 5
export type MissionStopEvent = `${'first' | 'second'}_${'reached' | 'stopped' | 'missed'}`
export type ControlKey = 'gas' | 'brake' | 'left' | 'right' | 'indicator' | 'lights' | 'horn' | 'interact'
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'

export interface RoadPoint {
  x: number
  /** Metres along the boulevard, equal to negative world Z. */
  d: number
}

export interface Actor extends RoadPoint {
  id: string
  kind: string
  heading: number
}

export interface Mark extends RoadPoint {
  kind: string
  label?: string
  heading?: number
  postOffset?: number
}

export interface DriveInput {
  throttle: number
  brake: number
  steer: number
  lights: boolean
  indicator: boolean
  horn: boolean
  interact: boolean
}

export interface DriveFrame extends RoadPoint {
  mission: Mission
  heading: number
  speed: number
  time: number
  signal: 'red' | 'amber' | 'green'
  lights: boolean
  indicator: boolean
  rain: boolean
  alert: number
  chaseUntil: number
  awaitingPapers: boolean
  target: RoadPoint & { label: string }
  actors: Actor[]
  marks: Mark[]
  objective: string
  feedback: string
  health: number
  damage: number
  friendHealth: number
  fines: number
  xp: number
  violations: number
  collisions: number
  nearMisses: number
  rules: number
  smoothness: number
  response: number
  pedSafety: number
  emergency: number
  status: 'driving' | 'passed' | 'failed'
  rank: Rank
}

export interface MissionCheckpoint {
  label: string
  frame: Omit<DriveFrame, 'actors' | 'marks'>
  stage: number
  stageTime: number
  crossingAt?: number
  signalEpoch: number
  rewarded: string[]
}

export interface DriveEngine {
  frame: DriveFrame
  readonly checkpointLabel: string | undefined
  readonly sectionCheckpoint: MissionCheckpoint | undefined
  restoreCheckpoint(saved: MissionCheckpoint): boolean
  retryCheckpoint(): boolean
  step(dt: number, input: DriveInput): void
  presentCheckpointPapers(): void
}

export interface Progress {
  drives?: { checkpoint: MissionCheckpoint; seen: number[] }[]
  completed: number[]
  cash: number
  xp: number
  reputation: number
}
