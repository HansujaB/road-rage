import type { DriveEngine, DriveFrame, DriveInput, Mission, MissionCheckpoint, MissionStopEvent } from './types'
import { activeSpeedLimit, actor, checkpointBay, cityTraffic, eventNames, events, inCheckpointBay, licenceRoad, onRoad, routeMarks, starts, streetEventObjects, target } from './routes'
import type { Actor, StreetEvent } from './routes'
import { fastbackHalfLength, fastbackHalfWidth, maxDriveFrameSeconds, parkingLock, speedometerKmh, storyClockRate } from './handling'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const radians = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const distance = (a: { x: number; d: number }, b: { x: number; d: number }) => Math.hypot(a.x - b.x, a.d - b.d)
const vehicleHalfLengths: Record<string, number> = { bus: 3.5, truck: 3.5, bike: 1.05, estate: 2.18, taxi: 2.20, coupe: 2.04 }
const pedestrianRadius = .28
const objectives = {
  1: 'Come to a full stop before the STOP line.',
  2: 'Deliver the parcel. Leave room behind the market auto.',
  3: 'Switch on dipped headlights. Follow the hospital diversion.',
  4: 'Signal left and stop by the checkpoint officer.',
  5: 'Explore the streets. Leave room for the unexpected.',
}

// Restart in the legal lane, facing along the route, even if the player reached
// an objective while reversing or approaching from a side street.
type RestartPoint = readonly [name: string, x: number, d: number]
const firstApproach: Partial<Record<Mission, RestartPoint>> = {
  1: ['STOP sign approach', -3.5, licenceRoad.stop - 22],
  2: ['Market approach', -3.5, 10],
  3: ['Rainy waterfront', -3.5, 13],
  4: ['Police checkpoint approach', -3.5, 27],
}

// Careers saved on the original 147 m route use the same stages and rewards.
// Move their safe restart and destination together while retaining lesson history.
function migrateLicenceCheckpoint(saved: MissionCheckpoint): MissionCheckpoint {
  if (saved.frame.mission !== 1 || saved.frame.target.d > 147) return saved
  const { stop, signal, crossing, workshop } = licenceRoad
  const restart = [saved.frame.d === 0 ? 0 : stop - 22, stop - 4, signal - 22, signal + 1, crossing + 5]
  const goals = [stop, signal, signal, crossing, workshop]
  return { ...saved, frame: { ...saved.frame, d: restart[saved.stage], target: { ...saved.frame.target, d: goals[saved.stage] } } }
}

class StreetDrive implements DriveEngine {
  readonly frame: DriveFrame
  private stage = 0
  private stageTime = 0
  private feedbackUntil = 0
  private stoppedFor = 0
  private readonly observedStops: Partial<Record<'first' | 'second', 'reached' | 'stopped' | 'missed'>> = {}
  private chaseOrigin = ''
  private momentum = 0
  private reversing = false
  private previousBrake = false
  private crossingAt: number | undefined
  private overspeed = 0
  private readonly rewarded = new Set<string>()
  private readonly contacts = new Set<string>()
  private event?: StreetEvent
  private eventDeck: typeof events = []
  private travelSinceEvent = 60
  private lastImpact = -4
  private signalEpoch = 0
  private responseStart?: number
  private savedCheckpoint?: MissionCheckpoint
  private approaching?: RestartPoint

  constructor(mission: Mission, private readonly roadAllows = onRoad, private readonly onStop?: (event: MissionStopEvent) => void) {
    this.frame = {
      mission, x: -3.5, d: 0, heading: 0, speed: 0, time: 0, signal: 'red',
      lights: false, indicator: false, rain: mission === 3, alert: 0, chaseUntil: 0, awaitingPapers: false, target: starts[mission],
      actors: [], marks: routeMarks(mission), objective: objectives[mission], feedback: '',
      health: 100, damage: 0, friendHealth: 100, fines: 0, xp: 0, violations: 0, collisions: 0,
      nearMisses: 0, rules: 0, smoothness: 100, response: 100, pedSafety: 100, emergency: 100,
      status: 'driving', rank: 'S',
    }
    this.updateTraffic()
    this.approaching = firstApproach[mission]
    if (this.approaching) this.saveCheckpoint(['In the driver’s seat', this.frame.x, this.frame.d])
  }

