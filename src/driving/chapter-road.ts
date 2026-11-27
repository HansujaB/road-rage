import { createDrive } from './engine'
import { onRoad } from './routes'
import type { DriveFrame, Mission, RoadPoint } from './types'

// The parcel and party trips depart southbound from the previous chapter's destination.
export function districtPoint(mission: Mission, point: RoadPoint): RoadPoint {
  if (mission === 2) return { x: -point.x, d: 147 - point.d }
  if (mission === 4) return { x: -36 - point.x, d: 152 - point.d }
  return point
}

export function chapterEngine(mission: Mission) {
  return createDrive(mission, (x, d) => {
    const p = districtPoint(mission, { x, d })
    return onRoad(p.x, p.d)
  })
}

export function districtFrame(f: DriveFrame): DriveFrame {
  if (f.mission !== 2 && f.mission !== 4) return f
  return {
    ...f, ...districtPoint(f.mission, f), heading: f.heading + Math.PI,
    target: { ...f.target, ...districtPoint(f.mission, f.target) },
    actors: f.actors.map(a => ({ ...a, ...districtPoint(f.mission, a), heading: a.heading + Math.PI }))
      .filter(a => a.d >= -12 && a.d < 249 && Math.abs(a.x) < 46),
    marks: f.marks.map(m => ({
      ...m, ...districtPoint(f.mission, m), heading: Math.PI,
      postOffset: Math.round(m.x / 36) * 36 - 8.5 - m.x
    }))
  }
}

export interface Encounter {
  index: number
  focus: RoadPoint & { height: number }
}

/** Resolve a question against its current 3D object before pausing the approach. */
export function roadsideEncounter(f: DriveFrame, seen: ReadonlySet<number>): Encounter | undefined {
  if (f.status !== 'driving' || f.chaseUntil || f.mission === 5) return
  if (f.awaitingPapers && !seen.has(3)) {
    const officer = f.actors.find(a => a.id === 'checkpoint-officer')
    if (officer) return { index: 3, focus: { ...districtPoint(4, officer), height: 1.25 } }
  }
  if (f.time < .4) return
  function sight(index: number, p: RoadPoint | undefined, range: number, height: number, post = 0): Encounter | undefined {
    if (!p || seen.has(index)) return
    const dx = p.x + post - f.x, dd = p.d - f.d
    if (Math.hypot(dx, dd) > range || Math.cos(f.heading) * dd + Math.sin(f.heading) * dx < -.7) return
    return { index, focus: { ...districtPoint(f.mission, {x: p.x + post, d: p.d}), height } }
  }
  const mark = (kind: string) => f.marks.find(m => m.kind === kind)
  const actor = (id: string) => f.actors.find(a => a.id === id)
  switch (f.mission) {
    case 1:
      return sight(0, mark('stop'), 18, 2.72, -5)
        ?? sight(1, mark('no-entry'), 21, 2.72)
        ?? sight(2, mark('limit'), 15, 2.72)
        ?? sight(3, mark('crossing'), 19, 2.63, -5)
    case 2:
      return (f.d >= 18 ? sight(0, actor('lead'), 35, 1) : undefined)
        ?? sight(1, actor('lead'), 25, 1.1)
    case 3:
      return sight(1, mark('pothole'), 14, .12)
        ?? sight(0, mark('flood'), 45, .15)
    case 4: {
      const officer = actor('checkpoint-officer')
      const proceed = actor('checkpoint-proceed')
      if (proceed && !seen.has(1) && Math.hypot(proceed.d - f.d, proceed.x - f.x) < 13) {
        return { index: 1, focus: { ...districtPoint(4, proceed), height: 1.4 } }
      }
      return sight(0, officer, 19, 1.4) ?? sight(2, actor('diversion-officer'), 19, 1.4)
    }
  }
}
