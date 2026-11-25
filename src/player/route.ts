import { anchors, type Phase, type Point } from '../contracts'

const directions = ['↑ Ahead', '↗ Ahead right', '→ Right', '↘ Behind right',
  '↓ Behind', '↙ Behind left', '← Left', '↖ Ahead left']

export function routeCue(phase: Phase, position: Point, forward: Point) {
  const toCurb = phase === 'booth' || phase === 'practice' || phase === 'rush'
  const target = toCurb ? anchors.splitBox : anchors.scanner
  const name = toCurb ? 'Curb switchbox' : 'Pier scanner'
  const dx = target.x - position.x, dz = target.z - position.z
  const distance = Math.hypot(dx,dz)
  const bearing = Math.atan2(-forward.z * dx + forward.x * dz, forward.x * dx + forward.z * dz)
  const direction = directions[(Math.round(bearing / (Math.PI / 4)) + 8) % 8]
  return `${name} · ${Math.round(distance)} m · ${direction}`
}
