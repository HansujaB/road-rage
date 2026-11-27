import type { DriveFrame, RoadPoint } from './types'
import { districtPoint } from './routes'

const hospitalRoute: RoadPoint[] = [
  { x: -3.5, d: 0 }, { x: -3.5, d: 60 }, { x: -39.5, d: 60 }, { x: -39.5, d: 152 }
]

export interface RoadGuidance {
  route: readonly RoadPoint[]
  warning: string
}

/** Frame and previous position both use district coordinates (the radar is north-up). */
export function roadGuidance(f: DriveFrame, previous?: RoadPoint): RoadGuidance {
  if (f.mission === 5 || f.status !== 'driving') return { route: [], warning: '' }
  const sign = f.mission === 1 || f.mission === 3 ? 1 : -1
  // Use actual movement so reversing into a bay or making a three-point turn
  // doesn't generate a wrong-way warning simply because the bonnet faces away.
  const dx = previous ? f.x - previous.x : 0
  const dd = previous ? f.d - previous.d : 0
  const moving = f.speed > 1.5 && Math.hypot(dx, dd) > .02
  const north = moving && dd > Math.abs(dx)
  const south = moving && -dd > Math.abs(dx)
  const east = moving && dx > Math.abs(dd)

  if (f.mission === 3) {
    const route = hospitalRoute
    const bay = route[3]
    const hospitalLeg = f.target.x === bay.x
    let warning = ''
    if (!hospitalLeg) {
      if (f.x > 8 || (f.x > 4 && east && Math.abs(f.d - 60) < 8)) {
        warning = 'Wrong turn. Head west to the signed diversion.'
      } else if (f.x >= -8 && f.d > 66) {
        warning = 'Missed the left turn. Slow down and return to the junction before the flood.'
      } else if (f.x >= -8 && south && f.d < 52) {
        warning = 'Wrong way. Turn back when clear and follow the route north.'
      } else if (f.x < -8 && Math.abs(f.d - 60) > 8) {
        warning = 'Off route. Rejoin the highlighted diversion at the junction.'
      } else if (f.x < -8 && east) {
        warning = 'Wrong way. Hospital Road is west along this street.'
      }
    } else if (Math.hypot(f.x - bay.x, f.d - bay.d) <= 14) {
      // Keep the final approach focused on the hospital's arrival/parking cue.
      warning = ''
    } else if (f.x > -28) {
      warning = 'Wrong turn. Return to Hospital Road on the highlighted route.'
    } else if (f.d > bay.d) {
      warning = 'Passed the hospital. Turn back when clear and pull into the emergency bay.'
    } else if (f.d < 52 || (south && f.d < bay.d - 6)) {
      warning = 'Wrong way. Turn back when clear and follow Hospital Road north.'
    }
    return { route, warning }
  }

  const roadX = f.mission === 4 ? -36 : 0
  const startD = districtPoint(f.mission, { x: 0, d: 0 }).d
  const route = [{ x: roadX - 3.5 * sign, d: startD }, f.target]
  let warning = ''
  if (Math.abs(f.x - roadX) > 8) {
    warning = 'Wrong turn. Return to the highlighted main road.'
  } else if ((f.d - f.target.d) * sign > 9) {
    warning = 'Passed the marker. Turn back when clear.'
  } else if ((f.target.d - f.d) * sign > 7 && (sign === 1 ? south : north)) {
    warning = 'Wrong way. Turn back when clear and follow the route.'
  }
  return { route, warning }
}
