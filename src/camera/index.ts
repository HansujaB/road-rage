import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import type { Equipment, Pose } from '../contracts'

const minPitch = MathUtils.degToRad(-15)
const maxPitch = MathUtils.degToRad(65)
const spawnYaw = -Math.atan2(0.36, 0.93)
const inspection = {
  splitBox: { position: new Vector3(-4, 6.4, 19.5), target: new Vector3(-3.5, 1.6, -1) },
  scanner: { position: new Vector3(32.5, 3.75, -17.4), target: new Vector3(36, 1.4, -24) }
} satisfies Record<Equipment, { position: Vector3; target: Vector3 }>

type CameraSweep = (origin: Vector3, direction: Vector3, distance: number) => number

export function createOrbit(camera: PerspectiveCamera, sweep: CameraSweep) {
  let yaw = spawnYaw
  // Positive pitch puts the camera above its target, looking down.
  let pitch = MathUtils.degToRad(13)
  let followDistance = 5
  let arm = followDistance
  let equipment: Equipment | null = null
  let inspectionBlend = 0
  let reducedMotion = false
  const pivot = new Vector3()
  const direction = new Vector3()
  const desired = new Vector3()
  const aim = new Vector3()
  let inspectionShot = inspection.splitBox

  camera.fov = 58
  camera.updateProjectionMatrix()

  return {
    orbit(dx: number, dy: number) {
      yaw = MathUtils.euclideanModulo(yaw - dx * 0.0055 + Math.PI, 2 * Math.PI) - Math.PI
      pitch = MathUtils.clamp(pitch + dy * 0.0055, minPitch, maxPitch)
    },
    zoom(delta: number) { followDistance = MathUtils.clamp(followDistance + delta, 3, 8) },
    movement(right: number, forward: number) {
      const sine = Math.sin(yaw)
      const cosine = Math.cos(yaw)
      return { x: right * cosine - forward * sine, z: -right * sine - forward * cosine }
    },
    setInspection(id: Equipment | null) {
      equipment = id
      if (id) inspectionShot = inspection[id]
    },
    setReducedMotion(enabled: boolean) { reducedMotion = enabled },
    update(pose: Pose, dt: number, snap = false) {
      const blendTarget = equipment && !reducedMotion ? 1 : 0
      inspectionBlend = snap || reducedMotion ? blendTarget : MathUtils.damp(inspectionBlend, blendTarget, 7, dt)
      if (Math.abs(inspectionBlend - blendTarget) < 0.001) inspectionBlend = blendTarget
      pivot.set(pose.x, pose.y + 1.35, pose.z)
      const horizontal = Math.cos(pitch)
      direction.set(Math.sin(yaw) * horizontal, Math.sin(pitch), Math.cos(yaw) * horizontal)
      desired.copy(pivot).addScaledVector(direction, followDistance).lerp(inspectionShot.position, inspectionBlend)
      aim.copy(pivot)
      if (camera.aspect < 0.8) aim.y -= 0.12
      aim.lerp(inspectionShot.target, inspectionBlend)
      direction.subVectors(desired, pivot)
      const distance = direction.length()
      direction.divideScalar(Math.max(distance, 0.0001))
      const clearDistance = sweep(pivot, direction, distance)
      arm = snap || clearDistance < arm || reducedMotion ? clearDistance : MathUtils.damp(arm, clearDistance, 11, dt)
      camera.position.copy(pivot).addScaledVector(direction, Math.max(0.04, arm))
      camera.lookAt(aim)
      camera.updateMatrixWorld()
    }
  }
}
