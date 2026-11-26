import { driveControls } from './controls'
import { createDrive } from './engine'
import { canDrive, progressKey, readProgress, settleDrive } from './progress'
import { roadSound } from './sound'
import type { DriveEngine, Mission, Progress } from './types'
import { createDriveUI } from './ui'
import { createRoadWorld } from './world'
import './shell.css'

const canvas = document.querySelector<HTMLCanvasElement>('#district')!
const hud = document.querySelector<HTMLElement>('#hud')!

function launch() {
  const world = createRoadWorld(canvas)
  const sound = roadSound()
  const listeners = new AbortController()
  let progress: Progress
  try { progress = readProgress(localStorage) } catch { progress = { completed: [], cash: 0, reputation: 0, xp: 0 } }
  let driving: DriveEngine | undefined
  let paused = false
  let needsReport = false
  let lastTime = performance.now()
  let lastHud = 0
  let raf = 0
  const preview = createDrive(1)
  const pauseSheet = document.createElement('dialog')
  pauseSheet.className = 'drive-pause'
  pauseSheet.setAttribute('aria-label', 'Drive paused')
  pauseSheet.innerHTML = '<h2>Drive paused</h2><button data-resume>Keep driving</button><button data-audio>Mute sound</button><button data-leave>Leave drive</button>'
  hud.after(pauseSheet)
  const audioButton = pauseSheet.querySelector<HTMLButtonElement>('[data-audio]')!

  function mute() { audioButton.textContent = sound.mute() ? 'Enable sound' : 'Mute sound' }
  function settle() {
    if (!driving || !needsReport) return 0
    needsReport = false
    const settled = settleDrive(driving.frame, progress)
    progress = settled.progress
    try { localStorage.setItem(progressKey, JSON.stringify(progress)) } catch { /* This session keeps its career. */ }
    return settled.payout
  }
  function leave() {
    if (pauseSheet.open) pauseSheet.close()
    paused = false
    settle()
    driving = undefined
    controls.reset()
    sound.quiet()
    ui.menu(progress)
  }
  function resume() {
    if (pauseSheet.open) pauseSheet.close()
    paused = false
    lastTime = performance.now()
    canvas.focus({ preventScroll: true })
  }
  function pause() {
    if (!driving || !needsReport) { leave(); return }
    paused = true
    sound.quiet()
    if (!pauseSheet.open) pauseSheet.showModal()
  }
  function start(mission: Mission) {
    if (!canDrive(mission, progress)) { leave(); return }
    controls.reset()
    driving = createDrive(mission)
    paused = false
    needsReport = true
    lastTime = performance.now()
    sound.start()
    ui.hud(driving.frame)
    canvas.focus({ preventScroll: true })
  }

  pauseSheet.querySelector('[data-resume]')!.addEventListener('click', resume)
  pauseSheet.querySelector('[data-leave]')!.addEventListener('click', leave)
  audioButton.addEventListener('click', mute)
  pauseSheet.addEventListener('cancel', event => { event.preventDefault(); resume() })
  const controls = driveControls(() => Boolean(driving && needsReport && !paused), pause)
  const ui = createDriveUI(hud, { start, menu: pause, control: controls.touch })
  window.addEventListener('keydown', event => {
    if (event.repeat || event.metaKey || event.altKey || event.ctrlKey) return
    if (event.code === 'Escape' && !driving && !pauseSheet.open) leave()
    if (event.code === 'KeyM') mute()
  }, { signal: listeners.signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.quiet()
    lastTime = performance.now()
  }, { signal: listeners.signal })

  function tick(now: number) {
    const elapsed = Math.min(.2, Math.max(0, (now - lastTime) / 1000))
    lastTime = now
    if (!document.hidden) {
      if (driving && needsReport && !paused) {
        const input = controls.read()
        driving.step(elapsed, input)
        sound.update(driving.frame, input)
        if (driving.frame.status !== 'driving') {
          sound.quiet()
          const payout = settle()
          ui.report(driving.frame, progress, payout)
        } else if (now - lastHud >= 70) {
          ui.hud(driving.frame)
          lastHud = now
        }
      }
      if (!driving) preview.frame.time += elapsed
      world.render(driving?.frame ?? preview.frame, !driving)
    }
    raf = requestAnimationFrame(tick)
  }
  ui.menu(progress)
  raf = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(raf)
    listeners.abort()
    controls.dispose()
    ui.dispose()
    sound.dispose()
    pauseSheet.remove()
    world.dispose()
  }
}

try {
  const dispose = launch()
  if (import.meta.hot) import.meta.hot.dispose(dispose)
} catch (error) {
  console.error('Driving scene could not start', error)
  hud.className = 'drive-fallback'
  hud.innerHTML = '<h1>Road Rage: India</h1><p>This driving scene needs WebGL 2. Enable graphics acceleration in your browser, then reload.</p><button>Reload</button>'
  hud.querySelector('button')!.addEventListener('click', () => location.reload())
}
