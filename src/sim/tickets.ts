import type { WorldEffect } from '../contracts'
export const boardingBands = ['BAND-01', 'BAND-02'] as const
export interface ScannerSettings { stamp: 'transmission' | 'boarding'; fileReceipt: boolean }
export interface Admission { key: string; band: string; receiptId: string | null }
export interface Ledger { entries: Admission[] }
export type LedgerOutcome = 'admitted' | 'duplicate' | 'returned' | 'invalid'

/** One ledger transaction authorizes the gate and, when enabled, files the receipt. */
export function admit(ledger: Ledger, key: string, band: string, fileReceipt: boolean) {
  const existing = ledger.entries.find(entry => entry.key === key)
  if (existing && existing.band !== band) {
    return { ledger, outcome: 'invalid' as const, receiptId: null, gateOpened: false }
  }
  if (existing?.receiptId) {
    return { ledger, outcome: 'returned' as const, receiptId: existing.receiptId, gateOpened: false }
  }
  const duplicate = ledger.entries.some(entry => entry.band === band)
  const receiptId = fileReceipt ? 'PIER-' + String(ledger.entries.length + 1).padStart(3, '0') : null
  const entry: Admission = { key, band, receiptId }
  const outcome: LedgerOutcome = duplicate ? 'duplicate' : 'admitted'
  return { ledger: { entries: [...ledger.entries, entry] }, outcome, receiptId, gateOpened: true }
}

export interface TicketAttempt {
  band: string
  key: string
  outcome: LedgerOutcome | 'request_lost'
  receiptId: string | null
  gateOpened: boolean
  confirmed: boolean
}
export type CrossingAction = 'send' | 'resend' | 'wait' | 'inspect' | 'reset'
export interface CrossingState {
  phase: 'ready' | 'missing' | 'failed' | 'complete'
  bandIndex: 0 | 1
  settings: ScannerSettings
  ledger: Ledger
  pendingKey: string | null
  admissions: number
  attempts: TicketAttempt[]
  confirmed: string[]
}
export interface CrossingStep { state: CrossingState; effects: WorldEffect[] }

export function newCrossing(settings: ScannerSettings): CrossingState {
  return {
    phase: 'ready', bandIndex: 0, settings: { ...settings }, ledger: { entries: [] },
    pendingKey: null, admissions: 0, attempts: [], confirmed: []
  }
}

export function stepCrossing(state: CrossingState, action: CrossingAction): CrossingStep {
  if (action === 'reset') return { state: newCrossing(state.settings), effects: [] }
  const firstSend = action === 'send' && state.phase === 'ready'
  const retry = action === 'resend' && state.phase === 'missing'
  if (!firstSend && !retry) return { state, effects: [] }

  const band = boardingBands[state.bandIndex]
  const key = state.settings.stamp === 'boarding'
    ? state.pendingKey ?? band
    : 'TX-' + String(state.attempts.length + 1).padStart(3, '0')
  const dropped = firstSend && state.bandIndex === 1
  const transaction = dropped
    ? { ledger: state.ledger, outcome: 'request_lost' as const, receiptId: null, gateOpened: false }
    : admit(state.ledger, key, band, state.settings.fileReceipt)
  // The first band's acknowledgment is lost. The second band's first request is lost.
  const confirmed = retry && transaction.outcome !== 'invalid'
  const { outcome, receiptId, gateOpened } = transaction
  const effects: WorldEffect[] = [{ type: 'scan' }]
  if (gateOpened) effects.push({ type: 'gateOpened' })
  if (outcome === 'duplicate') effects.push({ type: 'duplicate' })
  const confirmations = confirmed ? [...state.confirmed, band] : state.confirmed
  let phase: CrossingState['phase'] = 'missing'
  if (outcome === 'duplicate' || outcome === 'invalid') phase = 'failed'
  else if (confirmed) phase = state.bandIndex === 0 ? 'ready' : 'complete'
  return {
    state: {
      settings: state.settings, phase, bandIndex: phase === 'ready' ? 1 : state.bandIndex,
      pendingKey: phase === 'missing' ? key : null, ledger: transaction.ledger,
      admissions: transaction.ledger.entries.length, confirmed: confirmations,
      attempts: [...state.attempts, { key, band, outcome, receiptId, gateOpened, confirmed }]
    }, effects
  }
}

export function faultyTrace(): CrossingState {
  const start = newCrossing({ stamp: 'transmission', fileReceipt: true })
  return stepCrossing(stepCrossing(start, 'send').state, 'resend').state
}

function canonicalBand(value: string) {
  return value === 'INEZ-01' || value === 'LUCIA-01' ? boardingBands[0] : value
}

/** Rebuild the checkpoint from its accepted sends. Rendering a restore emits no effects. */
export function restoreCrossing(value: unknown): CrossingState | null {
  if (!value || typeof value !== 'object') return null
  const saved = value as Partial<CrossingState>
  const settings = saved.settings
  if (!settings || !['transmission', 'boarding'].includes(settings.stamp) ||
      typeof settings.fileReceipt !== 'boolean' || !Array.isArray(saved.attempts) ||
      saved.attempts.length > 4) return null
  let state = newCrossing(settings)
  for (const attempt of saved.attempts) {
    state = stepCrossing(state, state.phase === 'ready' ? 'send' : 'resend').state
    const last = state.attempts.at(-1)
    if (!last || !attempt || canonicalBand(attempt.band) !== last.band || canonicalBand(attempt.key) !== last.key ||
        attempt.outcome !== last.outcome || attempt.receiptId !== last.receiptId ||
        attempt.confirmed !== last.confirmed || attempt.gateOpened !== last.gateOpened) return null
  }
  return state.attempts.length === saved.attempts.length ? state : null
}