  get checkpointLabel() { return this.savedCheckpoint?.label }
  get sectionCheckpoint() { return this.savedCheckpoint }

  private saveCheckpoint([label, x, d]: RestartPoint) {
    const { actors: _actors, marks: _marks, ...frame } = this.frame
    this.savedCheckpoint = {
      label, frame: structuredClone({ ...frame, x, d, heading: 0, speed: 0 }),
      stage: this.stage, stageTime: this.stageTime, crossingAt: this.crossingAt,
      signalEpoch: this.signalEpoch, rewarded: [...this.rewarded],
    }
  }

  retryCheckpoint() {
    const saved = this.savedCheckpoint
    if (!saved || this.frame.status !== 'failed') return false
    return this.restoreCheckpoint(saved)
  }

  restoreCheckpoint(saved: MissionCheckpoint) {
    if (saved.frame.mission !== this.frame.mission || this.frame.mission === 5) return false
    saved = migrateLicenceCheckpoint(saved)
    this.savedCheckpoint = saved
    this.approaching = saved.stage === 0 && saved.frame.d === 0 ? firstApproach[this.frame.mission] : undefined
    Object.assign(this.frame, structuredClone(saved.frame))
    this.stage = saved.stage
    this.stageTime = saved.stageTime
    this.crossingAt = saved.crossingAt
    this.signalEpoch = saved.signalEpoch
    this.rewarded.clear()
    for (const key of saved.rewarded) this.rewarded.add(key)
    this.contacts.clear()
    this.chaseOrigin = ''
    this.momentum = this.stoppedFor = this.overspeed = 0
    this.previousBrake = this.reversing = false
    this.responseStart = undefined
    this.lastImpact = -4
    this.updateTraffic()
    this.say('Back at checkpoint · ' + saved.label)
    return true
  }

  step(dt: number, input: DriveInput) {
    if (!Number.isFinite(dt) || dt <= 0 || this.frame.status !== 'driving') return
    let remaining = Math.min(dt, maxDriveFrameSeconds)
    while (remaining > 0.000001 && this.frame.status === 'driving') {
      const rate = storyClockRate(this.frame.mission, this.frame.speed)
      const slice = Math.min(remaining * rate, 1 / 30)
      this.tick(slice, input)
      remaining -= slice / rate
    }
  }

  private tick(dt: number, input: DriveInput) {
    const f = this.frame
    f.time += dt
    if (f.time >= this.feedbackUntil) f.feedback = ''
    f.indicator = input.indicator
    f.lights = input.lights
    const previousX = f.x, previousD = f.d, previousHeading = f.heading
    this.move(dt, input)
    this.updateTraffic()
    this.checkContacts(previousX, previousD, previousHeading)
    if (f.status !== 'driving') return
    if (f.chaseUntil) {
      if (f.time >= f.chaseUntil) this.finish(false, this.chaseOrigin)
      return
    }
    this.checkSpeed(dt)
    if (f.chaseUntil || f.status !== 'driving') return
    if (this.approaching && f.d >= this.approaching[2]) {
      this.saveCheckpoint(this.approaching)
      this.approaching = undefined
    }
    switch (f.mission) {
      case 1: this.licence(dt); break
      case 2: this.parcel(input); break
      case 3: this.monsoon(input, dt); break
      case 4: this.checkpoint(input, dt); break
      case 5: this.roam(input, dt); break
    }
  }

