import type { DriveFrame, Mission, RoadPoint } from './types'

export type Actor = DriveFrame['actors'][number]
export type Mark = DriveFrame['marks'][number]
export type Target = DriveFrame['target']

export const target = (x: number, d: number, label: string): Target => ({ x, d, label })
const mark = (kind: Mark['kind'], x: number, d: number, label?: string): Mark => ({ kind, x, d, label })
export const actor = (id: string, kind: Actor['kind'], x: number, d: number, heading = 0): Actor => ({ id, kind, x, d, heading })

export const parkingBay = { halfWidth: 1.35, halfLength: 2.56 }
// The last cross street is one block beyond the northern workshop.
export const lastDistrictJunction = 960
export const checkpointBay = target(-6.5, 46, 'Police checkpoint')
export const cityLimitKmh = 40
export const licenceRoad = { stop: 174, signal: 353, noEntry: 480, recallStop: 534, limit: 615, crossing: 755, workshop: 867 } as const
const limitStart = { 1: licenceRoad.limit, 2: 9 } as const

export function activeSpeedLimit(mission: Mission, localD: number) {
  if ((mission === 1 || mission === 2) && localD < limitStart[mission]) return undefined
  return cityLimitKmh
}

// Allow a bumper or a wheel across the paint while keeping the through lane clear.
export function inCheckpointBay(car: { x: number; d: number }) {
  return Math.abs(car.x - checkpointBay.x) <= parkingBay.halfWidth + .70 &&
    Math.abs(car.d - checkpointBay.d) <= parkingBay.halfLength + 1.65
}

export const starts = {
  1: target(-3.5, licenceRoad.stop, 'Stop line'),
  2: target(-3.5, 35, 'Market traffic'),
  3: target(-3.5, 54, 'Monsoon diversion'),
  4: checkpointBay,
  5: target(-3.5, 50, 'Waterfront'),
}

export function routeMarks(mission: Mission): Mark[] {
  switch (mission) {
    case 1:
      return [
        mark('limit', -7.7, licenceRoad.limit, String(cityLimitKmh)), mark('stop', -3.5, licenceRoad.stop, 'STOP'),
        mark('signal', -3.5, licenceRoad.signal), mark('no-entry', 10, licenceRoad.noEntry),
        mark('stop', -3.5, licenceRoad.recallStop, 'STOP'),
        mark('crossing', -3.5, licenceRoad.crossing), mark('workshop', -6, licenceRoad.workshop, 'MOTOR WORKS'),
      ]
    case 2:
      return [mark('limit', -7.7, limitStart[2], String(cityLimitKmh)), mark('pole', -7.8, 55), mark('crossing', -3.5, 123), mark('delivery', -6, 143, 'PARCEL DESK'), mark('workshop', 6, 0, 'MOTOR WORKS')]
    case 3:
      return [
        mark('pothole', -3.5, 26), mark('diversion', -6.5, 51),
        mark('barricade', -1, 75), mark('flood', 0, 91),
        mark('pothole', -39.5, 96), mark('hospital', -39.5, 152, 'EMERGENCY'),
      ]
    case 4:
      return [
        mark('hospital', 3.5, 0, 'EMERGENCY'), mark('checkpoint', checkpointBay.x, checkpointBay.d), mark('crossing', -3.5, 116),
        mark('parking', -6, 153, 'PARKING'),
      ]
    case 5:
      return [mark('workshop', -6, licenceRoad.workshop, 'MOTOR WORKS'), mark('hospital', -39.5, 152, 'EMERGENCY')]
  }
}

export function onRoad(x: number, d: number): boolean {
  if (x < -44 || x > 44 || d < -10 || d > lastDistrictJunction + 5) return false
  return Math.abs(x - Math.round(x / 36) * 36) <= 8 || Math.abs(d - Math.round(d / 60) * 60) <= 7
}

// The same transform converts chapter-local positions to the district and back.
export function districtPoint(mission: Mission, point: RoadPoint): RoadPoint {
  if (mission === 2) return { x: -point.x, d: licenceRoad.workshop - point.d }
  if (mission === 4) return { x: -36 - point.x, d: 152 - point.d }
  return point
}

// Park on the outside edge of the carriageway, away from junctions, crossings and mission bays.
const kerbside = [
  actor('parked-pier-coupe', 'coupe', 7.45, 19, Math.PI),
  actor('parked-market-estate', 'estate', 7.45, 83, Math.PI),
  actor('parked-north-car', 'car', -7.45, 206),
  actor('parked-quay-estate', 'estate', -43.45, 77),
  actor('parked-marina-coupe', 'coupe', -28.55, 171, Math.PI),
  actor('parked-east-cab', 'taxi', 28.55, 35),
  actor('parked-east-estate', 'estate', 43.45, 100, Math.PI),
  actor('parked-coral-coupe', 'coupe', -7.45, 323),
  actor('parked-palm-taxi', 'taxi', 7.45, 451, Math.PI),
  actor('parked-boardwalk-estate', 'estate', -7.45, 578),
  actor('parked-north-quay', 'car', 7.45, 697, Math.PI),
  actor('parked-arcade-coupe', 'coupe', -7.45, 815),
]

const avenueTraffic = [['coupe', 28], ['auto', 95], ['estate', 170], ['car', 237]] as const

