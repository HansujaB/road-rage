import { describe, expect, it } from 'vitest'
import type { WorldEffect } from '../contracts'
import { createStory } from './index'

function shift(saved?: unknown) {
  let checkpoint = saved
  const effects: WorldEffect[] = []
  const story = createStory(checkpoint, {
    effect: event => effects.push(event),
    save: snapshot => { checkpoint = JSON.parse(JSON.stringify(snapshot)) }
  })
  return { ...story, effects, reload: (transform = (snapshot: unknown) => snapshot) => shift(transform(checkpoint)) }
}

type Shift = ReturnType<typeof shift>

function startRush(story: Shift) {
  story.act({ type: 'use', equipment: 'splitBox' })
  story.act({ type: 'dispatch' })
  story.act({ type: 'moveRider' })
  story.act({ type: 'dispatch' })
  story.act({ type: 'continue' })
}

function clearRush(story: Shift, split = 4) {
  story.act({ type: 'split', value: split })
  story.act({ type: 'dispatch' })
  story.update(4)
}

function enterScanner(story: Shift) {
  startRush(story)
  clearRush(story)
  story.act({ type: 'continue' })
  story.act({ type: 'use', equipment: 'scanner' })
  for (let tick = 0; tick < 3; tick++) story.act({ type: 'advanceTrace' })
  story.act({ type: 'inspect' })
  story.act({ type: 'advanceTrace' })
  story.act({ type: 'continue' })
}

function armScanner(story: Shift) {
  story.act({ type: 'stamp', value: 'boarding' })
  story.act({ type: 'fileReceipt', value: true })
}

function boardBoth(story: Shift) {
  for (const type of ['send', 'inspect', 'resend', 'send', 'inspect', 'resend'] as const) story.act({ type })
}

function oldCheckpoint(snapshot: unknown, legacyBand = 'LUCIA-01') {
  const saved = JSON.parse(JSON.stringify(snapshot, (_key, value) => value === 'BAND-01' ? legacyBand : value))
  delete saved.revision
  delete saved.bookChecked
  if (saved.practiceTick === 3) saved.practiceTick = 4
  return saved
}

describe('taxi mission and checkpoint', () => {
  it('waits for each practice decision and carries one stranded rider across the stands after a reload', () => {
    const story = shift()
    story.act({ type: 'use', equipment: 'scanner' })
    story.act({ type: 'dispatch' })
    expect(story.view().phase).toBe('booth')
    expect(story.effects).toEqual([])
    story.act({ type: 'use', equipment: 'splitBox' })
    expect(story.view()).toMatchObject({ phase: 'practice', panel: 'practice', queueA: 6, queueB: 0, busy: false, tick: 0 })
    story.act({ type: 'continue' })
    story.act({ type: 'moveRider' })
    story.update(60)
    expect(story.view()).toMatchObject({ tick: 0, queueA: 6, queueB: 0 })
    story.act({ type: 'dispatch' })
    expect(story.view()).toMatchObject({ tick: 1, queueA: 1, queueB: 0, practice: { boardedA: 5, boardedB: 0 } })
    story.act({ type: 'close' })
    const restored = story.reload()
    restored.act({ type: 'moveRider' })
    restored.update(60)
    expect(restored.view()).toMatchObject({ panel: null, tick: 1, queueA: 1, queueB: 0 })
    restored.act({ type: 'use', equipment: 'splitBox' })
    restored.act({ type: 'dispatch' })
    expect(restored.effects).toEqual([])
    restored.act({ type: 'moveRider' })
    expect(restored.view()).toMatchObject({ tick: 2, queueA: 0, queueB: 1 })
    restored.act({ type: 'dispatch' })
    expect(restored.view()).toMatchObject({ tick: 3, queueA: 0, queueB: 0, practice: { boardedB: 1 } })
    expect(restored.effects).toEqual([{ type: 'riderMoved' }, { type: 'dispatch' }, { type: 'cabDeparted', stand: 'B' }])
    restored.act({ type: 'continue' })
    expect(restored.view()).toMatchObject({ phase: 'rush', panel: 'routing', tick: 0, queueA: 4, queueB: 0, splitA: 6 })
  })

  it('restores a committed rush, rewinds a stalled queue and preserves the first choice on the receipt', () => {
    const story = shift()
    startRush(story)
    story.act({ type: 'split', value: 5 })
    story.act({ type: 'dispatch' })
    story.act({ type: 'split', value: 3 })
    story.act({ type: 'rewind' })
    story.update(1)
    story.act({ type: 'close' })
    const restored = story.reload()
    expect(restored.view()).toMatchObject({ phase: 'rush', panel: null, splitA: 5, tick: 1, queueA: 4, busy: true })
    expect(restored.effects).toEqual([])
    restored.update(3)
    expect(restored.view()).toMatchObject({ queueA: 4, queueB: 0, busy: false, canRewind: true })
    expect(restored.view().feedback).toContain('boarded as many riders as it received')
    restored.act({ type: 'use', equipment: 'splitBox' })
    restored.act({ type: 'rewind' })
    expect(restored.view()).toMatchObject({ canRewind: false, queueA: 4, queueB: 0, tick: 0 })
    clearRush(restored)
    expect(restored.view()).toMatchObject({ phase: 'promenade', panel: 'taxiReceipt', queueA: 0, queueB: 0, admissions: 2 })
    expect(restored.view().taxiReceipt).toMatch(/First split\s+5 \/ 7\nClearing split\s+4 \/ 8/)
    expect(restored.view().taxiReceipt).toContain('Load balancing')
    const reopened = restored.reload()
    expect(reopened.view().panel).toBeNull()
    reopened.act({ type: 'use', equipment: 'splitBox' })
    expect(reopened.view().panel).toBe('taxiReceipt')
    reopened.act({ type: 'replayTaxi' })
    expect(reopened.view()).toMatchObject({ phase: 'rush', panel: null, queueA: 4, splitA: 6 })
  })
})

