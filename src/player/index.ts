import type { PerspectiveCamera } from 'three'
import { createOrbit } from '../camera'
import { anchors, type Equipment, type InputAction, type Obstacle, type Point, type Pose } from '../contracts'
import { idlePlayer } from '../fixtures'
import { createInput } from './input'
import { createPhysics } from './physics'

const equipment = ['splitBox', 'scanner'] as const
const useRangeSquared = 2.2 ** 2

export async function createPlayer(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  obstacles: Obstacle[],
  onAction: (action: InputAction) => void
) {
  const physics = await createPhysics(obstacles)
  const orbit = createOrbit(camera, physics.cameraDistance)
  const pose: Pose = { ...idlePlayer, facing: Math.atan2(0.36, -0.93) }
  let enabled = false
  let reducedMotion = false

  function candidate(): Equipment | null {
    if (!enabled) return null
    let nearest: Equipment | null = null
    let nearestDistance = useRangeSquared
    for (const id of equipment) {
      const anchor = anchors[id]
      const distance = (pose.x - anchor.x) ** 2 + pose.y ** 2 + (pose.z - anchor.z) ** 2
      if (distance <= nearestDistance && physics.visibleEquipment(id, pose)) {
        nearest = id
        nearestDistance = distance
      }
    }
    return nearest
  }

  function jump() {
    if (enabled && physics.jump()) onAction('jump')
  }

  const input = createInput(canvas, {
    orbit: orbit.orbit,
    zoom: orbit.zoom,
    jump,
    use() { if (candidate()) onAction('use') },
    pause() { onAction('pause') }
  })
  orbit.update(pose, 0, true)

  return {
    update(dt: number): Pose {
      const elapsed = Math.min(0.1, Math.max(0, dt))
      if (enabled && elapsed > 0) {
        const motion = input.sample()
        const { x, z } = orbit.movement(motion.x, motion.y)
        const speed = motion.run ? 6 : 3.5
        const steps = Math.ceil(elapsed * 60)
        const step = elapsed / steps
        const previousX = pose.x
        const previousZ = pose.z
        for (let frame = 0; frame < steps; frame++) physics.update(x * speed, z * speed, step)
        Object.assign(pose, physics.pose())
        const dx = pose.x - previousX
        const dz = pose.z - previousZ
        const speedMeasured = Math.hypot(dx, dz) / elapsed
        pose.speed = speedMeasured < 0.035 || speedMeasured > 9 ? 0 : speedMeasured
        if (pose.speed > 0) {
          const difference = Math.atan2(dx, dz) - pose.facing
          const turn = Math.atan2(Math.sin(difference), Math.cos(difference))
          pose.facing += turn * (reducedMotion ? 1 : 1 - Math.exp(-18 * elapsed))
        }
      }
      orbit.update(pose, elapsed)
      return { ...pose }
    },
    candidate,
    setEnabled(active: boolean) {
      if (enabled === active) return
      enabled = active
      input.setEnabled(active)
      if (!active) pose.speed = 0
    },
    teleport(point: Point) {
      physics.teleport(point)
      Object.assign(pose, physics.pose(), { speed: 0 })
      orbit.update(pose, 0, true)
    },
    jump,
    setInspection(id: Equipment | null) {
      pose.interacting = id !== null
      orbit.setInspection(id)
    },
    setReducedMotion(active: boolean) {
      reducedMotion = active
      orbit.setReducedMotion(active)
    },
    dispose() {
      input.dispose()
      physics.dispose()
    }
  }
}
