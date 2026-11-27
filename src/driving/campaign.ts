import { canWalkAtHome, HOME_DOOR } from './home-layout'
import { fastbackHalfLength, fastbackHalfWidth } from './handling'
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
// The renderer and collision solver use the same partner position in both spaces.
export const homePartner = { x: -3.38, z: -.45, scale: 1 }
export const passengerSeat = { x: -.37, z: -.19, scale: .79 }
const bodyRadius = { jason: .40, lucia: .37 }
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
  if (s.phase === 'home' && near(s, HOME_DOOR.x, HOME_DOOR.z, 1.05)) return 'Leave home'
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
    Object.assign(s, { x: HOME_DOOR.x, z: HOME_DOOR.z + .85, inside: true, phase: 'home', yaw: 0 })
  } else if (s.phase === 'opening') {
    s.phase = 'boarding'
  }
}

function walkable(s: StagingFrame, x: number, z: number) {
  if (s.inside) return canWalkAtHome(x, z)
  if (Math.abs(x) > 5 || z < -4.5 || z > 10.65) return false
  // Include shoulder clearance around the fastback's fenders and bumpers.
  return Math.abs(x) >= fastbackHalfWidth + .27 || Math.abs(z) >= fastbackHalfLength + .27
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
  const prevX = s.x, prevZ = s.z
  const partner = s.inside ? homePartner : passengerSeat
  const gap = bodyRadius[s.lead] + bodyRadius[s.lead === 'jason' ? 'lucia' : 'jason'] * partner.scale
  const travel = 2.85 * dt
  const steps = Math.max(1, Math.ceil(travel / .10))
  const step = travel / (length * steps)
  for (let i = 0; i < steps; i++) {
    let x = s.x + dx * step, z = s.z + dz * step
    const px = x - partner.x, pz = z - partner.z, separation = Math.hypot(px, pz)
    if (separation < gap) {
      if (separation === 0) break
      x = partner.x + gap * px / separation
      z = partner.z + gap * pz / separation
    }
    if (walkable(s, x, z)) { s.x = x; s.z = z }
    else {
      if (walkable(s, x, s.z) && Math.hypot(x-partner.x, s.z-partner.z) >= gap) s.x = x
      if (walkable(s, s.x, z) && Math.hypot(s.x-partner.x, z-partner.z) >= gap) s.z = z
    }
  }
  s.walking = Math.hypot(s.x - prevX, s.z - prevZ) > 1e-6
  s.yaw = Math.atan2(dx, dz)
}