describe('crossing and the last ferry', () => {
  it('reconstructs the fault one action at a time and checks the gate book before demonstrating the duplicate', () => {
    const story = shift()
    startRush(story)
    clearRush(story)
    story.act({ type: 'continue' })
    story.act({ type: 'use', equipment: 'scanner' })
    story.update(60)
    expect(story.view()).toMatchObject({ phase: 'trace', tick: 0, admissions: 0, busy: false })
    story.act({ type: 'advanceTrace' })
    story.act({ type: 'advanceTrace' })
    expect(story.view()).toMatchObject({ tick: 2, admissions: 1, bookChecked: false, bookEntries: [] })
    expect(story.view().trace).toHaveLength(2)
    story.act({ type: 'continue' })
    story.act({ type: 'advanceTrace' })
    story.act({ type: 'advanceTrace' })
    expect(story.view()).toMatchObject({ tick: 3, admissions: 1, bookChecked: false })
    story.act({ type: 'inspect' })
    expect(story.view()).toMatchObject({ bookChecked: true, bookEntries: [{ band: 'BAND-01', key: 'TX-001', receiptId: 'PIER-001' }] })
    story.act({ type: 'close' })
    const restored = story.reload()
    expect(restored.effects).toEqual([])
    restored.update(60)
    expect(restored.view()).toMatchObject({ panel: null, tick: 3, admissions: 1, bookChecked: true })
    restored.act({ type: 'use', equipment: 'scanner' })
    restored.act({ type: 'advanceTrace' })
    expect(restored.view()).toMatchObject({ phase: 'trace', tick: 4, admissions: 2, busy: false })
    expect(restored.view().trace.join(' ')).toMatch(/TX-001.*reply was lost.*TX-002.*PIER-002/)
    expect(restored.view().bookEntries).toHaveLength(2)
    expect(story.effects.filter(event => event.type === 'gateOpened')).toHaveLength(1)
    expect(restored.effects).toEqual([{ type: 'scan' }, { type: 'gateOpened' }, { type: 'duplicate' }])
    restored.act({ type: 'continue' })
    expect(restored.view()).toMatchObject({ phase: 'crossing', panel: 'scanner', admissions: 0, crossing: 'ready', band: 'BAND-01', trace: [], bookChecked: false })
  })

  it.each([
    ['transmission', true, 'TX-001', 'TX-002'],
    ['boarding', false, 'BAND-01', 'BAND-01']
  ] as const)('shows a duplicate with %s stamps and file receipt %s, then resets only the live test', (stamp, fileReceipt, firstKey, retryKey) => {
    const story = shift()
    enterScanner(story)
    story.act({ type: 'stamp', value: stamp })
    story.act({ type: 'fileReceipt', value: fileReceipt })
    story.act({ type: 'send' })
    story.act({ type: 'inspect' })
    story.act({ type: 'resend' })
    expect(story.view()).toMatchObject({ crossing: 'failed', admissions: 2 })
    expect(story.view().trace[0]).toContain(firstKey)
    expect(story.view().trace[1]).toContain(retryKey)
    expect(story.view().trace[1]).toContain('Duplicate admission')
    expect(story.effects.slice(-3)).toEqual([{ type: 'scan' }, { type: 'gateOpened' }, { type: 'duplicate' }])
    const restored = story.reload()
    restored.act({ type: 'use', equipment: 'scanner' })
    expect(restored.view()).toMatchObject({ crossing: 'failed', admissions: 2 })
    restored.act({ type: 'reset' })
    expect(restored.view()).toMatchObject({ crossing: 'ready', admissions: 0, band: 'BAND-01', trace: [], stamp, fileReceipt, bookChecked: false })
    expect(restored.effects).toEqual([])
    armScanner(restored)
    boardBoth(restored)
    expect(restored.view()).toMatchObject({ phase: 'ending', crossing: 'complete', admissions: 2 })
    expect(restored.view().scannerReceipt).toContain('Fault receipts TX-001 → PIER-001 · TX-002 → PIER-002')
  })

  it('restores both deliveries and confirms two unique admissions before departing once', () => {
    const story = shift()
    enterScanner(story)
    armScanner(story)
    story.act({ type: 'send' })
    story.act({ type: 'stamp', value: 'transmission' })
    story.act({ type: 'fileReceipt', value: false })
    story.act({ type: 'close' })
    const pending = story.reload()
    expect(pending.view()).toMatchObject({ panel: null, crossing: 'missing', band: 'BAND-01', admissions: 1, stamp: 'boarding', fileReceipt: true, bookChecked: false })
    pending.act({ type: 'resend' })
    expect(pending.effects).toEqual([])
    pending.act({ type: 'use', equipment: 'scanner' })
    pending.act({ type: 'resend' })
    expect(pending.effects).toEqual([])
    pending.act({ type: 'wait' })
    pending.update(60)
    expect(pending.view().admissions).toBe(1)
    pending.act({ type: 'inspect' })
    expect(pending.view().bookEntries).toEqual([{ band: 'BAND-01', key: 'BAND-01', receiptId: 'PIER-001' }])
    expect(pending.view().feedback).toContain('confirmation never reached the scanner')
    pending.act({ type: 'resend' })
    expect(pending.effects).toEqual([{ type: 'scan' }])
    expect(pending.view()).toMatchObject({ band: 'BAND-02', admissions: 1, crossing: 'ready' })
    expect(pending.view().trace[1]).toContain('Returned PIER-001')
    pending.act({ type: 'send' })
    const dropped = pending.reload()
    dropped.act({ type: 'use', equipment: 'scanner' })
    expect(dropped.view().trace.at(-1)).toContain('No confirmation')
    dropped.act({ type: 'inspect' })
    expect(dropped.view()).toMatchObject({ bookChecked: true, bookEntries: [] })
    expect(dropped.view().feedback).toContain('request never reached the gate')
    expect(dropped.view()).toMatchObject({ crossing: 'missing', band: 'BAND-02', admissions: 1 })
    dropped.act({ type: 'resend' })
    expect(dropped.effects).toEqual([{ type: 'scan' }, { type: 'gateOpened' }])
    expect(dropped.view()).toMatchObject({ phase: 'ending', panel: 'receipts', crossing: 'complete', busy: true, admissions: 2 })
    dropped.act({ type: 'close' })
    const sailing = dropped.reload()
    sailing.update(1.8)
    sailing.update(1.8)
    expect(sailing.effects).toEqual([{ type: 'ferryDeparted' }])
    expect(sailing.view()).toMatchObject({ phase: 'ending', panel: null, caption: 'Two tickets. Two passengers. We’re clear.', busy: false })
    const afterDeparture = sailing.reload()
    afterDeparture.update(5)
    expect(afterDeparture.effects).toEqual([])
    afterDeparture.act({ type: 'use', equipment: 'scanner' })
    expect(afterDeparture.view().panel).toBe('receipts')
    expect(afterDeparture.view().scannerReceipt).toContain('idempotency key')
    expect(afterDeparture.view().scannerReceipt).toContain('BAND-02    PIER-002')
  })

  it('replays either mission independently from the debrief', () => {
    const story = shift()
    enterScanner(story)
    armScanner(story)
    boardBoth(story)
    story.act({ type: 'replayTaxi' })
    expect(story.view().phase).toBe('ending')
    story.update(1.8)
    const receipt = story.view().scannerReceipt
    story.act({ type: 'replayTaxi' })
    const replay = story.reload()
    replay.act({ type: 'use', equipment: 'splitBox' })
    clearRush(replay, 3)
    expect(replay.view()).toMatchObject({ phase: 'ending', panel: 'receipts', scannerReceipt: receipt })
    expect(replay.effects.some(effect => effect.type === 'ferryDeparted')).toBe(false)
    const taxi = replay.view().taxiReceipt
    replay.act({ type: 'replayScanner' })
    expect(replay.view()).toMatchObject({ phase: 'promenade', panel: null, taxiReceipt: taxi, scannerReceipt: '', admissions: 2 })
    replay.act({ type: 'use', equipment: 'scanner' })
    expect(replay.view()).toMatchObject({ phase: 'trace', tick: 0, admissions: 0, busy: false })
  })

  it('recovers an invalid snapshot as a new shift', () => {
    expect(shift({ phase: 'ending', crossing: { phase: 'complete', admissions: 100 } }).view().phase).toBe('booth')
  })

  it.each(['INEZ-01', 'LUCIA-01'])('upgrades a v1 checkpoint without losing the taxi receipt or the pending %s admission', legacyBand => {
    const story = shift()
    enterScanner(story)
    armScanner(story)
    story.act({ type: 'send' })
    const restored = story.reload(snapshot => oldCheckpoint(snapshot, legacyBand))
    expect(restored.view()).toMatchObject({ phase: 'crossing', crossing: 'missing', band: 'BAND-01', admissions: 1, bookChecked: false })
    expect(restored.view().taxiReceipt).toBe(story.view().taxiReceipt)
    expect(restored.effects).toEqual([])
    restored.act({ type: 'use', equipment: 'scanner' })
    restored.act({ type: 'inspect' })
    restored.act({ type: 'resend' })
    expect(restored.effects).toEqual([{ type: 'scan' }])
    expect(restored.view().trace[1]).toContain('Returned PIER-001')
  })

  it('reopens completed v1 receipts without making the ferry depart a second time', () => {
    const story = shift()
    enterScanner(story)
    armScanner(story)
    boardBoth(story)
    story.update(1.8)
    const restored = story.reload(oldCheckpoint)
    restored.update(10)
    restored.act({ type: 'use', equipment: 'scanner' })
    expect(restored.view()).toMatchObject({ phase: 'ending', panel: 'receipts', admissions: 2, busy: false })
    expect(restored.view().scannerReceipt).toContain('BAND-01    PIER-001')
    expect(restored.effects).toEqual([])
  })

  it('restarts the pier checkpoint from the ending and keeps the dispatch receipt', () => {
    const story = shift()
    enterScanner(story)
    armScanner(story)
    boardBoth(story)
    const taxi = story.view().taxiReceipt
    story.act({ type: 'close' })
    story.act({ type: 'restart' })
    story.update(6)
    expect(story.view()).toMatchObject({ phase: 'promenade', panel: null, taxiReceipt: taxi, scannerReceipt: '' })
    expect(story.effects.some(effect => effect.type === 'ferryDeparted')).toBe(false)
  })
})

