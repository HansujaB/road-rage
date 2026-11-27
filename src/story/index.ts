import type { Equipment, Phase, WorldEffect } from '../contracts'
import { backedUpStand } from '../fixtures'
import type { Panel, StoryCommand, StoryHooks, StoryView } from '../game-view'
import {
  boardingBands, dispatchRush, faultyTrace, newCrossing, practiceSteps, restoreCrossing, stepCrossing,
  type CrossingState, type ScannerSettings, type TaxiRun, type TicketAttempt
} from '../sim'

const openingCall = 'The curb by the cinema is full. Check the amber switchbox and see where the riders are going.'
const pierCall = 'Your partner scanned one wristband. Why did the gate count two?'
const traceCall = 'The lamp went out after the scanner sent the request. Can you tell whether the gate got it?'
const signOff = 'Two tickets. Two passengers. We’re clear.'
const practice = practiceSteps()
const practiceObjectives = [
  'Dispatch the six riders at stand A.', 'Move the stranded rider to stand B.',
  'Dispatch the rider from stand B.', 'Open the fresh rush at the switchbox.'
]
const practiceFeedback = [
  'Six riders are at A. The cab has five seats. Dispatch it to see who boards.',
  'Five riders boarded and one is still waiting. Stand B has spare seats. Move the waiting rider there.',
  'The waiting rider is now at B. Dispatch its cab to use a spare seat.',
  'All six riders boarded. A cab stand works like a server with a fixed processing rate. A waiting rider is a queued request.'
]
const initialRushSplit = 6
const lastPracticeTick = practice.length - 1
const storyRevision = 2
const fault = faultyTrace()
const [original, duplicate] = fault.attempts
const faultLines = [
  `${original.key} · Scanner sent band ${original.band}.`,
  'The gate recorded one admission and opened. A reply left the gate book.',
  'The reply was lost on the way back. The scanner received no confirmation.',
  `${duplicate.key} · Automatic retry filed ${duplicate.receiptId} and opened the gate again for the same band.`
]
const faultEffects: WorldEffect[][] = [
  [{ type: 'scan' }], [{ type: 'gateOpened' }], [],
  [{ type: 'scan' }, { type: 'gateOpened' }, { type: 'duplicate' }]
]
const defaultSettings: ScannerSettings = { stamp: 'transmission', fileReceipt: false }
const finalTick = 4
const rushInterval = 1
const departureDelay = 1.8

interface TaxiResult {
  splitA: number
  firstSplit: number
}

interface Checkpoint {
  revision: typeof storyRevision
  phase: Phase
  practiceTick: number
  splitA: number
  rushTick: number | null
  firstSplit: number | null
  taxiResult: TaxiResult | null
  traceTick: number
  bookChecked: boolean
  crossing: CrossingState
  taxiReplay: boolean
  departurePending: boolean
}

function freshShift(): Checkpoint {
  return {
    revision: storyRevision, phase: 'booth', practiceTick: 0, splitA: initialRushSplit, rushTick: null,
    firstSplit: null, taxiResult: null, traceTick: 0, bookChecked: false, crossing: newCrossing(defaultSettings),
    taxiReplay: false, departurePending: false
  }
}

function wholeBetween(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}

function validSplit(value: unknown): value is number {
  return wholeBetween(value, backedUpStand.arrivals)
}