  private move(dt: number, input: DriveInput) {
    const f = this.frame
    const gas = clamp(input.throttle, 0, 1), brake = clamp(input.brake, 0, 1)
    const steer = clamp(input.steer, -1, 1)
    const lock = parkingLock(Math.abs(this.momentum), steer)
    const pressed = brake > 0.1
    if (pressed && !this.previousBrake && Math.abs(this.momentum) < 0.12) this.reversing = true
    if (!pressed || gas) this.reversing = false
    this.previousBrake = pressed
    const resistance = (0.65 + this.momentum * this.momentum * 0.009) * dt
    // At full lock a held key or touch pedal feeds power gently through a tight turn.
    if (gas) {
      const parkingAcceleration = Math.max(.45, 1.65 - .38 * Math.abs(this.momentum))
      const acceleration = 4.5 + (parkingAcceleration - 4.5) * lock
      this.momentum = Math.min(23, this.momentum + gas * acceleration * dt)
    }
    if (pressed) {
      if (this.reversing) this.momentum = Math.max(-3.1, this.momentum - brake * 2.1 * dt)
      else this.momentum = Math.max(0, this.momentum - brake * (f.rain ? 6.3 : 9.3) * dt)
    } else if (!gas) {
      this.momentum = Math.sign(this.momentum) * Math.max(0, Math.abs(this.momentum) - resistance)
    }
    if (gas && this.momentum > 0) this.momentum -= this.momentum * this.momentum * 0.008 * dt
    const curvature = f.rain ? .16 + .13 * lock : .21 + .10 * lock
    const yawLimit = f.rain ? .98 + .30 * lock : 1.3 + .10 * lock
    f.heading = radians(f.heading + steer * Math.sign(this.momentum) *
      Math.min(curvature * Math.abs(this.momentum), yawLimit) * dt)
    const dx = Math.sin(f.heading) * this.momentum * dt, dd = Math.cos(f.heading) * this.momentum * dt
    if (this.roadAllows(f.x + dx, f.d + dd)) {
      f.x += dx; f.d += dd
      this.travelSinceEvent += Math.hypot(dx, dd)
    } else {
      if (Math.abs(this.momentum) > 4 && f.time - this.lastImpact > 2) this.impact('Kerb strike. Ease into the turn.', 12, false)
      if (this.roadAllows(f.x + dx, f.d)) f.x += dx
      if (this.roadAllows(f.x, f.d + dd)) f.d += dd
      this.momentum *= 0.85
    }
    f.speed = Math.abs(this.momentum)
  }

  private say(text: string, seconds = 3) {
    this.frame.feedback = text
    this.feedbackUntil = this.frame.time + seconds
  }

  private award(key: string, points: number, text?: string) {
    if (this.rewarded.has(key)) return
    this.rewarded.add(key)
    this.frame.xp += points
    this.frame.rules++
    if (text) this.say(text)
  }

  private next(x: number, d: number, label: string, instruction: string, restart: RestartPoint) {
    this.stage++
    this.stageTime = this.frame.time
    this.stoppedFor = 0
    this.frame.target = target(x, d, label)
    this.frame.objective = instruction
    this.saveCheckpoint(restart)
  }

  private finish(success: boolean, reason: string) {
    const f = this.frame
    if (f.status !== 'driving') return
    f.status = success ? 'passed' : 'failed'
    if (success) this.award('arrived', 100)
    const points = (f.smoothness + f.response + f.pedSafety + f.emergency) / 4 - 9 * f.collisions -
      5 * f.violations - f.damage / 3 - Math.min(9, f.nearMisses * 2)
    f.rank = !success ? 'F' : points >= 95 ? 'S' : points >= 85 ? 'A' : points >= 72 ? 'B' : points >= 59 ? 'C' : 'D'
    f.objective = reason
    this.say(reason, Infinity)
  }

  private fine(message: string, amount: number) {
    const f = this.frame
    f.violations++; f.fines += amount; f.alert = Math.min(3, f.alert + 1)
    this.say(message)
  }

  private offence(key: string, message: string, amount: number, strict = false) {
    const f = this.frame
    if (this.rewarded.has('offence-' + key)) return
    this.rewarded.add('offence-' + key)
    this.fine(message, amount)
    if (strict) {
      f.chaseUntil = f.time + 2.4
      this.chaseOrigin = message
      f.objective = 'Patrol signalled you to stop.'
    }
  }

  private impact(reason: string, damage: number, vulnerable: boolean) {
    const f = this.frame
    this.lastImpact = f.time
    f.collisions++
    f.damage = Math.min(100, f.damage + damage)
    f.health = Math.max(0, f.health - (vulnerable ? 40 : Math.round(damage * 0.6)))
    if (f.rain) f.friendHealth = Math.max(0, f.friendHealth - Math.round(damage * 1.15))
    if (vulnerable) f.pedSafety = Math.max(0, f.pedSafety - 45)
    f.smoothness = Math.max(0, f.smoothness - 12)
    this.momentum = 0; f.speed = 0
    this.say(reason)
    if (f.health <= 0 || f.damage >= 100 || f.friendHealth <= 0) this.finish(false, 'Drive ended after too much damage.')
    else if (f.mission <= 2 || vulnerable) this.finish(false, reason)
  }

