import type { DriveFrame, DriveInput } from './types'

/** Low-volume engine, horn and emergency cues, generated locally after the first drive starts. */
export function roadSound() {
  let ctx: AudioContext | undefined
  let master: GainNode
  let engine: OscillatorNode
  let horn: GainNode
  let siren: OscillatorNode
  let sirenLevel: GainNode
  let lastAlert = -Infinity
  let previousDamage = 0
  let muted = false

  function tone(frequency: number, shape: OscillatorType, volume: number) {
    const oscillator = ctx!.createOscillator()
    const level = ctx!.createGain()
    oscillator.frequency.value = frequency
    oscillator.type = shape
    level.gain.value = volume
    oscillator.connect(level).connect(master)
    oscillator.start()
    return { oscillator, level }
  }

  function start() {
    if (!ctx && typeof AudioContext !== 'undefined') {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      engine = tone(38, 'triangle', .12).oscillator
      horn = tone(355, 'sawtooth', 0).level
      const emergency = tone(540, 'sine', 0)
      siren = emergency.oscillator
      sirenLevel = emergency.level
    }
    if (ctx) void ctx.resume().catch(() => {})
    lastAlert = -Infinity
    previousDamage = 0
  }

  function beep(pitch: number, duration: number, volume: number) {
    if (!ctx) return
    const { oscillator, level } = tone(pitch, 'triangle', volume)
    level.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration)
    oscillator.stop(ctx.currentTime + duration)
    oscillator.onended = () => { oscillator.disconnect(); level.disconnect() }
  }

  return {
    start,
    mute() { muted = !muted; return muted },
    update(frame: DriveFrame, input: DriveInput) {
      if (!ctx) return
      const t = ctx.currentTime
      master.gain.setTargetAtTime(muted ? 0 : .40, t, .035)
      engine.frequency.setTargetAtTime(36 + Math.abs(frame.speed) * 2.6 + input.throttle * 8, t, .16)
      horn.gain.setTargetAtTime(input.horn ? .12 : 0, t, .018)
      const ambulance = frame.actors.some(a => a.kind === 'ambulance' && Math.hypot(frame.x - a.x, frame.d - a.d) < 35)
      sirenLevel.gain.setTargetAtTime(ambulance || frame.alert > 0 ? .055 : 0, t, .18)
      siren.frequency.setTargetAtTime(550 + 130 * Math.sin(frame.time * 5), t, .1)
      if (frame.damage > previousDamage) beep(60, .26, .42)
      previousDamage = frame.damage
      if (frame.time - lastAlert > 8 && frame.actors.some(a => ['auto', 'taxi', 'bus'].includes(a.kind) && Math.hypot(frame.x - a.x, frame.d - a.d) < 16)) {
        beep(265, .15, .09)
        lastAlert = frame.time
      }
    },
    quiet() { if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, .025) },
    dispose() { if (ctx) void ctx.close().catch(() => {}) }
  }
}
