import { PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { anchors, castNames, type Equipment } from './contracts'
import { idlePlayer } from './fixtures'
import type { GameScreen, UICommand } from './game-view'
import { createPlayer } from './player'
import { routeCue } from './player/route'
import { openSave } from './storage'
import { createStory } from './story'
import { createAudio } from './story/audio'
import { createUI } from './ui'
import { createWorld } from './world'
import { makeTitleScene } from './world/title-scene'

const canvas = document.querySelector<HTMLCanvasElement>('#district')!
const hud = document.querySelector<HTMLElement>('#hud')!
const save = openSave()
const audio = createAudio()
const scene = new Scene()
const camera = new PerspectiveCamera(58, 1, 0.08, 260)
const cameraForward = new Vector3()
let world: Awaited<ReturnType<typeof createWorld>>
let player: Awaited<ReturnType<typeof createPlayer>>
let renderer: WebGLRenderer
let titleScene: ReturnType<typeof makeTitleScene>
let screen: GameScreen['screen'] = 'loading'
let progress = 0
let deviceMessage = ''
let pose = { ...idlePlayer }
let candidate: Equipment | null = null
let activePanel: string | null = null
let controlsEnabled: boolean | undefined
let lastCaption = ''
let pierRequested = false
let resumed = Boolean(save.data.story)
let touch = matchMedia('(pointer:coarse)').matches
let previousView = ''

const story = createStory(save.data.story, {
  effect(event) {
    world?.effect(event)
    audio.effect(event)
  },
  save(snapshot) {
    save.data.story = snapshot
    if (screen === 'playing' && pose.grounded) save.data.position = { x: pose.x, z: pose.z }
    save.write()
  }
})
const ui = createUI(hud, command)
audio.setEnabled(save.data.sound)

function sync() {
  const view = story.view()
  const enabled = screen === 'playing' && view.panel === null
  if (player && enabled !== controlsEnabled) {
    player.setEnabled(enabled)
    controlsEnabled = enabled
    if (enabled) canvas.focus({ preventScroll: true })
  }
  if (player && view.panel !== activePanel) {
    activePanel = view.panel
    player.setInspection(view.panel === null ? null :
      ['practice','routing','taxiReceipt'].includes(view.panel) ? 'splitBox' : 'scanner')
  }
  const target = view.phase === 'ending' || view.phase === 'promenade' ? candidate :
    ['booth', 'practice', 'rush'].includes(view.phase) ? 'splitBox' : 'scanner'
  const state: GameScreen = {
    screen, progress, title: deviceMessage, sound: save.data.sound,
    reducedMotion: save.data.reducedMotion, candidate: enabled && target === candidate ? candidate : null,
    touch, resumed, lead: save.data.lead, story: view
  }
  const signature = JSON.stringify(state)
  if (signature !== previousView) {
    ui.render(state)
    previousView = signature
    if (screen === 'playing' && view.caption && lastCaption !== view.caption) audio.radio(view.caption)
    lastCaption = view.caption
  }
  const route = enabled && hud.querySelector<HTMLElement>('[data-route]')
  if (route) {
    const cue = routeCue(view.phase, pose, camera.getWorldDirection(cameraForward))
    if (route.textContent !== cue) route.textContent = cue
  }
}

function savePosition() {
  if (screen !== 'playing' || !pose.grounded) return
  save.data.position = { x: pose.x, z: pose.z }
  save.write()
}

function command(action: UICommand) {
  if (action.type === 'selectLead') {
    if (screen !== 'start') return
    save.data.lead = action.lead
    save.write()
  } else if (action.type === 'sound' || action.type === 'motion') {
    if (action.type === 'sound') {
      save.data.sound = !save.data.sound
      audio.setEnabled(save.data.sound)
      if (save.data.sound && screen !== 'start') audio.unlock()
    } else {
      save.data.reducedMotion = !save.data.reducedMotion
      player?.setReducedMotion(save.data.reducedMotion)
    }
    save.write()
  } else if (action.type === 'start' && screen === 'start') {
    world.assignLead(save.data.lead)
    canvas.setAttribute('aria-label', 'Vice City waterfront — playing as ' + castNames[save.data.lead])
    titleScene.close()
    audio.unlock()
    screen = 'playing'
    lastCaption = ''
    if (!pierRequested) {
      pierRequested = true
      void world.loadPier().catch(error => console.warn('Pier detail unavailable', error))
    }
  } else if (action.type === 'resume' && screen === 'pause') {
    screen = 'playing'
  } else if (action.type === 'restart' && screen === 'pause') {
    screen = 'playing'
    story.act(action)
    const atPier = ['promenade','trace','crossing','ending'].includes(story.view().phase)
    player.teleport(atPier ? {x: 36, z: -19} : anchors.spawn)
    pose = player.update(0)
    savePosition()
  } else if (screen === 'playing') {
    const before = story.view()
    if (action.type === 'pause') {
      if (before.panel) story.act({type:'close'})
      else { savePosition(); screen = 'pause' }
    } else if (action.type === 'jump') {
      if (!before.panel) player.jump()
    } else if (action.type === 'interact' || action.type === 'use') {
      const equipment = player.candidate()
      if (!before.panel && equipment) story.act({type:'use', equipment})
    } else if (action.type !== 'resume' && action.type !== 'start') {
      story.act(action)
      if ((action.type === 'replayTaxi' || action.type === 'replayScanner') && story.view().phase !== before.phase) {
        player.teleport(action.type === 'replayTaxi' ? anchors.spawn : {x:36,z:-19})
        pose = player.update(0)
        savePosition()
      }
    }
  }
  sync()
}

function resize() {
  const width = canvas.clientWidth || window.innerWidth
  const height = canvas.clientHeight || window.innerHeight
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

async function boot() {
  sync()
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
  if (!context) {
    screen = 'unsupported'
    deviceMessage = 'Vice City needs WebGL 2. Enable hardware acceleration or open the game in a browser with 3D graphics support.'
    sync()
    return
  }
  renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  renderer.shadowMap.enabled = !touch
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  resize()
  window.addEventListener('resize', resize)
  world = await createWorld(scene, fraction => { progress = Math.round(fraction * 75); sync() })
  player = await createPlayer(canvas, camera, world.obstacles, action => {
    if (action === 'use') command({type:'interact'})
    if (action === 'pause') command({type:screen === 'pause' ? 'resume' : 'pause'})
  })
  player.setReducedMotion(save.data.reducedMotion)
  if (save.data.position) player.teleport(save.data.position)
  pose = player.update(0)
  titleScene = makeTitleScene(scene)
  screen = 'start'
  progress = 100
  sync()
  let last = performance.now()
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  let lastHUD = 0
  let lastSave = last
  renderer.setAnimationLoop(time => {
    const elapsed = Math.max(0, (time - last) / 1000)
    const dt = Math.min(0.08, elapsed)
    last = time
    if (document.hidden) return
    if (screen === 'playing') story.update(elapsed)
    pose = player.update(screen === 'pause' ? 0 : dt)
    candidate = player.candidate()
    const view = story.view()
    world.update(screen === 'pause' ? 0 : dt, { ...view, pose: {...pose, interacting: Boolean(view.panel)}, reducedMotion: save.data.reducedMotion })
    if (screen === 'start') titleScene.frame(camera,save.data.lead)
    renderer.render(scene, camera)
    if (time - lastHUD > 90) { sync(); lastHUD = time }
    if (time - lastSave > 4000) { savePosition(); lastSave = time }
  })
}

window.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch') touch = true
}, {passive:true})
window.addEventListener('pagehide', savePosition)
document.addEventListener('visibilitychange', () => { if (document.hidden) savePosition() })
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || (screen === 'playing' && !story.view().panel)) return
  if (screen === 'pause' || (screen === 'playing' && story.view().panel)) {
    event.preventDefault()
    event.stopImmediatePropagation()
    command({type:screen === 'pause' ? 'resume' : 'close'})
  }
}, true)
void boot().catch(error => {
  console.error('Unable to open Vice City', error)
  screen = 'unsupported'
  deviceMessage = 'The waterfront could not finish loading. Refresh to try again.'
  sync()
})