function restore(value: unknown): Checkpoint | null {
  if (!value || typeof value !== 'object') return null
  const saved = value as Omit<Checkpoint, 'revision'> & { revision?: unknown }
  const legacy = saved.revision === undefined
  if (!legacy && saved.revision !== storyRevision) return null
  if (!['booth', 'practice', 'rush', 'promenade', 'trace', 'crossing', 'ending'].includes(saved.phase) ||
      !wholeBetween(saved.practiceTick, legacy ? finalTick : lastPracticeTick) || !validSplit(saved.splitA) ||
      (saved.rushTick !== null && !wholeBetween(saved.rushTick, finalTick)) ||
      (saved.firstSplit !== null && !validSplit(saved.firstSplit)) ||
      (saved.bookChecked !== undefined && typeof saved.bookChecked !== 'boolean') ||
      !wholeBetween(saved.traceTick, finalTick) || typeof saved.taxiReplay !== 'boolean' ||
      typeof saved.departurePending !== 'boolean') return null

  const crossing = restoreCrossing(saved.crossing)
  if (!crossing) return null
  const { phase, taxiResult, taxiReplay, departurePending } = saved
  const practiceTick = legacy ? [0, 1, 1, 2, lastPracticeTick][saved.practiceTick] : saved.practiceTick
  if (phase !== 'booth' && phase !== 'practice' && practiceTick !== lastPracticeTick) return null
  if (taxiResult !== null && (!taxiResult || !validSplit(taxiResult.splitA) ||
      !validSplit(taxiResult.firstSplit) || !dispatchRush(taxiResult.splitA).cleared)) return null
  if (['promenade', 'trace', 'crossing', 'ending'].includes(phase) && !taxiResult) return null
  if (saved.rushTick !== null && saved.firstSplit === null) return null
  if (phase === 'rush' && saved.rushTick === finalTick && dispatchRush(saved.splitA).cleared) return null
  if (taxiReplay && (phase !== 'rush' || crossing.phase !== 'complete' || !taxiResult)) return null
  if (crossing.attempts.length && !taxiReplay && phase !== 'crossing' && phase !== 'ending') return null
  if ((phase === 'crossing' || phase === 'ending') && saved.traceTick !== finalTick) return null
  if ((phase === 'ending') !== (!taxiReplay && crossing.phase === 'complete')) return null
  if (departurePending && phase !== 'ending') return null

  return {
    revision: storyRevision, phase, practiceTick, splitA: saved.splitA, rushTick: saved.rushTick,
    firstSplit: saved.firstSplit, taxiResult, traceTick: saved.traceTick, bookChecked: saved.bookChecked ?? false,
    crossing, taxiReplay, departurePending
  }
}

function splitLabel(splitA: number) {
  return `${splitA} / ${backedUpStand.arrivals - splitA}`
}

function taxiReceipt(result: TaxiResult | null) {
  if (!result) return ''
  const { capacityA, capacityB, queueA, queueB } = backedUpStand
  return [
    `Waiting before dispatch    A ${queueA} · B ${queueB}`,
    `Seats per minute           A ${capacityA} · B ${capacityB}`,
    `First split                ${splitLabel(result.firstSplit)}`,
    `Clearing split             ${splitLabel(result.splitA)}`,
    'Waiting after four waves   A 0 · B 0',
    'Load balancing routes requests to servers with spare capacity so a backed-up queue can drain.'
  ].join('\n')
}

function scannerReceipt(crossing: CrossingState) {
  if (crossing.phase !== 'complete') return ''
  return [
    `Fault trace    1 wristband · ${fault.admissions} gate openings`,
    `Fault receipts ${original.key} → ${original.receiptId} · ${duplicate.key} → ${duplicate.receiptId}`,
    `Repaired test  ${crossing.admissions} admissions · ${crossing.confirmed.length} confirmations`,
    ...crossing.ledger.entries.map(({ band, receiptId }) => `${band}    ${receiptId}`),
    `Retry for ${boardingBands[0]} returned its existing receipt. Retry for ${boardingBands[1]} recorded its first admission.`,
    'In an API, the boarding number is an idempotency key. The server records the result with the work. A retry with the same key returns that result if it exists or processes the request once.'
  ].join('\n')
}

function describeAttempt(attempt: TicketAttempt) {
  const base = `${attempt.key} · ${attempt.band}`
  switch (attempt.outcome) {
    case 'admitted': return `${base} · Gate opened${attempt.receiptId ? ` · ${attempt.receiptId}` : ''}${attempt.confirmed ? '' : ' · No confirmation'}`
    case 'returned': return `${base} · Returned ${attempt.receiptId} · Gate stayed closed`
    case 'duplicate': return `${base} · Duplicate admission${attempt.receiptId ? ` · ${attempt.receiptId}` : ''}`
    case 'request_lost': return `${base} · No ledger entry · Gate stayed closed`
    case 'invalid': return `${base} · Boarding number belongs to a different band`
  }
}

