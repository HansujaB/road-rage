import type { DriveInput, Mission } from './types'

export type CampaignLead = 'jason' | 'lucia'
export interface StagingFrame {
  mission: Mission
  lead: CampaignLead
  phase: 'intro' | 'lesson' | 'home' | 'street' | 'opening' | 'boarding' | 'driving'
  inside: boolean
  x: number
  z: number
  yaw: number
  walking: boolean
  time: number
  door: number
  seat: number
}

const streetSpawn = { x: 1.35, z: 3.15 }
const door = { x: 1.22, z: -.12 }
const porch = { x: 0, z: 10.5 }
const furniture = [
  [-3.6, -1.12, -2.7, -1.98], [1.3, 3.6, -2.7, -1.78],
  [1.12, 3.6, -.62, 2.64], [-3.6, -2.5, -1.25, 1.79]
]
const hasHome = (mission: Mission) => mission === 1 || mission === 3 || mission === 5
const near = (s: StagingFrame, x: number, z: number, radius: number) => Math.hypot(s.x - x, s.z - z) <= radius

export function beginChapter(mission: Mission): StagingFrame {
  const inside = hasHome(mission)
  return {
    mission, lead: mission === 2 || mission === 4 ? 'lucia' : 'jason', phase: 'intro',
    inside, x: inside ? 0 : streetSpawn.x, z: inside ? 1.4 : streetSpawn.z,
    yaw: 0, walking: false, time: 0, door: 0, seat: 0
  }
}

export function takeControl(s: StagingFrame) {
  if (s.phase === 'intro') s.phase = s.inside ? 'home' : 'street'
}

export function usePrompt(s: StagingFrame): string {
  if (s.phase === 'home' && near(s, 0, -2.55, 1.05)) return 'Leave home'
  if (s.phase === 'street') {
    if (near(s, door.x, door.z, 1.05)) return 'Open driver’s door'
    if (hasHome(s.mission) && near(s, porch.x, porch.z, 1.1)) return 'Go inside'
  }
  if (s.phase === 'opening' && s.door >= 1) return 'Get in'
  return ''
}

export function interactOnFoot(s: StagingFrame) {
  if (!usePrompt(s)) return
  s.walking = false
  if (s.phase === 'home') {
    Object.assign(s, { x: 1.35, z: 9.4, inside: false, phase: 'street', yaw: Math.PI })
  } else if (s.phase === 'street' && near(s, door.x, door.z, 1.05)) {
    s.phase = 'opening'
    s.yaw = -Math.PI / 2
  } else if (s.phase === 'street') {
    Object.assign(s, { x: 0, z: -1.7, inside: true, phase: 'home', yaw: 0 })
  } else if (s.phase === 'opening') {
    s.phase = 'boarding'
  }
}

function walkable(s: StagingFrame, x: number, z: number) {
  if (s.inside) {
    if (Math.abs(x) > 3.58 || Math.abs(z) > 2.64) return false
    return !furniture.some(([left, right, back, front]) => x >= left && x <= right && z >= back && z <= front)
  }
  if (Math.abs(x) > 5 || z < -4.5 || z > 10.65) return false
  return Math.abs(x) >= 1.04 || Math.abs(z) >= 2.25
}

export function stepOnFoot(s: StagingFrame, dt: number, input: DriveInput) {
  s.time += dt
  if (s.phase === 'opening') {
    s.door = Math.min(1, s.door + dt * 2)
    return
  }
  if (s.phase === 'boarding') {
    s.seat = Math.min(1, s.seat + dt / 1.25)
    s.door = Math.min(1, (1 - s.seat) * 3.3)
    if (s.seat >= 1) s.phase = 'driving'
    return
  }
  if (s.phase !== 'home' && s.phase !== 'street') return
  const dx = input.steer, dz = input.brake - input.throttle
  const length = Math.hypot(dx, dz)
  s.walking = false
  if (!length) return
  const step = dt * 2.85 / length
  const prevX = s.x, prevZ = s.z
  if (walkable(s, s.x + dx * step, s.z)) s.x += dx * step
  if (walkable(s, s.x, s.z + dz * step)) s.z += dz * step
  s.walking = s.x !== prevX || s.z !== prevZ
  s.yaw = Math.atan2(dx, dz)
}
