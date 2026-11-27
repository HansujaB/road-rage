import type { Equipment, Lead, Phase, WorldEffect } from './contracts'

export type Panel = 'practice' | 'routing' | 'taxiReceipt' | 'trace' | 'scanner' | 'receipts' | null
export type StoryCommand =
  | { type: 'use'; equipment: Equipment }
  | { type: 'split'; value: number }
  | { type: 'stamp'; value: 'transmission' | 'boarding' }
  | { type: 'fileReceipt'; value: boolean }
  | { type: 'close' | 'continue' | 'dispatch' | 'moveRider' | 'rewind' | 'advanceTrace' | 'send' | 'resend' | 'wait' | 'inspect' | 'reset' | 'restart' | 'replayTaxi' | 'replayScanner' }

export interface StoryView {
  phase: Phase
  panel: Panel
  objective: string
  caption: string
  feedback: string
  queueA: number
  queueB: number
  splitA: number
  tick: number
  busy: boolean
  canRewind: boolean
  practice: { arrivalsA: number; arrivalsB: number; seatsA: number; seatsB: number; boardedA: number; boardedB: number }
  stamp: 'transmission' | 'boarding'
  fileReceipt: boolean
  admissions: number
  band: string
  trace: string[]
  bookChecked: boolean
  bookEntries: { band: string; key: string; receiptId: string | null }[]
  crossing: 'ready' | 'missing' | 'failed' | 'complete'
  taxiReceipt: string
  scannerReceipt: string
}
export interface StoryHooks {
  effect(event: WorldEffect): void
  save(snapshot: unknown): void
}
export interface GameScreen {
  lead: Lead
  screen: 'loading' | 'start' | 'playing' | 'pause' | 'unsupported'
  progress: number
  title: string
  sound: boolean
  reducedMotion: boolean
  candidate: Equipment | null
  touch: boolean
  resumed: boolean
  story: StoryView
}
type ScreenAction = 'start' | 'pause' | 'resume' | 'sound' | 'motion' | 'jump' | 'interact'
export type UICommand = StoryCommand | { type: 'selectLead'; lead: Lead } | { [K in ScreenAction]: { type: K } }[ScreenAction]