  private checkSpeed(dt: number) {
    const f = this.frame
    const limit = activeSpeedLimit(f.mission, f.d)
    if (limit === undefined || speedometerKmh(f.speed) <= limit) {
      this.overspeed = 0
      return
    }
    const previous = this.overspeed
    this.overspeed += dt
    if (previous <= .5 && this.overspeed > .5) {
      this.fine(`₹500 speeding fine · ${limit} km/h limit. Ease off the gas.`, 500)
      f.smoothness = Math.min(78, f.smoothness)
    }
  }

  private updateTraffic() {
    const f = this.frame, actors = cityTraffic(f.mission, f.time)
    const cycle = (f.time - this.signalEpoch) % 15
    f.signal = cycle < 5 ? 'red' : cycle < 12.5 ? 'green' : 'amber'
    if (f.mission === 1 && this.stage < 2) f.signal = 'red'
    if (f.mission === 1) this.pedestrian(actors, licenceRoad.crossing, licenceRoad.crossing - 40)
    if (f.mission === 2) {
      if (this.stage < 2) {
        const tAuto = this.stage === 0 ? 0 : f.time - this.stageTime
        const approach = this.stage === 0 ? Math.max(0, 36 - f.d) * .96 : 0
        actors.push(actor('lead', 'auto', -3.5, 69 - approach + Math.max(0, tAuto - 6) * 4.6))
      }
      actors.push(actor('bus', 'bus', -7.8, 114))
      this.pedestrian(actors, 123, 99)
    }
    if (f.mission === 3) {
      if (f.x < -24 && f.d > 99 && this.crossingAt === undefined) this.crossingAt = f.time
      if (this.crossingAt !== undefined) {
        const age = f.time - this.crossingAt
        if (age < 12) actors.push(actor('stray', 'cow', -44 + age * 1.25, 124, Math.PI / 2))
      }
    }
    if (f.mission === 4) {
      actors.push(actor(this.stage >= 2 ? 'checkpoint-proceed' : 'checkpoint-officer', 'officer', -8.5, 45))
      actors.push(actor('diversion-officer', 'officer', -7.6, 111))
      if (this.stage === 1) actors.push(actor('siren', 'ambulance', -2.1, 17 + (f.time - this.stageTime) * 7.4))
      actors.push(actor('truck', 'truck', 0.75, 122))
      this.pedestrian(actors, 116, 91)
    }
    if (f.mission === 5 && this.event) {
      const objects = streetEventObjects(this.event)
      actors.push(...objects.actors)
      f.marks = [...routeMarks(5), ...objects.marks]
    }
    if (f.alert > 0) actors.push(actor('patrol', 'police', f.x - Math.sin(f.heading) * 11 + 1.2, f.d - Math.cos(f.heading) * 11, f.heading))
    f.actors = actors
  }

  private pedestrian(actors: Actor[], d: number, trigger: number) {
    const f = this.frame
    if (this.crossingAt === undefined && f.d > trigger && Math.abs(f.x) < 8) this.crossingAt = f.time
    const age = this.crossingAt === undefined ? 0 : f.time - this.crossingAt
    const x = Math.min(9.5, -8.6 + age * 1.12)
    actors.push(actor('crossing-person', 'pedestrian', x, d, Math.PI / 2))
  }

