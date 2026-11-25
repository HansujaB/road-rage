import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { createOrbit } from '../camera'
import { anchors } from '../contracts'
import { idlePlayer } from '../fixtures'
import { createPhysics } from './physics'

const step = 1 / 60

describe('player collision', () => {
  it('walks up a curb and ramp, and stops at a wall', async () => {
    const physics = await createPhysics([
      { x: 2, z: 0, width: 2, depth: 4, height: 0.2 },
      { x: 5, z: 0, width: 4, depth: 4, height: 0.2, bottom: 0.34, rotation: { z: 0.12 } },
      { x: 7.5, z: 0, width: 1, depth: 4, height: 3 }
    ])
    physics.teleport({ x: 0, z: 0 })
    for (let i = 0; i < 48; i++) physics.update(3.5, 0, step)
    expect(physics.pose().x).toBeGreaterThan(2.5)
    expect(physics.pose().y).toBeCloseTo(0.2, 1)
    for (let i = 0; i < 100; i++) physics.update(3.5, 0, step)
    expect(physics.pose().x).toBeCloseTo(6.66, 1)
    expect(physics.pose().y).toBeGreaterThan(0.7)
    expect(physics.pose().grounded).toBe(true)
    physics.dispose()
  })

  it('jumps once, reaches the intended height and recovers after a fall', async () => {
    const physics = await createPhysics([])
    physics.teleport({ x: 42, z: 0 })
    expect(physics.jump()).toBe(true)
    expect(physics.jump()).toBe(false)
    let top = 0
    for (let i = 0; i < 70; i++) {
      physics.update(0, 0, step)
      top = Math.max(top, physics.pose().y)
    }
    expect(top).toBeCloseTo(1.15, 2)
    expect(physics.pose().x).toBeCloseTo(42, 4)
    expect(physics.pose()).toMatchObject({ y: 0, grounded: true })
    let didFall = false
    for (let i = 0; i < 160; i++) {
      physics.update(3.5, 0, step)
      if (physics.pose().y < -0.1) didFall = true
      if (didFall && Math.abs(physics.pose().x - 42) < 0.0001) break
    }
    expect(didFall).toBe(true)
    expect(physics.pose()).toMatchObject({ x: 42, y: 0, z: 0, grounded: true })
    physics.dispose()
  })

  it('accepts a visible equipment collider and rejects a wall between it and the player', async () => {
    const box = { ...anchors.splitBox, width: 0.8, depth: 0.5, height: 1.5 }
    const wall = { x: -5, z: 9, width: 1.3, depth: 0.2, height: 2 }
    const pose = { ...idlePlayer, x: -5, z: 10 }
    const clear = await createPhysics([box])
    const obstructed = await createPhysics([box, wall])
    expect(clear.visibleEquipment('splitBox', pose)).toBe(true)
    expect(obstructed.visibleEquipment('splitBox', pose)).toBe(false)
    clear.dispose()
    obstructed.dispose()
  })
})

describe('follow camera', () => {
  it('sweeps before a wall and eases back to the requested distance after clearing it', async () => {
    const physics = await createPhysics([{ x: -13, z: 28.5, width: 7, depth: 0.5, height: 5 }])
    const camera = new PerspectiveCamera()
    const orbit = createOrbit(camera, physics.cameraDistance)
    const pivot = new Vector3(idlePlayer.x, 1.35, idlePlayer.z)
    orbit.update(idlePlayer, step, true)
    expect(camera.position.distanceTo(pivot)).toBeLessThan(2.3)

    orbit.orbit(Math.PI / 2 / 0.0055, 0)
    orbit.update(idlePlayer, step)
    expect(camera.position.distanceTo(pivot)).toBeGreaterThan(2.1)
    expect(camera.position.distanceTo(pivot)).toBeLessThan(3)
    for (let i = 0; i < 60; i++) orbit.update(idlePlayer, step)
    expect(camera.position.distanceTo(pivot)).toBeCloseTo(5)
    physics.dispose()
  })

  it('clamps pitch and zoom and restores the prior orbit after inspection', () => {
    const camera = new PerspectiveCamera()
    const orbit = createOrbit(camera, (_origin, _direction, desired) => desired)
    const pivot = new Vector3(idlePlayer.x, 1.35, idlePlayer.z)
    orbit.orbit(320, 900)
    orbit.zoom(12)
    orbit.update(idlePlayer, step, true)
    const before = camera.position.clone()
    expect(camera.position.distanceTo(pivot)).toBeCloseTo(8)
    expect(Math.asin((camera.position.y - pivot.y) / 8)).toBeCloseTo(65 * Math.PI / 180)
    orbit.setInspection('splitBox')
    orbit.update(idlePlayer, step, true)
    expect(camera.position.distanceTo(before)).toBeGreaterThan(2)
    orbit.setInspection(null)
    for (let i = 0; i < 120; i++) orbit.update(idlePlayer, step)
    expect(camera.position.distanceTo(before)).toBeLessThan(0.001)
    orbit.orbit(0, -900)
    orbit.zoom(-12)
    orbit.update(idlePlayer, step, true)
    expect(camera.position.distanceTo(pivot)).toBeCloseTo(3)
    expect(Math.asin((camera.position.y - pivot.y) / 3)).toBeCloseTo(-15 * Math.PI / 180)
  })
})
