import RAPIER from '@dimforge/rapier3d-compat'
import { Euler, Quaternion } from 'three'
import { anchors, type Equipment, type Obstacle, type Point, type Pose } from '../contracts'

const height = 1.75
const radius = 0.32
const skin = 0.015
const contactHeight = height / 2 + skin
const gravity = 18
const jumpSpeed = Math.sqrt(2 * gravity * 1.15)
const ground = { halfWidth: 45, halfDepth: 40 }
const recoveryDepth = -5
const equipment = ['splitBox', 'scanner'] as const
let initialization: Promise<void> | undefined

export async function createPhysics(obstacles: Obstacle[]) {
  initialization ??= RAPIER.init()
  await initialization

  const world = new RAPIER.World({ x: 0, y: -gravity, z: 0 })
  world.createCollider(RAPIER.ColliderDesc.cuboid(ground.halfWidth, 0.5, ground.halfDepth)
    .setTranslation(0, -0.5, 0))
  const equipmentColliders = new Map<Equipment, number>()
  for (const obstacle of obstacles) {
    const { x, z, width, depth, height, bottom = 0, rotation } = obstacle
    const shape = RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
      .setTranslation(x, bottom + height / 2, z)
    if (rotation) {
      const { x = 0, y = 0, z = 0 } = rotation
      shape.setRotation(new Quaternion().setFromEuler(new Euler(x, y, z)))
    }
    const collider = world.createCollider(shape)
    for (const id of equipment) {
      const anchor = anchors[id]
      if (Math.abs(anchor.x - x) < 0.1 && Math.abs(anchor.z - z) < 0.1) {
        equipmentColliders.set(id, collider.handle)
      }
    }
  }

  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(anchors.spawn.x, contactHeight, anchors.spawn.z))
  const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(height / 2 - radius, radius), body)
  const controller = world.createCharacterController(skin)
  controller.enableAutostep(0.25, 0.2, false)
  controller.enableSnapToGround(0.25)
  controller.setMaxSlopeClimbAngle(Math.PI / 4)
  controller.setMinSlopeSlideAngle(Math.PI / 3)
  world.step()

  let checkpoint: Point = anchors.spawn
  let verticalSpeed = 0
  let grounded = true
  const cameraProbe = new RAPIER.Ball(0.24)
  const rotation = { x: 0, y: 0, z: 0, w: 1 }

  function teleport(point: Point) {
    const position = { x: point.x, y: contactHeight, z: point.z }
    const support = world.castRay(new RAPIER.Ray({ x: point.x, y: 2, z: point.z }, { x: 0, y: -1, z: 0 }),
      2.1, true, undefined, undefined, capsule)
    if (support) position.y += Math.max(0, 2 - support.timeOfImpact)
    body.setTranslation(position, true)
    body.setNextKinematicTranslation(position)
    world.step()
    grounded = true
    verticalSpeed = 0
  }

  function update(xSpeed: number, zSpeed: number, dt: number) {
    const start = body.translation()
    const averageVerticalSpeed = verticalSpeed - gravity * dt / 2
    verticalSpeed -= gravity * dt
    const delta = { x: xSpeed * dt, y: (grounded ? -2 : averageVerticalSpeed) * dt, z: zSpeed * dt }
    controller.computeColliderMovement(capsule, delta)
    const motion = controller.computedMovement()
    const position = { x: start.x + motion.x, y: start.y + motion.y, z: start.z + motion.z }
    grounded = controller.computedGrounded()
    if (grounded || (verticalSpeed > 0 && motion.y < delta.y - 0.005)) verticalSpeed = 0
    if (position.y < recoveryDepth) {
      teleport(checkpoint)
      return
    }
    body.setNextKinematicTranslation(position)
    world.timestep = dt
    world.step()
  }

  return {
    update,
    jump() {
      if (!grounded) return false
      grounded = false
      verticalSpeed = jumpSpeed
      return true
    },
    teleport(point: Point) {
      checkpoint = { ...point }
      teleport(checkpoint)
    },
    pose(): Pick<Pose, 'x' | 'y' | 'z' | 'grounded'> {
      const { x, y, z } = body.translation()
      return { x, y: Math.abs(y - contactHeight) < 0.002 ? 0 : y - contactHeight, z, grounded }
    },
    visibleEquipment(id: Equipment, pose: Pose) {
      const { x, z } = anchors[id]
      const direction = { x: x - pose.x, y: -pose.y, z: z - pose.z }
      const origin = { x: pose.x, y: pose.y + 1.15, z: pose.z }
      const ownCollider = equipmentColliders.get(id)
      return !world.castRay(new RAPIER.Ray(origin, direction), 0.99, true,
        undefined, undefined, capsule, undefined, collider => collider.handle !== ownCollider)
    },
    cameraDistance(origin: RAPIER.Vector, direction: RAPIER.Vector, distance: number) {
      const hit = world.castShape(origin, rotation, direction, cameraProbe, 0.035, distance, false,
        undefined, undefined, capsule)
      return hit ? hit.time_of_impact : distance
    },
    dispose() { world.free() }
  }
}