  private checkContacts(previousX: number, previousD: number, previousHeading: number) {
    const f = this.frame
    for (const npc of f.actors) {
      if (npc.id === 'patrol' || npc.kind === 'officer') continue
      const dx = f.x - npc.x, dd = f.d - npc.d
      if (Math.abs(dx) > 9 || Math.abs(dd) > 12) { this.contacts.delete(npc.id); continue }
      const vulnerable = npc.kind === 'pedestrian' || npc.kind === 'cow'
      const length = vulnerable ? 0.42 : vehicleHalfLengths[npc.kind] ?? 1.85
      const width = vulnerable || npc.kind === 'bike' ? 0.4 : 0.92
      const delta = f.heading - npc.heading
      const side = Math.abs(dx * Math.cos(npc.heading) - dd * Math.sin(npc.heading))
      const ahead = Math.abs(dx * Math.sin(npc.heading) + dd * Math.cos(npc.heading))
      const lateralLimit = width + fastbackHalfWidth * Math.abs(Math.cos(delta)) + fastbackHalfLength * Math.abs(Math.sin(delta))
      const forwardLimit = length + fastbackHalfLength * Math.abs(Math.cos(delta)) + fastbackHalfWidth * Math.abs(Math.sin(delta))
      const parked = npc.id.startsWith('parked-')
      if (parked && (side > lateralLimit + .15 || ahead > forwardLimit + .15)) this.contacts.delete(npc.id)
      if (parked && side < lateralLimit && ahead < forwardLimit) {
        const firstContact = !this.contacts.has(npc.id)
        this.contacts.add(npc.id)
        // Keep the bumper at the contact point and let the driver back out.
        if (Math.hypot(previousX - npc.x, previousD - npc.d) >= Math.hypot(dx, dd)) {
          f.x = previousX; f.d = previousD; f.heading = previousHeading
          if (firstContact && f.speed > .8) this.impact('Hit a parked car. Check the kerb before pulling in.', Math.round(14 + f.speed * 2), false)
          this.momentum = 0; f.speed = 0
        }
        if (f.status !== 'driving') return
        continue
      }
      let touching = side < lateralLimit && ahead < forwardLimit
      if (npc.kind === 'pedestrian') {
        // Measure the walker's distance from the actual rotated car, including its corners.
        const lateral = dx * Math.cos(f.heading) - dd * Math.sin(f.heading)
        const longitudinal = dx * Math.sin(f.heading) + dd * Math.cos(f.heading)
        touching = Math.hypot(Math.max(0, Math.abs(lateral) - fastbackHalfWidth),
          Math.max(0, Math.abs(longitudinal) - fastbackHalfLength)) < pedestrianRadius
      }
      if (touching && !this.contacts.has(npc.id)) {
        // A learner who stopped clear of an approaching actor should never be hit by its scripted path.
        if (f.speed < 0.3) continue
        this.contacts.add(npc.id)
        const label = vulnerable ? (npc.kind === 'cow' ? 'Animal on the road. Slow down and wait.' : 'Pedestrian contact. Yield before the crossing.') : 'Collision. Leave more space to stop.'
        this.impact(label, Math.round(14 + f.speed * 2), vulnerable)
        if (f.status !== 'driving') return
      } else if (f.speed > 5.5 && side < lateralLimit + 0.8 && ahead < forwardLimit + 1 && !this.rewarded.has('near-' + npc.id)) {
        this.rewarded.add('near-' + npc.id); f.nearMisses++
      }
    }
  }

  private crossingClear() {
    const p = this.frame.actors.find(a => a.id === 'crossing-person')
    return this.crossingAt !== undefined && (!p || p.x > 0.8)
  }

  private parked() { return distance(this.frame, this.frame.target) < 6 && this.frame.speed < 0.55 }

  private checkStopLine(which: 'first' | 'second', line: number, dt: number) {
    const f = this.frame
    if (!this.observedStops[which] && f.d >= line - 18 && f.d <= line && Math.abs(f.x) <= 8) {
      this.observedStops[which] = 'reached'
      this.onStop?.(`${which}_reached`)
    }
    const behindLine = f.d >= line - 9 && f.d <= line - 1 && Math.abs(f.x + 3.5) < 4.1
    this.stoppedFor = behindLine && f.speed < .3 ? this.stoppedFor + dt : 0
    const decision = this.stoppedFor > .3 ? 'stopped' : f.d > line - .7 ? 'missed' : undefined
    if (decision && this.observedStops[which] === 'reached') {
      this.observedStops[which] = decision
      this.onStop?.(`${which}_${decision}`)
    }
    return decision
  }

