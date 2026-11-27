import { describe, expect, it } from 'vitest'
import { chapterEngine } from './chapter-road'
import { licenceRoad } from './routes'
import type { DriveInput } from './types'

const idle: DriveInput = { throttle: 0, brake: 0, steer: 0, lights: false, indicator: false, horn: false, interact: false }

function approachZebraCrossing() {
  const drive = chapterEngine(1)
  const f = drive.frame
  f.d = licenceRoad.stop - 5
  drive.step(.25, idle)
  drive.step(.25, idle)
  f.d = licenceRoad.signal - 14
  drive.step(.1, idle)
  for (let i = 0; i < 22; i++) drive.step(.25, idle)
  f.d = licenceRoad.signal - 1
  drive.step(.1, idle)
  expect(f.target.label).toBe('Zebra crossing')
  f.d = licenceRoad.crossing - 14
  drive.step(.1, idle)
  return drive
}

describe('story road hazards', () => {
  it('lets Jason stop at the stripes and continue once the pedestrian has cleared his lane', () => {
    const drive = approachZebraCrossing()
    const f = drive.frame
    f.d = licenceRoad.crossing - 2.1
    for (let i = 0; i < 26; i++) drive.step(.25, idle)
    const walker = f.actors.find(a => a.id === 'crossing-person')!
    expect(walker.x).toBeLessThan(0)
    expect(walker.x).toBeGreaterThan(f.x + 1.3)
    for (let i = 0; i < 35 && f.d < licenceRoad.crossing + 3; i++) drive.step(.1, { ...idle, throttle: .7 })
    expect(f).toMatchObject({ status: 'driving', collisions: 0, fines: 0, chaseUntil: 0, target: { label: 'Motor Works' } })
  })

  it('checks the rotated car body on a near miss and still registers a direct pedestrian hit', () => {
    const drive = approachZebraCrossing()
    const f = drive.frame
    for (let i = 0; i < 14; i++) drive.step(.25, idle)
    const walker = () => f.actors.find(a => a.id === 'crossing-person')!
    f.heading = Math.PI / 4
    f.x = walker().x + 1.6
    f.d = walker().d - 1.6
    drive.step(.2, { ...idle, throttle: 1 })
    expect(f).toMatchObject({ status: 'driving', collisions: 0, chaseUntil: 0 })
    f.heading = 0
    f.x = walker().x
    f.d = walker().d - 2.3
    drive.step(.1, { ...idle, throttle: 1 })
    expect(f).toMatchObject({ status: 'failed', collisions: 1 })
    expect(f.feedback).toContain('Pedestrian contact')
  })

  it('keeps the delivery lane clear of scripted bikes through the market and bus approach', () => {
    const drive = chapterEngine(2)
    for (const d of [20, 35, 37, 51, 79.5, 95, 112]) {
      drive.frame.d = d
      drive.step(.1, idle)
      expect(drive.frame.actors.filter(a => a.kind === 'bike' && Math.abs(a.x) < 8)).toEqual([])
    }
    expect(drive.frame.target.label).toBe('Market crossing')
  })
})
