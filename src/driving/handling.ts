import type { Mission } from './types'

/** Parking-speed steering lock fades out as the hatchback accelerates or straightens. */
export function parkingLock(speed: number, steer: number) {
  const lowSpeed = Math.min(1, Math.max(0, (6 - speed) / 1.75))
  const fullLock = Math.min(1, Math.max(0, (Math.abs(steer) - .60) / .40))
  return lowSpeed * lowSpeed * (3 - 2 * lowSpeed) * fullLock
}
// Measured in metres from the playable fastback's centered origin.
export const fastbackHalfWidth = .98
export const fastbackHalfLength = 2.35

export const speedometerKmh = (metresPerSecond: number) => Math.round(Math.abs(metresPerSecond) * 3.6)

// Accelerate the story missions' clock at cruising speed. Parking stays at real time.
export function storyClockRate(mission: Mission, speed: number) {
  if (mission === 5) return 1
  const mix = Math.min(1, Math.max(0, (speed - 4.5) / (39 / 3.6 - 4.5)))
  return 1 + .6 * mix * mix * (3 - 2 * mix)
}

// A slow visible frame still covers the distance shown on the speedometer.
// Bound recovery from a stalled tab; the engine subdivides this into physics ticks.
export const maxDriveFrameSeconds = .5
