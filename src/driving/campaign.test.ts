import { expect, it } from 'vitest'
import { beginChapter, homePartner, interactOnFoot, stepOnFoot, takeControl, usePrompt, type StagingFrame } from './campaign'
import { HOME_WALLS } from './home-layout'
import type { DriveInput } from './types'

function walk(stage: StagingFrame, x: number, z: number, metres: number) {
  const input: DriveInput = {
    steer: x, throttle: Math.max(0, -z), brake: Math.max(0, z),
    lights: false, indicator: false, horn: false, interact: false
  }
  const steps = Math.ceil(metres / .05)
  for (let i = 0; i < steps; i++) stepOnFoot(stage, metres / (steps * 2.85), input)
}

it.each([1, 3, 5] as const)('keeps a clear walk from chapter %i spawn to the apartment door', mission => {
  const stage = beginChapter(mission)
  takeControl(stage)
  walk(stage, 0, -1, 4.7)
  expect(usePrompt(stage)).toBe('Leave home')
  interactOnFoot(stage)
  expect(stage.phase).toBe('street')
  walk(stage, -1, 0, 1.35)
  walk(stage, 0, 1, .9)
  expect(usePrompt(stage)).toBe('Go inside')
  interactOnFoot(stage)
  expect(stage.phase).toBe('home')
  expect(usePrompt(stage)).toBe('Leave home')
})

it('allows walking around both long sides of the double bed and blocks walking through it', () => {
  const stage = beginChapter(3)
  takeControl(stage)
  walk(stage, 1, 0, 4)
  expect(stage.x).toBeCloseTo(2.25, 1)
  walk(stage, 0, 1, 1.25)
  walk(stage, 1, 0, 1.5)
  expect(stage.x).toBeGreaterThan(3.7)
  walk(stage, 0, -1, 1.4)
  expect(stage.z).toBeGreaterThan(2.18)
  walk(stage, -1, 0, 2)
  walk(stage, 0, -1, 3.8)
  walk(stage, 1, 0, 3)
  expect(stage.x).toBeGreaterThan(4.5)
  expect(stage.z).toBeLessThan(-.88)
})

it('allows walking to the front of the apartment and back to the exit', () => {
  const stage = beginChapter(1)
  takeControl(stage)
  walk(stage, 0, 1, 7)
  expect(stage.z).toBeCloseTo(HOME_WALLS.front - .3, 1)
  walk(stage, -1, 0, 4)
  expect(stage.x).toBeCloseTo(-2.2, 1)
  walk(stage, 1, 0, 8)
  expect(stage.x).toBeCloseTo(2.1, 1)
  walk(stage, -1, 0, 2.1)
  walk(stage, 0, -1, 10)
  expect(usePrompt(stage)).toBe('Leave home')
})

it.each(['jason','lucia'] as const)('%s stops at the partner, slides along their shoulder and can walk past', lead => {
  const stage = beginChapter(5)
  takeControl(stage)
  stage.lead = lead
  stage.x = homePartner.x + 2
  stage.z = homePartner.z
  const input = { steer: -1, throttle: 0, brake: 0, lights: false, indicator: false, horn: false, interact: false }
  // A long frame would carry the whole character through the partner without swept or subdivided movement.
  stepOnFoot(stage, 1.3, input)
  expect(stage.x - homePartner.x).toBeCloseTo(.77)
  stepOnFoot(stage, .2, input)
  expect(stage.walking).toBe(false)
  input.brake = 1
  for (let frame=0; frame<15; frame++) {
    stepOnFoot(stage, 1/30, input)
    expect(Math.hypot(stage.x-homePartner.x, stage.z-homePartner.z)).toBeGreaterThanOrEqual(.77-1e-7)
  }
  expect(stage.z - homePartner.z).toBeGreaterThan(.77)
  walk(stage, -1, 0, .65)
  expect(stage.x).toBeLessThan(homePartner.x)
})
