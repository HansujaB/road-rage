export const anchors = {
  spawn: { x: -12, z: 26 }, splitBox: { x: -5, z: 8 },
  standA: { x: -19, z: -6 }, standB: { x: 12, z: -6 },
  scanner: { x: 36, z: -22 }, gangway: { x: 42, z: -30 }
} as const
export type Point = { x: number; z: number }
export type Lead = 'lucia' | 'jason'
export const castNames = { lucia: 'Lucia Caminos', jason: 'Jason Duval' } as const
export type Obstacle = Point & { width: number; depth: number; height: number; bottom?: number; rotation?: { x?:number; y?:number; z?:number } }
export type Equipment = 'splitBox' | 'scanner'
export type Phase = 'booth' | 'practice' | 'rush' | 'promenade' | 'trace' | 'crossing' | 'ending'
export type Variant = 'control' | 'street_replay'
export type Pose = Point & { y: number; facing: number; speed: number; grounded: boolean; interacting: boolean }
export type InputAction = 'use' | 'pause' | 'jump'
export type WorldEffect = { type: 'cabDeparted'; stand: 'A' | 'B' } | { type: 'gateOpened' | 'ferryDeparted' | 'duplicate' | 'scan' | 'dispatch' | 'riderMoved' }
export interface WorldFrame { phase: Phase; busy?: boolean; pose: Pose; queueA: number; queueB: number; admissions: number; reducedMotion: boolean }
export const SAVE_VERSION = 1
export type Clock = () => number
export const wallClock: Clock = () => Date.now()

