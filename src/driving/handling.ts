/** Parking-speed steering lock fades out as the hatchback accelerates or straightens. */
export function parkingLock(speed: number, steer: number) {
  const lowSpeed = Math.min(1, Math.max(0, (6 - speed) / 1.75))
  const fullLock = Math.min(1, Math.max(0, (Math.abs(steer) - .60) / .40))
  return lowSpeed * lowSpeed * (3 - 2 * lowSpeed) * fullLock
}
