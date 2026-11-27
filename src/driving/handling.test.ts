import { describe, expect, it } from 'vitest'
import { createDrive } from './engine'
import { speedometerKmh } from './handling'
import { activeSpeedLimit, districtPoint, routeMarks } from './routes'
import type { DriveInput } from './types'

const step = 1 / 60
const idle: DriveInput = { throttle: 0, brake: 0, steer: 0, lights: true, indicator: false, horn: false, interact: false }

describe.each([1, 2, 3, 4] as const)('mission %i speed control', mission => {
  it.each([1/60, .25])('travels at arcade pace at 40 and can accelerate beyond it with a %fs frame time', frameSeconds => {
    const drive = createDrive(mission)
    const gas = { ...idle, throttle: 1 }
    for (let i = 0; i < 180 && speedometerKmh(drive.frame.speed) < 40; i++) drive.step(step, gas)
    const before = drive.frame.d
    const atLimit = drive.frame.speed
    const hold = { ...idle, throttle: .008 * atLimit ** 2 / 4.5 }
    for (let i = 0; i < 1 / frameSeconds; i++) drive.step(frameSeconds, hold)
    expect(speedometerKmh(drive.frame.speed)).toBe(40)
    expect(drive.frame.d - before).toBeCloseTo(atLimit * 1.6, 1)
    expect(drive.frame.violations).toBe(0)
    drive.step(.25, gas)
    expect(speedometerKmh(drive.frame.speed)).toBeGreaterThan(40)
  })
})

it('fines a sustained speeding incident once and lets the driver slow down and carry on', () => {
  const drive = createDrive(3)
  drive.frame.x = -39.5
  const gas = { ...idle, throttle: 1 }
  for (let i = 0; i < 4 * 60; i++) drive.step(step, gas)
  expect(drive.frame).toMatchObject({ status: 'driving', fines: 500, violations: 1, chaseUntil: 0 })
  expect(drive.frame.feedback).toContain('₹500')
  for (let i = 0; i < 120 && speedometerKmh(drive.frame.speed) > 37; i++) drive.step(step, { ...idle, brake: 1 })
  expect(speedometerKmh(drive.frame.speed)).toBeLessThanOrEqual(37)
  for (let i = 0; i < 60; i++) drive.step(step, gas)
  expect(drive.frame).toMatchObject({ status: 'driving', fines: 1000, violations: 2, chaseUntil: 0 })
})

it('keeps free roam at real-time pace on fast and slow renderers', () => {
  // Start on an empty stretch where there is no room ahead for a random encounter.
  const run = (frameSeconds: number) => {
    const drive = createDrive(5)
    drive.frame.x = -39.5
    drive.frame.d = 935
    for (let i = 0; i < Math.round(3 / frameSeconds); i++)
      drive.step(frameSeconds, { ...idle, throttle: .90 })
    return drive
  }
  const slow = run(.5), normal = run(1 / 30)
  expect(slow.frame.time).toBeCloseTo(3)
  expect(speedometerKmh(slow.frame.speed)).toBe(40)
  expect(slow.frame.d).toBeCloseTo(normal.frame.d, 6)
  expect(slow.frame.speed).toBeCloseTo(normal.frame.speed, 6)
  const before = slow.frame.d
  // Balance rolling drag to hold that speed for one wall-clock second.
  const hold = { ...idle, throttle: .008 * slow.frame.speed ** 2 / 4.5 }
  slow.step(.5, hold)
  slow.step(.5, hold)
  expect(slow.frame.d - before).toBeCloseTo(40 / 3.6, 0)
})

it.each([1, 2] as const)('applies the posted limit when the car passes the visible sign in mission %i', mission => {
  const sign = routeMarks(mission).find(mark => mark.kind === 'limit')!
  const roadPosition = districtPoint(mission, sign)
  expect(activeSpeedLimit(mission, sign.d - .01)).toBeUndefined()
  expect(activeSpeedLimit(mission, districtPoint(mission, roadPosition).d)).toBe(Number(sign.label))
})

it.each([1, 3] as const)('turns from the left lane into the opposite lane at 11 km/h in mission %i', mission => {
  const engine = createDrive(mission)
  const f = engine.frame
  // Approach a straight between junctions, where each kerb is just 8 m from the centreline.
  for (let i = 0; i < 600 && f.d < 15; i++) engine.step(step, { ...idle, throttle: Number(f.speed < 3) })
  expect(f.d).toBeGreaterThanOrEqual(15)
  const startX = f.x
  for (let i = 0; i < 300 && Math.abs(f.heading) < Math.PI - .025; i++) {
    engine.step(step, { ...idle, throttle: Number(f.speed < 3), steer: 1 })
  }
  expect(Math.abs(f.heading)).toBeGreaterThan(Math.PI - .025)
  const diameter = f.x - startX
  expect(diameter).toBeGreaterThan(6)
  expect(diameter).toBeLessThan(7.1)
  expect(f.x).toBeGreaterThan(0)
  expect(f.collisions).toBe(0)
})

it('keeps a parked vehicle still and reverses its steering direction when backing up', () => {
  const engine = createDrive(3)
  for (let i = 0; i < 60; i++) engine.step(step, { ...idle, steer: 1 })
  expect(engine.frame.heading).toBe(0)
  engine.step(.25, { ...idle, steer: 1, brake: 1 })
  expect(engine.frame.heading).toBeLessThan(0)
  expect(engine.frame.d).toBeLessThan(0)
})

it('can complete a rainy U-turn with gas and steering both held down', () => {
  const engine = createDrive(3)
  const f = engine.frame
  for (let i = 0; i < 600 && f.d < 15; i++) engine.step(step, { ...idle, throttle: Number(f.speed < 4) })
  expect(f.speed).toBeCloseTo(4, 0)
  const startX = f.x
  for (let i = 0; i < 240 && Math.abs(f.heading) < Math.PI - .025; i++) {
    engine.step(step, { ...idle, throttle: 1, steer: 1 })
  }
  expect(Math.abs(f.heading)).toBeGreaterThan(Math.PI - .025)
  expect(f.x - startX).toBeLessThan(8)
  expect(f.damage).toBe(0)
})
