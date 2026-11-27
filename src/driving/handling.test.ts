import { expect, it } from 'vitest'
import { createDrive } from './engine'
import type { DriveInput } from './types'

const step = 1 / 60
const idle: DriveInput = { throttle: 0, brake: 0, steer: 0, lights: true, indicator: false, horn: false, interact: false }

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