  private licence(dt: number) {
    const f = this.frame
    if (Math.abs(f.d - licenceRoad.noEntry) < 7 && f.x > 9) { this.offence('noentry', 'No entry from this end. Patrol recorded the turn.', 500, true); return }
    switch (this.stage) {
      case 0: {
        const decision = this.checkStopLine('first', licenceRoad.stop, dt)
        if (decision === 'stopped') {
          this.award('stop', 50)
          this.next(-3.5, licenceRoad.signal, 'Traffic signal', 'Stop behind the signal line. Go when green and clear.', ['STOP sign cleared', -3.5, licenceRoad.stop - 4])
        } else if (decision === 'missed') this.offence('stop', 'Missed STOP. Stop with the bonnet behind the line.', 500, true)
        break
      }
      case 1:
        if (f.d > licenceRoad.signal - 1.55) { this.offence('red', 'Red light. Stop before the white line.', 500, true); break }
        if (f.d > licenceRoad.signal - 22) {
          this.signalEpoch = f.time
          this.next(-3.5, licenceRoad.signal, 'Traffic signal', 'Wait for green. Check the junction before proceeding.', ['Traffic signal approach', -3.5, licenceRoad.signal - 22])
        }
        break
      case 2:
        if (f.d > licenceRoad.signal - 1.55) {
          if (f.signal === 'red' || Math.abs(f.x) >= 8) this.offence('red', 'Red light. Stop before the white line.', 500, true)
          else {
            this.award('signal', 75)
            this.next(-3.5, licenceRoad.crossing, 'Zebra crossing', 'Continue straight. Give way at the zebra crossing.', ['Junction cleared', -3.5, licenceRoad.signal + 1])
          }
        }
        break
      case 3: {
        // This sign measures an independent stop and has no gameplay prompt or penalty.
        this.checkStopLine('second', licenceRoad.recallStop, dt)
        const savedD = this.savedCheckpoint?.frame.d ?? 0
        if (f.d >= licenceRoad.limit + 4 && savedD < licenceRoad.limit + 4)
          this.saveCheckpoint(['Speed limit sign cleared', -3.5, licenceRoad.limit + 4])
        else if (f.d >= licenceRoad.noEntry + 4 && savedD < licenceRoad.noEntry + 4)
          this.saveCheckpoint(['Side street cleared', -3.5, licenceRoad.noEntry + 4])
        const walker = f.actors.find(a => a.id === 'crossing-person')!
        const laneClear = walker.x > f.x + fastbackHalfWidth + pedestrianRadius
        if (f.d > licenceRoad.crossing - 3 && f.d <= licenceRoad.crossing + 2.5) {
          f.objective = laneClear ? 'Your lane is clear. Continue to Motor Works.' : 'Give the pedestrian room to cross.'
        }
        if (f.d > licenceRoad.crossing + 2.5) {
          if (laneClear) this.award('cross', 100)
          this.next(-5, licenceRoad.workshop, 'Motor Works', 'Park by the mechanic’s shop.', ['Zebra crossing cleared', -3.5, licenceRoad.crossing + 5])
        }
        break
      }
      default: if (this.parked()) this.finish(true, 'Keys checked. Learner’s permit earned.')
    }
  }

  private parcel(input: DriveInput) {
    const f = this.frame
    if (f.x > 0.5 && f.speed > 4 && f.d > 12 && f.d < 155) {
      this.offence('reckless', 'Unsafe overtake in opposing traffic.', 500, true)
      return
    }
    if (this.stage === 0 && f.d > 36) {
      this.award('market', 100)
      this.next(-3.5, 68, 'Auto stand', 'Auto stopping ahead. Keep a three-second gap.', ['Market approach cleared', -3.5, 36])
    } else if (this.stage === 1) {
      const lead = f.actors.find(a => a.id === 'lead')
      if (lead) {
        const clearance = lead.d - f.d - 3.5
        if (clearance > 0 && f.speed > 2 && clearance / f.speed < 2.9) {
          if (this.responseStart === undefined) this.responseStart = f.time
          if (input.brake < 0.05 && f.time - this.responseStart > 1.3) this.say('Too close. Let the auto pull away.', 1)
          if (f.time - this.responseStart > 3 && clearance / f.speed < 1) f.response = Math.min(f.response, 70)
        } else this.responseStart = undefined
        if (input.brake > 0.05 && clearance > 5 && f.speed > 1 && f.speed < 7) this.award('smooth', 50, 'Smooth braking +50 XP')
      }
      if (f.d > 79) {
        if (f.response >= 90) this.award('gap', 100, 'Space held +100 XP')
        this.next(-3.5, 123, 'Market crossing', 'The bus hides the crossing. Approach slowly.', ['Auto stand cleared', -3.5, 79])
      }
    } else if (this.stage === 2) {
      if (f.d > 120.5 && !this.crossingClear()) this.offence('crossing', 'Pedestrian still crossing. Delivery interrupted.', 500, true)
      else if (f.d > 126) {
        this.award('predict', 100, 'Crossing clear +100 XP')
        this.next(-5, 143, 'Parcel desk', 'Pull up at the parcel desk and stop.', ['Market crossing cleared', -3.5, 128])
      }
    } else if (this.stage === 3 && this.parked()) this.finish(true, 'Parcel delivered in one piece.')
  }

