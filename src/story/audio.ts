import type { WorldEffect } from '../contracts'

interface AudioGraph {
  context: AudioContext
  output: GainNode
  ambience: GainNode
  noise: AudioBuffer
}

const bedVolume = 0.19

function createGraph(context: AudioContext): AudioGraph {
  const output = context.createGain()
  output.gain.value = 0.58
  output.connect(context.destination)

  const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const wind = context.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const lowPass = context.createBiquadFilter()
  lowPass.type = 'lowpass'
  lowPass.frequency.value = 440
  const highPass = context.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 62
  const ambience = context.createGain()
  ambience.gain.value = bedVolume
  wind.connect(lowPass).connect(highPass).connect(ambience).connect(output)
  wind.start()
  return { context, output, ambience, noise }
}

function envelope(graph: AudioGraph, start: number, duration: number, level: number) {
  const gain = graph.context.createGain()
  gain.gain.setValueAtTime(0.001, start)
  gain.gain.exponentialRampToValueAtTime(level, start + Math.min(duration * 0.3, 0.04))
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  gain.connect(graph.output)
  return gain
}

function tone(graph: AudioGraph, wave: OscillatorType, from: number, to: number, start: number, duration: number, level: number) {
  const oscillator = graph.context.createOscillator()
  oscillator.type = wave
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
  oscillator.connect(envelope(graph, start, duration, level))
  oscillator.start(start)
  oscillator.stop(start + duration)
}

function staticBurst(graph: AudioGraph, frequency: number, start: number, duration: number, level: number) {
  const burst = graph.context.createBufferSource()
  burst.buffer = graph.noise
  const band = graph.context.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = frequency
  band.Q.value = 0.85
  burst.connect(band).connect(envelope(graph, start, duration, level))
  burst.start(start, Math.random(), duration)
}

export function createAudio() {
  let graph: AudioGraph | undefined
  let enabled = true

  function unlock() {
    if (!enabled) return
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    try {
      graph ??= createGraph(new Audio())
      if (graph.context.state !== 'running') void graph.context.resume().catch(() => {})
    } catch { /* Audio is optional; radio captions and world feedback remain available. */ }
  }

  function setEnabled(value: boolean) {
    enabled = value
    if (!graph) return
    const now = graph.context.currentTime
    graph.output.gain.setTargetAtTime(enabled ? 0.58 : 0, now, 0.025)
  }

  function effect(event: WorldEffect) {
    if (!enabled || !graph) return
    const now = graph.context.currentTime
    switch (event.type) {
      case 'dispatch':
        tone(graph, 'sine', 480, 510, now, 0.14, 0.20)
        tone(graph, 'sine', 640, 690, now + 0.12, 0.31, 0.16)
        break
      case 'cabDeparted': {
        const pitch = event.stand === 'A' ? 56 : 64
        tone(graph, 'triangle', pitch, pitch * 1.65, now, 0.84, 0.13)
        staticBurst(graph, 300, now + 0.06, 0.72, 0.08)
        break
      }
      case 'scan':
        tone(graph, 'sine', 1240, 1580, now, 0.10, 0.15)
        break
      case 'gateOpened':
        staticBurst(graph, 760, now + 0.08, 0.08, 0.19)
        tone(graph, 'triangle', 180, 72, now + 0.083, 0.13, 0.10)
        break
      case 'duplicate':
        tone(graph, 'square', 290, 205, now + 0.22, 0.055, 0.10)
        tone(graph, 'square', 250, 185, now + 0.33, 0.063, 0.10)
        break
      case 'ferryDeparted':
        tone(graph, 'triangle', 118, 107, now, 1.95, 0.23)
        tone(graph, 'sine', 174, 163, now + 0.04, 1.78, 0.15)
        break
    }
  }

  function radio(caption?: string) {
    if (!enabled || !graph) return
    const now = graph.context.currentTime
    const duckedFor = caption ? Math.min(4, Math.max(0.55, caption.length / 24)) : 0.55
    graph.ambience.gain.cancelScheduledValues(now)
    graph.ambience.gain.setTargetAtTime(bedVolume * 0.28, now, 0.06)
    graph.ambience.gain.setTargetAtTime(bedVolume, now + duckedFor, 0.32)
    staticBurst(graph, 1450, now, 0.095, 0.15)
    tone(graph, 'sine', 850, 600, now + 0.026, 0.065, 0.07)
  }

  return { unlock, setEnabled, effect, radio }
}
