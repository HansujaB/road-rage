import { describe, expect, it, vi } from 'vitest'
import { createDrive } from './engine'
import { chapterEngine, districtFrame, roadsideEncounter } from './chapter-road'
import { events, licenceRoad, onRoad, streetEventObjects } from './routes'
import type { DriveEngine, DriveFrame, DriveInput, Mission } from './types'

const idle: DriveInput = { throttle: 0, brake: 0, steer: 0, lights: false, indicator: false, horn: false, interact: false }
const dt = 1 / 30

function walk(engine: DriveEngine, seconds: number, input: (f: DriveFrame) => DriveInput) {
  for (let i = 0; i < seconds * 30 && engine.frame.status === 'driving'; i++) engine.step(dt, input(engine.frame))
}

/** Drive each authored route with the exact wheel, pedals and switches available to a player. */
function carefulDriver(f: DriveFrame): DriveInput {
  let { x, d } = f.target
  let cruise = f.mission === 1 ? 8.5 : 4.2
  const near = (goal: number) => Math.max(0, Math.min(cruise, (goal - f.d) * 1.25))
  const pedestrian = f.actors.find(a => a.id === 'crossing-person')
  switch (f.target.label) {
    case 'Stop line': cruise = near(d - 3.5); break
    case 'Traffic signal': if (f.signal !== 'green' && f.d < d - 1.5) cruise = near(d - 3.5); break
    case 'Zebra crossing':
    case 'Market crossing':
    case 'Officer’s diversion':
      if (pedestrian && pedestrian.x <= 0.8) cruise = near(d - 5)
      break
    case 'Auto stand': {
      const lead = f.actors.find(a => a.id === 'lead')
      if (lead) cruise = Math.min(cruise, Math.max(0, (lead.d - f.d - 4) / 3.2))
      break
    }
    case 'Monsoon diversion': cruise = 3.7; break
    case 'Turn left': d = 61; break
    case 'Hospital Road': x = -39.5; break
    case 'Emergency entrance': {
      const cow = f.actors.find(a => a.kind === 'cow')
      if (cow && cow.x < -36 && f.d < 124) cruise = near(119)
      else cruise = near(d)
      break
    }
    case 'Police checkpoint': cruise = near(d); break
    case 'Hold at kerb': cruise = 0; break
    case 'Party parking':
    case 'Parcel desk':
    case 'Motor Works': cruise = near(d); break
  }
  // Aim along the road beyond intermediate waypoints to keep the steering stable at the marker itself.
  if (['Stop line', 'Traffic signal', 'Zebra crossing', 'Market traffic', 'Auto stand', 'Market crossing', 'Officer’s diversion'].includes(f.target.label))
    d = Math.max(d + 12, f.d + 4)
  const direction = Math.atan2(x - f.x, d - f.d)
  const difference = Math.atan2(Math.sin(direction - f.heading), Math.cos(direction - f.heading))
  const steer = Math.max(-1, Math.min(1, difference * 1.6))
  return { ...idle, lights: true, indicator: true, interact: true, steer, throttle: f.speed < cruise - 0.08 ? 0.65 : 0,
    brake: f.speed > cruise + 0.08 ? 0.55 : 0 }
}