export function cityTraffic(mission: Mission, time: number): Actor[] {
  // Vehicles on a given lane share a pace and respawn beyond the far end of the district.
  const trafficLoop = lastDistrictJunction + 50
  const north = (pace: number, offset: number) => -24 + (time * pace + offset) % trafficLoop
  const south = (pace: number, offset: number) => lastDistrictJunction + 26 - (time * pace + offset) % trafficLoop
  const southboundChapter = mission === 2 || mission === 4
  const road = mission === 4 ? -36 : 0
  const cars = [
    ...kerbside,
    actor('east-cab', 'taxi', 32.5, north(5.7, 44)),
    actor('east-estate', 'estate', 32.5, north(5.7, 153)),
    actor('east-scooter', 'bike', 39.5, south(6, lastDistrictJunction - 240 + 118), Math.PI),
    actor('east-coupe', 'coupe', 39.5, south(6, lastDistrictJunction - 240 + 222), Math.PI),
  ]
  for (const [index, [kind, offset]] of avenueTraffic.entries()) {
    // During the flood, the last two cars south of the closure clear the road.
    // Through traffic continues on the east avenue throughout the diversion.
    const sections = mission === 3 ? 1 : 4
    for (let section = 0; section < sections; section++) {
      const blockOffset = section * 240
      const d = mission === 3 ? 43 - 32 * index - time * 5.5
        : southboundChapter ? north(6, offset + blockOffset)
        : south(6, lastDistrictJunction - 240 + offset - blockOffset)
      if (d < -20 || d > lastDistrictJunction + 22) continue
      const id = 'avenue-' + kind + (section ? '-' + section : '')
      cars.push(actor(id, kind, road + (southboundChapter ? -3.5 : 3.5), d, southboundChapter ? 0 : Math.PI))
    }
  }
  if (!southboundChapter) return cars
  return cars.map(car => ({ ...car, ...districtPoint(mission, car), heading: car.heading - Math.PI }))
}

type EventKind = 'animal' | 'wedding' | 'wrong-way' | 'puddle' | 'school' | 'railway' | 'truck' | 'vendor'
  | 'breaker' | 'glare' | 'diversion' | 'ambulance' | 'phone' | 'braking' | 'motorbike'

export const events: EventKind[] = ['animal', 'wedding', 'wrong-way', 'puddle', 'school', 'railway', 'truck',
  'vendor', 'breaker', 'glare', 'diversion', 'ambulance', 'phone', 'braking', 'motorbike']

export interface StreetEvent { kind: EventKind; x: number; d: number; heading: number; age: number }

/** Local coordinates allow the same encounter on each street, in either direction. */
export function streetEventObjects(event: StreetEvent): { actors: Actor[]; marks: Mark[] } {
  const { kind, x, d, heading, age } = event
  const objects: Actor[] = []
  const marks: Mark[] = []
  function place(side: number, forward: number) {
    return { x: x + Math.cos(heading) * side + Math.sin(heading) * forward,
      d: d - Math.sin(heading) * side + Math.cos(heading) * forward }
  }
  function personOrVehicle(id: string, model: Actor['kind'], side: number, forward: number, yaw = 0) {
    const p = place(side, forward)
    objects.push(actor('event-' + id, model, p.x, p.d, heading + yaw))
  }
  function ground(model: Mark['kind'], text?: string) { marks.push(mark(model, x, d, text)) }
  const across = Math.min(9, -6 + age * 0.85)
  switch (kind) {
    case 'animal': personOrVehicle('cow', 'cow', across, 0, Math.PI / 2); break
    case 'wedding':
      for (let i = 0; i < 5; i++) personOrVehicle('guest' + i, 'pedestrian', across - i * 0.85, i % 2, Math.PI / 2)
      break
    case 'wrong-way': personOrVehicle('wrong', 'bike', 1.2, -age * 1.4, Math.PI); break
    case 'puddle': ground('pothole'); break
    case 'school': ground('school', 'SCHOOL'); personOrVehicle('walker', 'pedestrian', across, 1, Math.PI / 2); break
    case 'railway': ground('rail', age < 9 ? 'WAIT' : 'CLEAR'); break
    case 'truck': personOrVehicle('lorry', 'truck', -1.2, 0); break
    case 'vendor': personOrVehicle('cart', 'vendor', -1.5, 0); break
    case 'breaker': ground('speedbreaker'); break
    case 'glare': personOrVehicle('night', 'car', 4, -age, Math.PI); break
    case 'diversion': ground('diversion'); personOrVehicle('officer', 'officer', -2.2, 1); break
    case 'ambulance': personOrVehicle('siren', 'ambulance', 1, -55 + age * 7); break
    case 'phone': break
    case 'braking': personOrVehicle('lead', 'car', 0, Math.min(5, age * 1.5)); break
    case 'motorbike': personOrVehicle('family', 'bike', Math.sin(age / 3), age * 1.2); break
  }
  return { actors: objects, marks }
}

export const eventNames: Record<EventKind, string> = {
  animal: 'Cattle crossing', wedding: 'Wedding procession', 'wrong-way': 'Oncoming scooter',
  puddle: 'Broken road', school: 'School zone', railway: 'Railway crossing', truck: 'Blind bend',
  vendor: 'Roadside market', breaker: 'Speed breaker', glare: 'Oncoming headlights',
  diversion: 'Police diversion', ambulance: 'Siren behind', phone: 'Incoming call · keep your eyes up',
  braking: 'Braking traffic', motorbike: 'Motorcycle ahead',
}