function rushFeedback(run: TaxiRun | null, tick: number | null, firstSplit: number | null) {
  if (!run || tick === null) return firstSplit === null
    ? 'Twelve riders arrive each minute. Set how many walk to each stand.'
    : 'A needs spare seats to clear its backlog. B can board up to nine riders each minute.'
  if (tick < finalTick) return 'Watch the queues as each wave arrives and boards.'
  const last = run.ticks[finalTick - 1]
  if (last.queueB) return `B still has ${last.queueB} waiting. It received ${run.splitB} riders per minute and could board ${run.capacityB}.`
  if (run.splitA === run.capacityA) return `A still has ${last.queueA} riders waiting. It boarded as many riders as it received each minute, leaving no spare seat to reduce the queue.`
  return `A still has ${last.queueA} waiting. It received ${run.splitA} riders per minute and could board ${run.capacityA}.`
}

function crossingFeedback(crossing: CrossingState, bookChecked: boolean) {
  if (crossing.phase === 'missing') return bookChecked ? ledgerInspection(crossing) :
    'The confirmation light went dark. Check the gate book before resending.'
  if (crossing.phase === 'failed') return crossing.settings.stamp === 'transmission'
    ? 'The retry used a fresh transmission number, so the gate treated it as new work and admitted the same band twice. Reset and try the printed boarding number.'
    : 'The retry reused the boarding number, but there was no receipt for the gate to return. The band was admitted twice. Reset and file the receipt on admission.'
  if (crossing.phase === 'complete') return 'Both bands are confirmed. Your partner is carrying the instruments aboard.'
  if (crossing.bandIndex === 1) return 'The ledger returned the filed receipt. The gate stayed closed. The next band is ready.'
  return 'Choose the number to stamp on each request and whether to file a receipt at admission.'
}

function ledgerInspection(crossing: CrossingState) {
  const last = crossing.attempts.at(-1)
  if (!last) return 'The test ledger is empty. Run a crossing to inspect its entries.'
  if (last.outcome === 'request_lost') return `The gate book has no entry for ${last.band}. In this test its request never reached the gate. What will the retry do?`
  if (last.outcome === 'duplicate') return `The ledger shows two admissions for ${last.band}. ${last.receiptId ? 'Compare the stamped numbers on the entries.' : 'There was no filed receipt to return on the retry.'}`
  if (crossing.phase === 'missing') return `The gate admitted ${last.band}${last.receiptId ? ` and filed ${last.receiptId}` : ' without filing a receipt'}. The confirmation never reached the scanner. What will the retry do?`
  return describeAttempt(last)
}

function traceFeedback(tick: number, bookChecked: boolean) {
  switch (tick) {
    case 0: return 'Send one request for the wristband to follow it through the gate.'
    case 1: return 'The request has left the scanner. Follow it to the gate.'
    case 2: return 'One admission opened the gate. Follow the reply back to the scanner.'
    case 3: return bookChecked
      ? `The book shows ${original.receiptId} for ${original.band}. Predict what happens when the scanner retries with a fresh transmission number.`
      : 'The confirmation light is dark. Check the gate book before attempting a retry.'
    default: return 'The retry used a fresh transmission number, so the gate counted the wristband twice. Continue to repair the scanner.'
  }
}