describe('Indian driving routes', () => {
  it('keeps the first missed STOP outcome when a checkpoint retry succeeds', () => {
    const observed = vi.fn()
    const engine = chapterEngine(1, observed)
    engine.frame.d = licenceRoad.stop - 12
    engine.step(dt, idle)
    engine.frame.d = licenceRoad.stop
    walk(engine, 7, () => idle)
    expect(engine.retryCheckpoint()).toBe(true)
    engine.frame.d = licenceRoad.stop - 4
    walk(engine, 1, () => idle)
    expect(engine.frame.target.label).toBe('Traffic signal')
    expect(observed.mock.calls.flat()).toEqual(['first_reached', 'first_missed'])
  })

  it.each([true, false])('measures the unprompted second STOP once when stopped=%s', stopped => {
    const observed = vi.fn()
    const engine = chapterEngine(1, observed)
    const saved = structuredClone(engine.sectionCheckpoint!)
    saved.stage = 3
    saved.frame.d = licenceRoad.recallStop - 14
    saved.frame.target = { x: -3.5, d: licenceRoad.crossing, label: 'Zebra crossing' }
    saved.frame.objective = 'Continue straight. Give way at the zebra crossing.'
    engine.restoreCheckpoint(saved)
    expect(engine.frame.marks.filter(mark => mark.kind === 'stop').map(mark => mark.d)).toEqual([licenceRoad.stop, licenceRoad.recallStop])
    expect(roadsideEncounter(engine.frame, new Set())).toBeUndefined()
    engine.step(dt, idle)
    engine.frame.d = stopped ? licenceRoad.recallStop - 4 : licenceRoad.recallStop
    walk(engine, 1, () => idle)
    engine.frame.d = stopped ? licenceRoad.recallStop : licenceRoad.recallStop - 4
    walk(engine, 1, () => idle)
    expect(observed.mock.calls.flat()).toEqual(['second_reached', stopped ? 'second_stopped' : 'second_missed'])
    expect(engine.frame).toMatchObject({ status: 'driving', fines: 0, rules: 0, target: saved.frame.target, objective: saved.frame.objective })
  })

  it.each([1, 2] as const)('issues a speeding ticket and keeps mission %i running after the limit sign', mission => {
    const engine = chapterEngine(mission)
    const f = engine.frame
    const sign = f.marks.find(mark => mark.kind === 'limit')!
    for (let i = 0; i < 200 * 30 && f.d < sign.d; i++) engine.step(dt, carefulDriver(f))
    expect(f.d).toBeGreaterThanOrEqual(sign.d)
    const gas = { ...idle, throttle: 1 }
    for (let i = 0; i < 120 && f.fines === 0; i++) engine.step(dt, gas)
    expect(f).toMatchObject({ status: 'driving', fines: 500, violations: 1, chaseUntil: 0 })
    expect(f.speed * 3.6).toBeGreaterThan(40)
    expect(f.feedback).toContain('₹500')
  })

  it.each([
    [0, 0, 30, 0, licenceRoad.stop],
    [0, 14, 30, licenceRoad.stop - 22, licenceRoad.stop],
    [1, 26, 52, licenceRoad.stop - 4, licenceRoad.signal],
    [2, 36, 52, licenceRoad.signal - 22, licenceRoad.signal],
    [3, 53, 104, licenceRoad.signal + 1, licenceRoad.crossing],
    [4, 109, 147, licenceRoad.crossing + 5, licenceRoad.workshop],
  ])('moves an old licence checkpoint from stage %i at %i m onto the extended route', (stage, d, oldTarget, restart, goal) => {
    const engine = createDrive(1)
    const old = structuredClone(engine.sectionCheckpoint!)
    old.stage = stage
    Object.assign(old.frame, { d, xp: 125 })
    old.frame.target.d = oldTarget
    expect(engine.restoreCheckpoint(old)).toBe(true)
    expect(engine.frame).toMatchObject({ d: restart, target: { d: goal }, xp: 125 })
    expect(engine.sectionCheckpoint?.stage).toBe(stage)
    expect(old.frame.d).toBe(d)
  })

  it('shows the two delivery lessons at their own objectives, once each', () => {
    const f = chapterEngine(2).frame
    f.time = 5
    f.d = 20
    f.actors = [{ id: 'lead', kind: 'auto', x: f.x, d: 39, heading: 0 }]
    const seen = new Set<number>()
    expect(roadsideEncounter(f, seen)?.index).toBe(0)
    seen.add(0)
    expect(roadsideEncounter(f, seen)).toBeUndefined()

    f.target = { label: 'Auto stand', x: -3.5, d: 68 }
    expect(roadsideEncounter(f, seen)?.index).toBe(1)
    seen.add(1)
    expect(roadsideEncounter(f, seen)).toBeUndefined()
  })

  it('keeps kerbside cars in the same parking places across all four stories', () => {
    const parked = (mission: Mission) => districtFrame(chapterEngine(mission).frame).actors
      .filter(car => car.id.startsWith('parked-')).map(({ id, x, d }) => ({ id, x, d }))
    const cars = parked(1)
    expect(cars.length).toBeGreaterThanOrEqual(4)
    for (const { x, d } of cars) expect(onRoad(x, d)).toBe(true)
    const expected = cars.map(car => ({ ...car, x: expect.closeTo(car.x, 6) }))
    for (const mission of [2, 3, 4] as const) expect(parked(mission)).toEqual(expected)
  })

  it('keeps moving traffic out of the submerged lane and still runs the east avenue', () => {
    const e = chapterEngine(3)
    const east = () => e.frame.actors.find(car => car.id === 'east-estate')!.d
    const start = east()
    for (let seconds = 0; seconds < 80; seconds++) {
      walk(e, 1, () => idle)
      expect(e.frame.actors.some(car => Math.abs(car.x) < 7 && car.d >= 72 && car.d <= 108)).toBe(false)
    }
    expect(east()).not.toBe(start)
  })

  it('stops the car against a parked bumper and lets it back away', () => {
    const e = chapterEngine(5)
    const parked = e.frame.actors.find(car => car.id === 'parked-pier-coupe')!
    e.frame.x = parked.x
    e.frame.d = parked.d - 10
    walk(e, 3, () => ({ ...idle, throttle: 1 }))
    expect(e.frame.collisions).toBe(1)
    expect(e.frame.damage).toBeGreaterThan(0)
    const contact = e.frame.d
    expect(contact).toBeLessThan(parked.d - 3)
    walk(e, 2, () => ({ ...idle, throttle: 1 }))
    expect(e.frame.d).toBe(contact)
    walk(e, 1.5, () => ({ ...idle, brake: 1 }))
    expect(e.frame.d).toBeLessThan(contact - 1)
    expect(e.frame.collisions).toBe(1)
  })

  it('registers an impact when a moving driver enters the oncoming lane', () => {
    const e = chapterEngine(5)
    const approaching = e.frame.actors.find(car => car.id === 'avenue-coupe')!
    e.frame.x = approaching.x
    e.frame.d = approaching.d - 15
    walk(e, 3, () => ({ ...idle, throttle: 1 }))
    expect(e.frame.collisions).toBe(1)
    expect(e.frame.damage).toBeGreaterThan(0)
  })

  it.each([1, 2, 3, 4] as Mission[])('allows a careful driver to complete mission %i with no collisions or fines', mission => {
    const engine = chapterEngine(mission)
    const seen = new Set<number>()
    expect(roadsideEncounter(engine.frame, seen)).toBeUndefined()
    walk(engine, 130, frame => {
      const encounter = roadsideEncounter(frame, seen)
      if (encounter) seen.add(encounter.index)
      const display = districtFrame(frame)
      expect(onRoad(display.x, display.d)).toBe(true)
      const input = carefulDriver(frame)
      if (mission === 4 && !seen.has(3)) input.interact = false
      return input
    })
    expect([...seen].sort()).toEqual(mission === 1 || mission === 4 ? [0,1,2,3] : [0,1])
    const f = engine.frame
    expect({ status: f.status, why: f.status === 'passed' ? '' : [f.objective, f.target.label, f.x, f.d, f.feedback] })
      .toEqual({ status: 'passed', why: '' })
    expect(f.collisions).toBe(0)
    expect(f.fines).toBe(0)
    expect(f.xp).toBeGreaterThan(0)
  })

  it('records a missed stop and shows the patrol before ending the attempt', () => {
    const engine = createDrive(1)
    const ignoreSigns = (f: DriveFrame) => ({ ...idle, throttle: f.speed < 6 ? 1 : 0 })
    engine.frame.d = licenceRoad.stop - 30
    walk(engine, 6.25, ignoreSigns)
    expect(engine.frame.alert).toBeGreaterThan(0)
    expect(engine.frame.actors.some(a => a.kind === 'police')).toBe(true)
    walk(engine, 4, ignoreSigns)
    expect(engine.frame.status).toBe('failed')
    expect(engine.frame.fines).toBeGreaterThan(0)
    expect(engine.retryCheckpoint()).toBe(true)
    expect(engine.frame).toMatchObject({ target: { label: 'Stop line' }, status: 'driving', chaseUntil: 0, fines: 0, speed: 0 })
    expect(engine.frame.d).toBeGreaterThan(0)
    expect(engine.frame.d).toBeLessThan(licenceRoad.stop - 1)
  })

  it('can retry from the parked car after a collision before the first section', () => {
    const engine = chapterEngine(1)
    const f = engine.frame
    const departure = { x: f.x, d: f.d, heading: f.heading, target: f.target }
    f.heading = Math.PI / 2 // Turn across the departure junction and drive into the far kerb.
    walk(engine, 20, () => ({ ...idle, throttle: 1 }))
    expect(f.status).toBe('failed')
    expect(engine.retryCheckpoint()).toBe(true)
    expect(f).toMatchObject({ ...departure, status: 'driving', speed: 0, damage: 0, health: 100 })
  })

  it.each([
    [1, 'Traffic signal'],
    [2, 'Auto stand'],
    [3, 'Turn left'],
    [4, 'Hold at kerb'],
  ] as const)('retries the current section of mission %i and can finish it', (mission, section) => {
    const engine = chapterEngine(mission)
    const departure = engine.checkpointLabel
    const f = engine.frame
    // Approach on the authored route. At the first traffic signal, wait for its cycle to start.
    for (let i = 0; i < 60 * 30; i++) {
      if (f.target.label === section && (mission !== 1 || f.objective.includes('Wait for green'))) break
      engine.step(dt, carefulDriver(f))
    }
    expect(f.target.label).toBe(section)
    const checkpoint = engine.checkpointLabel
    expect(checkpoint).toBeTruthy()
    expect(checkpoint).not.toBe(departure)
    const earned = { xp: f.xp, rules: f.rules }
    const health = { health: f.health, friendHealth: f.friendHealth, damage: f.damage }
    expect(engine.retryCheckpoint()).toBe(false)

    const restarts = []
    for (let attempt = 0; attempt < 2; attempt++) {
      // Rush the red light, tailgate the auto, enter floodwater, or block the ambulance.
      walk(engine, 20, () => ({ ...idle, throttle: 1, lights: true }))
      expect(f.status).toBe('failed')
      expect(engine.retryCheckpoint()).toBe(true)
      expect(f).toMatchObject({
        ...earned, ...health, target: { label: section }, status: 'driving', speed: 0,
        fines: 0, collisions: 0, violations: 0, chaseUntil: 0, awaitingPapers: false,
      })
      expect(f.d).toBeGreaterThan(10)
      expect(engine.checkpointLabel).toBe(checkpoint)
      restarts.push([f.x, f.d, f.heading, f.time])
    }
    expect(restarts[1]).toEqual(restarts[0])
    walk(engine, 130, carefulDriver)
    expect(f).toMatchObject({ status: 'passed', fines: 0, collisions: 0 })
    expect(engine.retryCheckpoint()).toBe(false)
  })

  it('stalls a vehicle taking the flooded shortcut', () => {
    const engine = createDrive(3)
    walk(engine, 32, f => ({ ...idle, lights: true, throttle: f.speed < 5 ? 0.8 : 0 }))
    expect(engine.frame.status).toBe('failed')
    expect(engine.frame.feedback).toContain('Floodwater')
  })

  it('announces the hospital bay while moving and completes the drop-off with the headlights off', () => {
    const engine = chapterEngine(3)
    let sawBay = false
    walk(engine, 130, f => {
      if (f.objective.includes('Hospital reached')) sawBay = true
      return { ...carefulDriver(f), lights: false }
    })
    expect(sawBay).toBe(true)
    expect(engine.frame.status).toBe('passed')
    expect(engine.frame.feedback).toContain('Arrived at Waterfront Hospital')
    expect(engine.frame.collisions).toBe(0)
  })

  it('recognizes a stopped car two metres from the entrance after an alternate approach', () => {
    const engine = chapterEngine(3)
    Object.assign(engine.frame, { x: -37.5, d: 152 })
    engine.step(dt, idle)
    expect(engine.frame.status).toBe('passed')
    expect(engine.frame.feedback).toContain('Niko is with the emergency team')
  })

  it.each([[-6.5, 46], [-4.5, 49.5], [-7.9, 42]])('opens the papers when parked at (%s, %s) with the indicator off', (x, d) => {
    const engine = chapterEngine(4)
    const f = engine.frame
    Object.assign(f, { x, d, alert: 1 }) // A previous fine still shows on the HUD.
    const seen = new Set([0])
    engine.step(dt, idle)
    expect(roadsideEncounter(f, seen)?.index).toBe(3)
    expect(f.objective).toContain('Checkpoint reached')
    expect(f.indicator).toBe(false)

    seen.add(3)
    engine.presentCheckpointPapers()
    const points = f.xp
    engine.presentCheckpointPapers()
    expect(f.xp).toBe(points)
    expect(f.feedback).toBe('Papers accepted.')
    expect(f.target.label).toBe('Hold at kerb')
    walk(engine, 5, () => idle)
    expect(f.target.label).toBe('Hold at kerb')
    walk(engine, 1, () => idle)
    expect(roadsideEncounter(f, seen)?.index).toBe(1)
    walk(engine, 4, () => ({ ...idle, throttle: .6 }))
    expect(f.d).toBeGreaterThan(53)
    expect(f.status).toBe('driving')
    expect(f.target.label).toBe('Officer’s diversion')
    expect(f.fines).toBe(0)
  })

  it('keeps a stop in the travel lane distinct from parking, and a rolling drive-through still misses the checkpoint', () => {
    const engine = chapterEngine(4)
    const f = engine.frame
    Object.assign(f, { x: -3.5, d: 45 })
    engine.step(dt, idle)
    expect(f.objective).toContain('Pull into the gold bay')
    expect(f.awaitingPapers).toBe(false)
    // Approach in the correct lane, then drive through the paint without stopping.
    Object.assign(f, { x: -6.5, d: 35 })
    const gas = { ...idle, throttle: 1, indicator: true }
    walk(engine, 8, () => gas)
    expect(f.awaitingPapers).toBe(false)
    expect(f.status).toBe('failed')
    expect(f.feedback).toContain('Checkpoint missed')
    expect(roadsideEncounter(f, new Set())).toBeUndefined()
  })

  it('holds a stop while braking and reverses after a second press', () => {
    const engine = createDrive(5)
    walk(engine, 1, () => ({ ...idle, throttle: 1 }))
    walk(engine, 3, () => ({ ...idle, brake: 1 }))
    const stopped = engine.frame.d
    walk(engine, 2, () => ({ ...idle, brake: 1 }))
    expect(engine.frame.d).toBeCloseTo(stopped)
    engine.step(dt, idle)
    walk(engine, 1, () => ({ ...idle, brake: 1 }))
    expect(engine.frame.d).toBeLessThan(stopped)
  })

  it('keeps parked blocks closed and the junctions connected', () => {
    expect(onRoad(-17, 85)).toBe(false)
    expect(onRoad(-17, 59)).toBe(true)
    expect(onRoad(-39, 101)).toBe(true)
    expect(onRoad(80, 60)).toBe(false)
  })

  it('draws free-roam encounters and supports their full deck on an eastbound road', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.32)
    try {
      const engine = createDrive(5)
      walk(engine, 1, () => ({ ...idle, throttle: 0.7 }))
      expect(engine.frame.target.label).not.toBe('Waterfront')
      for (const kind of events) {
        const objects = streetEventObjects({ kind, x: 3, d: 60, heading: Math.PI / 2, age: 2 })
        expect([...objects.actors, ...objects.marks].every(p => Number.isFinite(p.x + p.d))).toBe(true)
      }
    } finally { random.mockRestore() }
  })
})