  private monsoon(input: DriveInput, dt: number) {
    const f = this.frame
    if (!f.lights && f.d > 10 && !this.rewarded.has('rain-reminder')) {
      this.rewarded.add('rain-reminder')
      this.say('Low visibility. Switch on dipped headlights.', 4)
    }
    if (Math.abs(input.steer) > 0.85 && f.speed > 7) {
      f.smoothness = Math.max(0, f.smoothness - dt * 4)
      f.friendHealth = Math.max(0, f.friendHealth - dt * 2)
    }
    for (const hole of f.marks.filter(m => m.kind === 'pothole')) {
      const id = 'pothole-' + hole.d
      if (distance(f, hole) < 2.3 && f.speed > 4.7 && !this.rewarded.has(id)) {
        this.rewarded.add(id)
        f.damage = Math.min(100, f.damage + 18); f.friendHealth = Math.max(0, f.friendHealth - 14)
        this.say('Hard impact. Suspension damaged.')
      }
    }
    if (f.d > 76 && f.d < 105 && Math.abs(f.x) <= 8) {
      f.damage = Math.min(100, f.damage + 40); this.finish(false, 'Floodwater stalled the engine. Take the signed diversion.'); return
    }
    if (f.friendHealth <= 0 || f.damage >= 100) { this.finish(false, 'Hospital run interrupted by damage.'); return }
    if (this.stage === 0 && f.d >= 30 && f.d < 54) f.objective = 'Left turn ahead. Slow down for the hospital diversion.'
    if (this.stage === 0 && f.d >= 54) this.next(-36, 60, 'Turn left', 'Flood ahead. Take the left turn at the junction.', ['Flood diversion', -3.5, 54])
    if (this.stage === 1 && f.x <= -31 && Math.abs(f.d - 60) <= 8) {
      this.award('divert', 100)
      this.next(-39.5, 108, 'Hospital Road', 'Turn right onto Hospital Road. Keep left.', ['Hospital Road junction', -39.5, 60])
    }
    if (this.stage === 2 && f.x < -27 && f.d > 109) this.next(-39.5, 152, 'Emergency entrance', 'Watch for the stray animal. Stop by the hospital.', ['Hospital approach', -39.5, 109])
    // Recognize the actual entrance even if the driver found another way around the flood.
    const hospital = f.marks.find(mark => mark.kind === 'hospital')!
    const remaining = distance(f, hospital)
    if (remaining < 14 && this.stage !== 3) {
      f.target = target(hospital.x, hospital.d, 'Emergency entrance')
      this.stage = 3
      f.objective = 'Hospital ahead. Pull into the marked emergency bay.'
      this.saveCheckpoint(['Emergency entrance', -39.5, 141])
    }
    if (this.stage === 3) {
      f.objective = remaining < 6 ? 'Hospital reached. Stop here to drop off Niko.'
        : remaining < 14 ? 'Hospital ahead. Pull into the marked emergency bay.'
        : 'Stop in the emergency bay at the hospital.'
      if (this.parked()) this.finish(true, 'Arrived at Waterfront Hospital. Niko is with the emergency team.')
    }
  }

  presentCheckpointPapers() {
    const f = this.frame
    if (!f.awaitingPapers || f.status !== 'driving' || f.chaseUntil) return
    f.awaitingPapers = false
    this.award('papers', 100, 'Papers accepted.')
    this.next(checkpointBay.x, checkpointBay.d, 'Hold at kerb', 'Stay pulled over. Let the ambulance pass.', ['Papers accepted', checkpointBay.x, checkpointBay.d])
  }

