import { describe, expect, it } from 'vitest'
import { chapterEngine, districtFrame } from './chapter-road'
import { roadGuidance } from './navigation'
import { lastDistrictJunction, licenceRoad, onRoad } from './routes'
import type { DriveFrame, Mission } from './types'

const start = (m: Mission) => districtFrame(chapterEngine(m).frame)
function diversion() {
  const f = start(3)
  f.target = { x: -36, d: 60, label: 'Turn left' }
  return f
}
function hospital() {
  const f = start(3)
  f.target = { x: -39.5, d: 152, label: 'Emergency entrance' }
  return f
}

describe('road guidance', () => {
  it('connects the full learner route to the delivery departure at Motor Works', () => {
    const destination = start(1).marks.find(m => m.kind === 'workshop')!
    const departure = start(2)
    expect(departure.marks.find(m => m.kind === 'workshop')).toMatchObject({ x: destination.x, d: destination.d })
    expect(departure.d).toBe(licenceRoad.workshop)
    expect(roadGuidance(departure).route[0].d).toBe(destination.d)
    expect(departure.actors.find(a => a.id === 'lead')).toBeDefined()
    for (let d = 0; d <= destination.d; d++) expect(onRoad(-3.5, d)).toBe(true)
    expect(onRoad(-3.5, lastDistrictJunction + 10)).toBe(false)
  })

  it('draws the hospital road through the signed diversion and around floodwater', () => {
    const { route, warning } = roadGuidance(start(3))
    expect(warning).toBe('')
    expect(route.at(-1)).toEqual({ x: -39.5, d: 152 })
    for (let i = 1; i < route.length; i++) {
      const start = route[i - 1], end = route[i]
      for (let j = 0; j <= 50; j++) {
        const t = j / 50
        const x = start.x + t * (end.x - start.x), d = start.d + t * (end.d - start.d)
        expect(onRoad(x, d)).toBe(true)
        expect(Math.abs(x) <= 8 && d > 76 && d < 105).toBe(false)
      }
    }
  })

  it('warns before a missed left reaches the flood, and clears when back at the junction', () => {
    const f = diversion()
    Object.assign(f, { d: 67, speed: 3 })
    expect(roadGuidance(f).warning).toContain('Missed the left turn')
    f.d = 62
    expect(roadGuidance(f).warning).toBe('')
    Object.assign(f, { x: 12, d: 60 })
    expect(roadGuidance(f).warning).toContain('Wrong turn')
    f.x = -17
    expect(roadGuidance(f, { x: -16, d: 60 }).warning).toBe('')
  })

  it('guides a southbound driver back north, and gives the emergency bay priority', () => {
    const f = hospital()
    Object.assign(f, { x: -39, d: 119, speed: 3 })
    expect(roadGuidance(f, { x: -39, d: 120 }).warning).toContain('Hospital Road north')
    expect(roadGuidance(f, { x: -39, d: 118 }).warning).toBe('')
    f.d = 169
    expect(roadGuidance(f).warning).toContain('Passed the hospital')
    f.d = 154
    expect(roadGuidance(f).warning).toBe('')
  })

  it.each([1, 2, 4] as Mission[])('uses the true driving direction for chapter %i', m => {
    const f: DriveFrame = start(m)
    const sign = m === 1 ? 1 : -1
    f.speed = 3
    expect(roadGuidance(f, { x: f.x, d: f.d - sign }).warning).toBe('')
    expect(roadGuidance(f, { x: f.x, d: f.d + sign }).warning).toContain('Wrong way')
    f.x += 18
    expect(roadGuidance(f).warning).toContain('Wrong turn')
  })

  it('keeps free roam and completed missions free of routing warnings', () => {
    expect(roadGuidance(start(5))).toEqual({ route: [], warning: '' })
    const f = hospital()
    Object.assign(f, { status: 'passed', x: 30, d: 200 })
    expect(roadGuidance(f)).toEqual({ route: [], warning: '' })
  })
})
