import { inject } from '@vercel/analytics'
import { driveControls } from './controls'
import { maxDriveFrameSeconds } from './handling'
import { createDrive } from './engine'
import { beginChapter, interactOnFoot, stepOnFoot, takeControl, usePrompt, type StagingFrame } from './campaign'
import { chapterEngine, districtFrame, roadsideEncounter, type Encounter } from './chapter-road'
import { routes } from './curriculum'
import { missionExperiment } from './experiment/client'
import { canDrive, freshProgress, progressKey, readProgress, settleDrive } from './progress'
import { roadSound } from './sound'
import type { DriveEngine, Mission, Progress } from './types'
import { createDriveUI } from './ui'
import { createRoadWorld } from './world'
import './shell.css'

if (import.meta.env.PROD) inject()

const canvas = document.querySelector<HTMLCanvasElement>('#district')!
const hud = document.querySelector<HTMLElement>('#hud')!

function launch() {
  const world = createRoadWorld(canvas)
  const sound = roadSound()
  const listeners = new AbortController()
  let storage: Storage | undefined
  let progress: Progress = freshProgress()
  try { storage = window.localStorage; progress = readProgress(storage) } catch { /* Play in memory when storage is unavailable. */ }
  let driving: DriveEngine | undefined
  let stage: StagingFrame | undefined
  let encounter: Encounter | undefined
  const seen = new Set<number>()
  let upfrontQuiz = false
  let paused = false
  let needsReport = false
  let lastTime = performance.now()
  let lastHud = 0
  let raf = 0
  const preview = createDrive(1)
  const pauseSheet = document.createElement('dialog')
  pauseSheet.className = 'drive-pause'
  pauseSheet.setAttribute('aria-label', 'Drive paused')
  pauseSheet.innerHTML = '<h2>Drive paused</h2><button data-resume>Keep driving</button><button data-audio>Mute sound</button><button data-leave>Leave drive</button><button data-reset>Reset game</button>'
  hud.after(pauseSheet)
  const resetSheet = document.createElement('dialog')
  resetSheet.className = 'drive-pause'
  resetSheet.setAttribute('aria-labelledby', 'reset-title')
  resetSheet.setAttribute('aria-describedby', 'reset-description')
  resetSheet.innerHTML = `<h2 id="reset-title">Reset game?</h2>
    <p id="reset-description">Start again at Mission 1. Your mission progress, cash, XP and reputation will be erased from this browser.</p>
    <p role="alert" hidden></p>
    <button type="button" data-cancel autofocus>Cancel</button><button type="button" data-confirm>Reset game</button>`
  pauseSheet.after(resetSheet)
  const resetError = resetSheet.querySelector<HTMLElement>('[role="alert"]')!
  const audioButton = pauseSheet.querySelector<HTMLButtonElement>('[data-audio]')!

  function mute() { audioButton.textContent = sound.mute() ? 'Enable sound' : 'Mute sound' }
  function saveProgress() {
    try { storage?.setItem(progressKey, JSON.stringify(progress)) } catch { /* This session keeps its career. */ }
  }
  function saveSection() {
    const checkpoint = driving?.sectionCheckpoint
    if (!checkpoint || stage?.phase !== 'driving') return
    const previous = progress.drives?.[0]
    if (previous?.checkpoint === checkpoint && previous.seen.length === seen.size) return
    const otherDrives = progress.drives?.filter(s => s.checkpoint.frame.mission !== checkpoint.frame.mission) ?? []
    progress.drives = [{ checkpoint, seen: [...seen] }, ...otherDrives]
    saveProgress()
  }
  function settle() {
    if (!driving || !needsReport) return 0
    needsReport = false
    const settled = settleDrive(driving.frame, progress)
    progress = settled.progress
    if (progress.drives) progress.drives = progress.drives.filter(s => s.checkpoint.frame.mission !== driving!.frame.mission)
    saveProgress()
    return settled.payout
  }
  function leave() {
    if (pauseSheet.open) pauseSheet.close()
    paused = false
    // A saved drive banks its XP and fines once, when the player finishes it.
    if (driving?.sectionCheckpoint) needsReport = false
    else settle()
    driving = undefined
    stage = undefined
    encounter = undefined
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
  function askReset() {
    resetError.hidden = true
    resetSheet.showModal()
  }
  function startFresh() {
    if (resetSheet.open) resetSheet.close()
    needsReport = false // Discard the current drive before leaving, including any pending payout.
    progress = freshProgress()
    leave()
    hud.querySelector<HTMLButtonElement>('[data-do="brief"]')?.focus({ preventScroll: true })
  }
  function confirmReset() {
    try {
      storage?.removeItem(progressKey)
    } catch {
      resetError.textContent = 'Your browser could not erase the save. Check its storage settings and try again.'
      resetError.hidden = false
      return
    }
    startFresh()
  }
  function pause() {
    if (!driving || !stage || stage.phase === 'intro' || driving.frame.status !== 'driving') { leave(); return }
    paused = true
    controls.release()
    sound.quiet()
    if (!pauseSheet.open) pauseSheet.showModal()
  }
  async function intro(mission: Mission) {
    if (!canDrive(mission, progress)) { leave(); return true }
    controls.reset()
    const chapter = beginChapter(mission)
    stage = chapter
    driving = chapterEngine(mission, event => missionExperiment.record(event))
    encounter = undefined
    seen.clear()
    paused = false
    needsReport = false
    lastTime = performance.now()
    sound.quiet()
    const saved = progress.drives?.find(s => s.checkpoint.frame.mission === mission)
    upfrontQuiz = false
    if (mission === 1) {
      const timing = await missionExperiment.begin(!saved && !progress.completed.includes(1))
      if (listeners.signal.aborted || stage !== chapter) return true
      upfrontQuiz = timing === 'before_mission'
      const answered = missionExperiment.quizProgress()
      if (!saved && upfrontQuiz && answered > 0 && answered < routes[1].lessons.length) {
        presentQuiz(answered)
        return true
      }
    }
    if (!saved || !driving.restoreCheckpoint(saved.checkpoint)) return false
    for (const index of saved.seen) seen.add(index)
    Object.assign(stage, { phase: 'driving', inside: false, seat: 1 })
    needsReport = true
    controls.reset(driving.frame)
    sound.start()
    showDrivingHud()
    canvas.focus({ preventScroll: true })
    return true
  }
  function start(mission: Mission) {
    if (!stage || stage.mission !== mission || !driving) return
    if (mission === 1 && upfrontQuiz) {
      presentQuiz(missionExperiment.quizProgress())
      return
    }
    startWalking()
  }
  function presentQuiz(index: number) {
    for (let i = 0; i < index; i++) seen.add(i)
    if (index >= routes[1].lessons.length) { startWalking(); return }
    ui.encounter(1, index, () => {
      missionExperiment.answerQuiz(index + 1)
      presentQuiz(index + 1)
    }, true)
  }
  function startWalking() {
    if (!stage) return
    takeControl(stage)
    sound.start()
    ui.foot(stage, usePrompt(stage))
    canvas.focus({ preventScroll: true })
  }
  function use() {
    if (!stage || paused || encounter || !driving || driving.frame.status !== 'driving') return
    interactOnFoot(stage)
  }
  function showDrivingHud() {
    if (driving && stage) ui.hud(districtFrame(driving.frame), stage.lead, driving.checkpointLabel)
  }
  function retryCheckpoint() {
    if (!driving || !stage || !driving.retryCheckpoint()) return
    controls.reset(driving.frame)
    lastTime = performance.now()
    lastHud = lastTime
    sound.start()
    showDrivingHud()
    canvas.focus({ preventScroll: true })
  }
  function swap() {
    if (!stage || stage.mission !== 5 || stage.phase !== 'driving' || !driving || driving.frame.speed >= .1 || paused) return
    stage.lead = stage.lead === 'jason' ? 'lucia' : 'jason'
    showDrivingHud()
    canvas.focus({ preventScroll: true })
  }
  function resumeEncounter() {
    if (!encounter || !driving || !stage) return
    seen.add(encounter.index)
    if (stage.mission === 4 && encounter.index === 3) driving.presentCheckpointPapers()
    saveSection()
    encounter = undefined
    controls.release()
    lastTime = performance.now()
    showDrivingHud()
    canvas.focus({ preventScroll: true })
  }

  pauseSheet.querySelector('[data-resume]')!.addEventListener('click', resume)
  pauseSheet.querySelector('[data-leave]')!.addEventListener('click', leave)
  pauseSheet.querySelector('[data-reset]')!.addEventListener('click', askReset)
  resetSheet.querySelector('[data-cancel]')!.addEventListener('click', () => resetSheet.close())
  resetSheet.querySelector('[data-confirm]')!.addEventListener('click', confirmReset)
  audioButton.addEventListener('click', mute)
  pauseSheet.addEventListener('cancel', event => { event.preventDefault(); resume() })
  const controls = driveControls(() => Boolean(driving?.frame.status === 'driving' && stage && stage.phase !== 'intro' && !encounter && !paused), pause, use)
  const ui = createDriveUI(hud, { intro, start, use, swap, retryCheckpoint, menu: pause, reset: askReset, control: controls.touch })
  window.addEventListener('storage', event => {
    if (event.storageArea === storage && event.key === progressKey && event.newValue === null) startFresh()
  }, { signal: listeners.signal })
  window.addEventListener('keydown', event => {
    if (resetSheet.open || event.repeat || event.metaKey || event.altKey || event.ctrlKey) return
    if (event.code === 'Escape' && !event.defaultPrevented && !pauseSheet.open) {
      if (encounter) {
        event.preventDefault()
        pause()
      }
      else if (!driving || stage?.phase === 'intro' || driving.frame.status !== 'driving') leave()
    }
    if (event.code === 'KeyM') mute()
  }, { signal: listeners.signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.quiet()
    lastTime = performance.now()
  }, { signal: listeners.signal })

  function tick(now: number) {
    const frameStart = lastTime
    const elapsed = Math.min(stage?.phase === 'driving' ? maxDriveFrameSeconds : .2, Math.max(0, (now - frameStart) / 1000))
    lastTime = now
    if (!document.hidden) {
      if (driving && stage && stage.phase !== 'driving' && !paused) {
        stepOnFoot(stage, elapsed, controls.read())
        if (stage.seat === 1) {
          controls.reset()
          needsReport = true
          saveSection()
          showDrivingHud()
        } else if (stage.phase !== 'intro') {
          ui.foot(stage, usePrompt(stage))
        }
      } else if (encounter && !paused) {
        ui.tickEncounter(frameStart, now)
      } else if (driving?.frame.status === 'driving' && stage && needsReport && !paused) {
        const input = controls.read()
        if (stage.mission === 4 && !seen.has(3)) input.interact = false
        driving.step(elapsed, input)
        saveSection()
        sound.update(driving.frame, input)
        if (driving.frame.status !== 'driving') {
          sound.quiet()
          controls.release()
          if (stage.mission === 1 && driving.frame.status === 'passed') missionExperiment.finish()
          const checkpoint = driving.frame.status === 'failed' ? driving.checkpointLabel : undefined
          // A retry rewinds the failed section. Bank the drive once, on completion or exit.
          const payout = checkpoint ? 0 : settle()
          ui.report(driving.frame, progress, payout, checkpoint)
        } else {
          encounter = roadsideEncounter(driving.frame, seen)
          if (encounter) {
            controls.release()
            sound.quiet()
            ui.encounter(stage.mission, encounter.index, resumeEncounter)
          } else if (now - lastHud >= 70) {
            showDrivingHud()
            lastHud = now
          }
        }
      }
      if (!driving) preview.frame.time += elapsed
      world.render(driving ? districtFrame(driving.frame) : preview.frame, !driving, stage, encounter?.focus)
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
    resetSheet.remove()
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