  private checkpoint(input: DriveInput, dt: number) {
    const f = this.frame
    if (this.stage === 0) {
      if (inCheckpointBay(f)) {
        f.objective = 'Stop in the marked bay for the officer.'
        if (f.speed < .45) f.awaitingPapers = true
      } else {
        f.objective = Math.abs(f.d - checkpointBay.d) <= 9
          ? 'Pull into the gold bay beside the officer and stop.'
          : objectives[4]
      }
      if (f.awaitingPapers) {
        f.objective = 'Checkpoint reached. Show the officer your papers.'
        if (input.interact) this.presentCheckpointPapers()
      } else if (f.d > checkpointBay.d + 7) {
        this.offence('checkpoint', 'Checkpoint missed. Follow the officer’s stop signal.', 750, true)
      }
    } else if (this.stage === 1) {
      const atKerb = inCheckpointBay(f)
      f.objective = atKerb ? 'Stay pulled over. Let the ambulance pass.' : 'Return to the gold bay and wait for the ambulance.'
      if (f.d > 53 || (f.x > -4.2 && f.speed > 0.5)) {
        f.emergency = Math.max(0, f.emergency - 60 * dt)
        this.offence('siren', 'Ambulance blocked. Pull back to the kerb.', 750)
        if (f.emergency < 10 || f.d > 65) this.finish(false, 'The ambulance could not get through.')
      }
      if (f.status === 'driving' && f.time - this.stageTime > 5.5 && atKerb) {
        this.award('yield', 100, 'Ambulance clear. Officer says proceed.')
        this.next(-3.5, 116, 'Officer’s diversion', 'Keep left of the truck. Yield at the crossing.', ['Ambulance cleared', checkpointBay.x, checkpointBay.d])
      }
    } else if (this.stage === 2) {
      if (f.d > 113.8 && !this.crossingClear()) this.offence('crossing', 'Crossing occupied. Follow the officer’s directions.', 500, true)
      else if (f.d > 125) {
        this.award('pedestrians', 100)
        this.next(-5, 153, 'Party parking', 'Park safely at the venue.', ['Officer’s diversion cleared', -3.5, 128])
      }
    } else if (this.parked()) this.finish(true, 'Checkpoint cleared. City driving licence earned.')
  }

  private roam(input: DriveInput, dt: number) {
    const f = this.frame
    if (!this.event && this.travelSinceEvent >= 45 && f.speed > 1) {
      const heading = Math.round(f.heading / (Math.PI / 2)) * (Math.PI / 2)
      const x = f.x + Math.sin(heading) * 33, d = f.d + Math.cos(heading) * 33
      if (!onRoad(x, d)) return
      if (!this.eventDeck.length) {
        this.eventDeck = [...events]
        for (let i = this.eventDeck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[this.eventDeck[i], this.eventDeck[j]] = [this.eventDeck[j], this.eventDeck[i]]
        }
      }
      const kind = this.eventDeck.pop()!
      this.event = { kind, x, d, heading, age: 0 }
      f.target = target(x, d, eventNames[kind])
      if (kind === 'phone' || kind === 'ambulance') this.say(eventNames[kind], 4)
      return
    }
    const e = this.event
    if (!e) return
    e.age += dt
    const away = distance(f, e)
    if (away < 5 && f.speed > 4.5 && (e.kind === 'puddle' || e.kind === 'breaker') && !this.contacts.has('event-road')) {
      this.contacts.add('event-road'); this.impact('Rough surface. Slow down before the patch.', 16, false)
    }
    if (away < 4 && e.kind === 'railway' && e.age < 9) this.offence('rail-' + e.d, 'Railway gate closed. Stop clear.', 500)
    if (away < 7 && e.kind === 'school' && f.speed > 5.5) this.offence('school-' + e.d, 'Too fast near the school crossing.', 500)
    if (e.kind === 'phone' && input.interact && f.speed > 1) this.offence('phone-' + e.d, 'Phone distraction. Keep your eyes up.', 300)
    if (e.age > 25 || (e.age > 3 && away > 46)) {
      this.event = undefined; this.travelSinceEvent = 0; this.contacts.delete('event-road')
      f.marks = routeMarks(5); f.target = target(-6, licenceRoad.workshop, 'Motor Works')
    }
  }
}

export function createDrive(mission: Mission, roadAllows = onRoad, onStop?: (event: MissionStopEvent) => void): DriveEngine {
  return new StreetDrive(mission, roadAllows, onStop)
}