export function createStory(saved: unknown, hooks: StoryHooks) {
  let state = restore(saved) ?? freshShift()
  let run: TaxiRun | null = state.rushTick === null ? null : dispatchRush(state.splitA)
  let panel: Panel = null
  let elapsed = 0
  let caption = state.phase === 'booth' ? openingCall : state.phase === 'promenade' ? pierCall : ''
  let captionTime = caption ? 11 : 0
  let feedback: string | null = null

  function say(line: string) {
    caption = line
    captionTime = line ? 11 : 0
  }

  function persist(effects: WorldEffect[] = []) {
    hooks.save(structuredClone(state))
    for (const effect of effects) hooks.effect(effect)
  }

  function enter(phase: Phase, nextPanel: Panel) {
    state.phase = phase
    state.bookChecked = false
    panel = nextPanel
    feedback = null
    elapsed = 0
  }

  function rewind() {
    run = null
    state.rushTick = null
    elapsed = 0
    feedback = null
  }

  function busy() {
    switch (state.phase) {
      case 'rush': return state.rushTick !== null && state.rushTick < finalTick
      case 'ending': return state.departurePending
      default: return false
    }
  }

  function objective() {
    switch (state.phase) {
      case 'booth': return 'Find the amber split box by the cinema.'
      case 'practice': return practiceObjectives[state.practiceTick]
      case 'rush': return 'Clear both taxi queues at the split box.'
      case 'promenade': return 'Follow the promenade to the pier scanner.'
      case 'trace': return state.traceTick === 3 && !state.bookChecked
        ? 'Check the gate book at the scanner.' : 'Find out why one wristband opened the gate twice.'
      case 'crossing': return state.crossing.phase === 'missing'
        ? state.bookChecked ? 'Resend the pending boarding request.' : 'Check the gate book at the scanner.'
        : 'Get both wristbands through the ferry gate.'
      case 'ending': return state.departurePending ? 'Watch the last ferry.' : 'Shift complete. Visit the scanner to read your receipts or replay.'
    }
  }

  function sceneFeedback() {
    if (feedback !== null) return feedback
    switch (state.phase) {
      case 'booth': return ''
      case 'practice': return practiceFeedback[state.practiceTick]
      case 'rush': return rushFeedback(run, state.rushTick, state.firstSplit)
      case 'promenade': return 'Both taxi queues cleared. Your partner has reached the pier.'
      case 'trace': return traceFeedback(state.traceTick, state.bookChecked)
      case 'crossing': return crossingFeedback(state.crossing, state.bookChecked)
      case 'ending': return state.departurePending ? crossingFeedback(state.crossing, false) : 'Your partner and the instruments are on their way home.'
    }
  }

  function view(): StoryView {
    const { phase, practiceTick, splitA, rushTick, traceTick, bookChecked, crossing, taxiResult } = state
    const tick = phase === 'practice' ? practiceTick : phase === 'rush' ? rushTick ?? 0 : phase === 'trace' ? traceTick : 0
    const lesson = practice[practiceTick]
    const queue = phase === 'practice' ? lesson : phase === 'booth' ? practice[0] :
      phase === 'rush' ? run?.ticks[tick - 1] ?? backedUpStand : { queueA: 0, queueB: 0 }
    const admissions = phase === 'promenade' ? fault.admissions : phase === 'trace' ?
      (traceTick === finalTick ? fault.admissions : Number(traceTick >= 2)) : crossing.admissions
    const trace = phase === 'crossing' || phase === 'ending'
      ? crossing.attempts.map((attempt, index) => crossing.phase === 'missing' && !bookChecked && index === crossing.attempts.length - 1
        ? `${attempt.key} · ${attempt.band} · No confirmation` : describeAttempt(attempt))
      : faultLines.slice(0, traceTick)
    const band = boardingBands[crossing.bandIndex]
    const bookEntries = !bookChecked ? [] : phase === 'trace' ? fault.ledger.entries.slice(0, admissions) :
      crossing.ledger.entries.filter(entry => entry.band === band)
    return {
      phase, panel, objective: objective(), caption, feedback: sceneFeedback(),
      queueA: queue.queueA, queueB: queue.queueB, splitA, tick, busy: busy(),
      canRewind: phase === 'rush' && rushTick === finalTick && run?.cleared === false,
      practice: { arrivalsA: lesson.arrivalsA, arrivalsB: lesson.arrivalsB, seatsA: lesson.seatsA,
        seatsB: lesson.seatsB, boardedA: lesson.boardedA, boardedB: lesson.boardedB },
      stamp: crossing.settings.stamp, fileReceipt: crossing.settings.fileReceipt,
      admissions, band, trace, bookChecked, bookEntries: bookEntries.map(entry => ({ ...entry })), crossing: crossing.phase,
      taxiReceipt: taxiReceipt(taxiResult), scannerReceipt: scannerReceipt(crossing)
    }
  }

  function use(equipment: Equipment) {
    if (panel || (equipment !== 'splitBox' && equipment !== 'scanner')) return
    switch (state.phase) {
      case 'booth':
        if (equipment !== 'splitBox') return
        enter('practice', 'practice')
        persist()
        return
      case 'practice':
        if (equipment === 'splitBox') panel = 'practice'
        return
      case 'rush':
        if (equipment === 'splitBox') panel = 'routing'
        return
      case 'promenade':
        if (equipment === 'splitBox') {
          panel = 'taxiReceipt'
          return
        }
        enter('trace', 'trace')
        say(traceCall)
        persist()
        return
      case 'trace':
        if (equipment === 'scanner') panel = 'trace'
        return
      case 'crossing':
        if (equipment === 'scanner') panel = 'scanner'
        return
      case 'ending':
        panel = 'receipts'
    }
  }

  function continueFromPanel() {
    if (busy()) return
    if (panel === 'practice') {
      if (state.practiceTick !== lastPracticeTick) return
      enter('rush', 'routing')
      persist()
    } else if (panel === 'trace') {
      if (state.traceTick !== finalTick) return
      enter('crossing', 'scanner')
      persist()
    } else if (panel === 'taxiReceipt' || panel === 'receipts') {
      panel = null
      persist()
    }
  }

  function crossingAction(action: 'send' | 'resend' | 'wait' | 'inspect' | 'reset') {
    if (panel === 'trace' && action === 'inspect' && state.traceTick >= 3) {
      state.bookChecked = true
      persist()
      return
    }
    if (panel !== 'scanner') return
    if (action === 'inspect') {
      state.bookChecked = true
      feedback = state.crossing.phase === 'missing' || state.crossing.phase === 'failed' ? null : ledgerInspection(state.crossing)
      persist()
      return
    }
    if (action === 'wait') {
      if (state.crossing.phase === 'missing') feedback = state.bookChecked
        ? 'The scanner is still waiting. Use what you found in the gate book to decide what a retry will do.'
        : 'The scanner is still waiting. Check the gate book to see what it recorded.'
      return
    }
    if (action === 'resend' && !state.bookChecked) return
    const next = stepCrossing(state.crossing, action)
    if (next.state === state.crossing) return
    state.crossing = next.state
    state.bookChecked = next.state.phase === 'failed'
    feedback = action === 'reset' ? 'Test ledger cleared. Choose your settings and run another crossing.' : null
    if (next.state.phase === 'complete') {
      enter('ending', 'receipts')
      state.departurePending = true
    }
    persist(next.effects)
  }

  function restart() {
    switch (state.phase) {
      case 'rush':
        rewind()
        state.splitA = initialRushSplit
        break
      case 'promenade':
      case 'trace':
      case 'ending':
        state.traceTick = 0
        state.crossing = newCrossing(defaultSettings)
        state.departurePending = false
        state.phase = 'promenade'
        break
      case 'crossing':
        state.crossing = newCrossing(state.crossing.settings)
        break
      default:
        state = freshShift()
        rewind()
    }
    enter(state.phase, null)
    say(state.phase === 'booth' ? openingCall : state.phase === 'promenade' ? pierCall : '')
    persist()
  }

  function replay(mission: 'taxi' | 'scanner') {
    if (panel !== 'receipts' && !(panel === 'taxiReceipt' && mission === 'taxi')) return
    if (state.departurePending) return
    if (mission === 'taxi') {
      const fromEnding = state.phase === 'ending'
      enter('rush', null)
      rewind()
      state.taxiReplay = fromEnding
      state.splitA = initialRushSplit
      state.firstSplit = null
      say(openingCall)
    } else {
      enter('promenade', null)
      state.traceTick = 0
      state.crossing = newCrossing(defaultSettings)
      say(pierCall)
    }
    persist()
  }

  function act(command: StoryCommand) {
    switch (command.type) {
      case 'use': return use(command.equipment)
      case 'close':
        if (panel) {
          panel = null
          persist()
        }
        return
      case 'continue': return continueFromPanel()
      case 'split':
        if (panel === 'routing' && state.rushTick === null && validSplit(command.value) && command.value !== state.splitA) {
          state.splitA = command.value
          persist()
        }
        return
      case 'dispatch':
        if (panel === 'practice' && (state.practiceTick === 0 || state.practiceTick === 2)) {
          state.practiceTick++
          persist([{ type: 'dispatch' }, ...practice[state.practiceTick].effects])
        }
        if (panel === 'routing' && state.rushTick === null) {
          run = dispatchRush(state.splitA)
          state.rushTick = 0
          state.firstSplit ??= state.splitA
          persist(run.effects)
        }
        return
      case 'moveRider':
        if (panel === 'practice' && state.practiceTick === 1) {
          state.practiceTick++
          persist(practice[state.practiceTick].effects)
        }
        return
      case 'advanceTrace':
        if (panel === 'trace' && state.traceTick < finalTick && (state.traceTick !== 3 || state.bookChecked)) {
          state.traceTick++
          persist(faultEffects[state.traceTick - 1])
        }
        return
      case 'rewind':
        if (panel === 'routing' && state.rushTick === finalTick && run?.cleared === false) {
          rewind()
          persist()
        }
        return
      case 'stamp':
      case 'fileReceipt':
        if (panel !== 'scanner' || state.crossing.attempts.length) return
        if (command.type === 'stamp') {
          if (command.value !== 'transmission' && command.value !== 'boarding') return
          state.crossing.settings.stamp = command.value
        } else {
          if (typeof command.value !== 'boolean') return
          state.crossing.settings.fileReceipt = command.value
        }
        feedback = null
        persist()
        return
      case 'send':
      case 'resend':
      case 'wait':
      case 'inspect':
      case 'reset': return crossingAction(command.type)
      case 'restart': return restart()
      case 'replayTaxi': return replay('taxi')
      case 'replayScanner': return replay('scanner')
    }
  }

  function finishRush(finished: TaxiRun) {
    state.taxiResult = { splitA: finished.splitA, firstSplit: state.firstSplit ?? finished.splitA }
    if (state.taxiReplay) {
      state.taxiReplay = false
      enter('ending', panel ? 'receipts' : null)
      say('Both curbs are clear. That’s the shift.')
    } else {
      enter('promenade', panel ? 'taxiReceipt' : null)
      say(pierCall)
    }
  }

  function advance() {
    switch (state.phase) {
      case 'rush':
        if (!run || state.rushTick === null) return
        state.rushTick++
        if (state.rushTick === finalTick && run.cleared) finishRush(run)
        persist(run.ticks[state.rushTick - 1].effects)
        return
      case 'ending':
        state.departurePending = false
        say(signOff)
        persist([{ type: 'ferryDeparted' }])
    }
  }

  function update(dtSeconds: number) {
    if (dtSeconds <= 0 || !Number.isFinite(dtSeconds)) return
    captionTime -= dtSeconds
    if (captionTime <= 0) caption = ''
    if (!busy()) return
    const interval = state.phase === 'rush' ? rushInterval : departureDelay
    elapsed += dtSeconds
    while (busy() && elapsed + 1e-9 >= interval) {
      elapsed = Math.max(0, elapsed - interval)
      advance()
    }
  }

  return { view, act, update }
}

