import { chapters, documents, documentsSource, routes } from './curriculum'
import type { StagingFrame } from './campaign'
import { drawRadar } from './radar'
import { speedometerKmh } from './handling'
import { roadGuidance } from './navigation'
import { activeSpeedLimit, districtPoint } from './routes'
import type { ControlKey, DriveFrame, Mission, Progress, RoadPoint } from './types'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-900.css'
import './driving.css'

interface DriveActions {
  intro(mission: Mission): Promise<boolean>
  use(): void
  swap(): void
  retryCheckpoint(): void
  start(mission: Mission): void
  menu(): void
  reset(): void
  control(key: ControlKey, down: boolean): void
}

const missions: Mission[] = [1, 2, 3, 4, 5]
const money = (value: number) => '₹' + Math.round(value).toLocaleString('en-IN')
const button = (action: string, label: string, style = '') => `<button type="button" data-do="${action}" class="${style}">${label}</button>`
const meter = (key: string, label: string) => `<label>${label}<progress data-value="${key}" max="100"></progress></label>`

export function createDriveUI(root: HTMLElement, actions: DriveActions) {
  root.classList.add('rr-ui')
  let active: Mission = 1
  let progress: Progress = { completed: [], cash: 0, xp: 0, reputation: 0 }
  let stage: 'menu' | 'loading' | 'intro' | 'encounter' | 'foot' | 'hud' | 'report' = 'menu'
  let line = 0
  let page = 0
  let resumeRoad: (() => void) | undefined
  let gapCount: { started: number; elapsed: number; car: HTMLElement; status: HTMLElement } | undefined
  let lastFrameTime = -1
  let lastCheckpoint: string | undefined
  let checkpointNoticeUntil = -1
  let previousPosition: RoadPoint | undefined
  let hudNodes: Record<string, HTMLElement> = {}
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const held = new Map<number, { key: ControlKey; node: HTMLButtonElement }>()
  const nextMission = (): Mission => missions.find(m => !progress.completed.includes(m)) ?? 5
  const unlocked = (m: Mission) => m === 1 || progress.completed.includes(m - 1)

  function release(pointer: number) {
    const press = held.get(pointer)
    if (!press) return
    held.delete(pointer)
    if (![...held.values()].some(other => other.key === press.key)) {
      press.node.classList.remove('rr-held')
      actions.control(press.key, false)
    }
  }

  function surface(next: typeof stage, content: string) {
    for (const pointer of [...held.keys()]) release(pointer)
    gapCount = undefined
    stage = next
    if (next !== 'encounter') resumeRoad = undefined
    root.dataset.screen = next
    root.innerHTML = content
    if (next !== 'hud') root.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
  }

  function menu(p: Progress) {
    progress = p
    active = p.drives?.find(save => unlocked(save.checkpoint.frame.mission))?.checkpoint.frame.mission ?? nextMission()
    const route = routes[active]
    const others = missions.map(m => {
      const done = p.completed.includes(m)
      const text = m === 5 ? 'Open city' : `Mission ${m}`
      const state = p.drives?.some(s => s.checkpoint.frame.mission === m) ? 'Resume checkpoint'
        : done ? 'Completed' : unlocked(m) ? 'Available' : `After mission ${m - 1}`
      return `<button type="button" class="rr-route" data-route="${m}" ${unlocked(m) ? '' : 'disabled'}><span>${text}</span><strong>${routes[m].title}</strong><small>${state}</small></button>`
    }).join('')
    surface('menu', `<section class="rr-cover"><div class="rr-menu-panel">
      <div class="rr-location"><i aria-hidden="true"></i>Vice City waterfront</div>
      <h1 class="rr-wordmark" aria-label="Road Rage: India">Road<br>Rage<span>India</span></h1>
      <div class="rr-feature"><p class="rr-meta">${active === 5 ? 'Free roam unlocked' : `Mission ${active} of 4`}</p>
      <h2>${route.title}</h2><p>${route.story}</p>
      ${button('brief', p.drives?.some(s => s.checkpoint.frame.mission === active) ? 'Resume checkpoint'
        : active === 5 ? 'Enter free roam' : 'Start mission', 'rr-primary')}</div>
      <details class="rr-drawer"><summary>Mission list <small>${p.completed.length} / 4</small></summary>${others}</details>
      ${p.completed.length || p.xp || p.cash ? `<p class="rr-wallet">${money(p.cash)} &nbsp;·&nbsp; ${p.xp} XP &nbsp;·&nbsp; ${p.reputation} rep</p>` : ''}
      <div class="rr-menu-links"><a href="/results" class="rr-text">Live results</a>${button('reset', 'Reset game', 'rr-text')}</div>
      </div></section>`)
  }

  function launch() {
    actions.start(active)
  }

  async function begin(m: Mission) {
    if (!unlocked(m)) return
    active = m
    lastCheckpoint = undefined
    checkpointNoticeUntil = -1
    page = 0
    line = 0
    surface('loading', '<section class="rr-cover"><div class="rr-menu-panel"><p role="status">Starting mission…</p></div></section>')
    if (await actions.intro(m)) return
    if (m === 5) launch()
    else {
      const shot = chapters[m]
      surface('intro', `<section class="rr-scene" aria-label="Mission introduction">
        <header><span>${shot.location}</span><time>${shot.time}</time></header>
        <div class="rr-scene-story">
          <p data-cast>${shot.character}</p>
          <h2>${routes[m].title}</h2>
          <div class="rr-subtitles" aria-live="polite" aria-atomic="true"><b data-speaker></b> <span data-dialogue></span></div>
        </div>
        <footer>${button('skip', 'Skip intro', 'rr-scene-skip')}<button type="button" data-do="advance" data-focus>Continue</button></footer>
      </section>`)
      subtitle()
    }
  }

  function subtitle() {
    if (stage !== 'intro' || active === 5) return
    const lines = chapters[active].dialogue
    const [speaker, words] = lines[line]
    root.querySelector('[data-speaker]')!.textContent = `${speaker}:`
    root.querySelector('[data-dialogue]')!.textContent = words
    root.querySelector('[data-do="advance"]')!.textContent = line === lines.length - 1 ? 'Begin mission' : 'Continue'
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.querySelector('.rr-subtitles')!.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' })
    }
  }

  function leaveIntro() {
    if (stage === 'intro') launch()
  }

  function advance() {
    if (stage !== 'intro' || active === 5) return
    if (++line >= chapters[active].dialogue.length) leaveIntro()
    else subtitle()
  }

  function encounter(m: Mission, index: number, done: () => void, upfront = false) {
    active = m
    page = index
    resumeRoad = done
    const route = routes[active]
    const gap = active === 2 && page === 0
    const papers = active === 4 && page === route.lessons.length
    let content = ''
    if (gap) {
      content = `<h2 data-focus tabindex="-1">Give the auto a head start.</h2>
        <div class="rr-gap-art" role="img" aria-label="An auto passing a roadside pole"><div class="rr-pole"></div><div class="rr-gap-track"><div class="rr-mini-auto"><i></i></div></div></div>
        <p>Let the auto pass the pole. Leave three seconds before you follow.</p>
        ${button('gap', 'Start count', 'rr-primary')}`
    } else if (papers) {
      content = `<h2 data-focus tabindex="-1">The officer asks for your papers.</h2><p>Choose what Jason should hand over.</p>
        <fieldset class="rr-docs"><legend class="rr-sr">Vehicle documents</legend>${documents.map(doc => `<label><input type="checkbox"> ${doc}</label>`).join('')}</fieldset>
        <p class="rr-fineprint">Issued digital records in DigiLocker or mParivahan are accepted. <a href="${documentsSource}" target="_blank" rel="noopener">Official guidance</a></p>
        <button type="button" class="rr-primary" data-do="papers" disabled>Present papers</button>`
    } else {
      const lesson = route.lessons[page - Number(active === 2)]
      content = `<div class="rr-lesson-art" role="img" aria-label="${lesson.description}">${lesson.art}</div>
        <h2 data-focus tabindex="-1">${lesson.question}</h2>
        <div class="rr-answers">${lesson.choices.map((answer, i) => button(`answer-${i}`, answer, 'rr-choice')).join('')}</div>`
    }
    const activity = upfront ? `Test your road sense · ${index + 1} / ${route.lessons.length}` : route.activity
    surface('encounter', `<section aria-label="${upfront ? 'Test your road sense' : 'Road encounter'}" class="rr-encounter">
      <p class="rr-meta">${activity}</p>${content}<p data-status role="status" class="rr-response"></p>
      </section>`)
  }

  function finishEncounter() {
    if (stage !== 'encounter' || !resumeRoad) return
    const done = resumeRoad
    resumeRoad = undefined
    done()
  }

  function answer(index: number, el: HTMLButtonElement) {
    const route = routes[active]
    const lesson = route.lessons[page - Number(active === 2)]
    if (!lesson) return
    if (index === lesson.answer) {
      finishEncounter()
    } else {
      el.disabled = true
      root.querySelector<HTMLElement>('[data-status]')!.textContent = lesson.hint
      root.querySelector<HTMLButtonElement>('.rr-choice:not(:disabled)')?.focus({ preventScroll: true })
    }
  }

  function startGapCount(el: HTMLButtonElement) {
    el.disabled = true
    el.textContent = 'Counting…'
    const status = root.querySelector<HTMLElement>('[data-status]')!
    status.textContent = '3 seconds to go'
    gapCount = { started: performance.now(), elapsed: 0, car: root.querySelector<HTMLElement>('.rr-mini-auto')!, status }
  }

  function tickEncounter(frameStart: number, now: number) {
    if (!gapCount) return
    gapCount.elapsed += Math.max(0, now - Math.max(frameStart, gapCount.started))
    if (gapCount.elapsed >= 3000) {
      finishEncounter()
      return
    }
    gapCount.car.style.left = `${gapCount.elapsed / 3000 * 100}%`
    const left = Math.ceil((3000 - gapCount.elapsed) / 1000)
    const message = left === 1 ? '1 second to go' : `${left} seconds to go`
    if (gapCount.status.textContent !== message) gapCount.status.textContent = message
  }

  function touch(key: ControlKey, name: string, label = name) {
    return `<button type="button" aria-label="${name}" data-control="${key}">${label}</button>`
  }

  function foot(s: StagingFrame, prompt: string) {
    active = s.mission
    if (stage !== 'foot') {
      surface('foot', `<div class="rr-drive rr-walk">
        <div class="rr-order"><p class="rr-meta" data-cast></p><strong data-place></strong><span data-instruction></span></div>
        ${button('menu', 'Pause', 'rr-hud-menu')}
        <div class="rr-walk-keys">WASD / arrows · Walk</div>
        <div class="rr-touch rr-walk-touch"><div class="rr-dpad">
        ${touch('gas', 'Walk forward', '▲')}${touch('left', 'Walk left', '◀')}${touch('brake', 'Walk back', '▼')}${touch('right', 'Walk right', '▶')}
        </div></div>
        <button type="button" class="rr-use" data-do="use" hidden><kbd aria-hidden="true">E</kbd><span></span></button>
      </div>`)
    }
    const lead = s.lead === 'lucia' ? 'Lucia Caminos' : 'Jason Duval'
    const place = s.inside ? '18 Palmetto Lane, Ocean Beach' : s.mission === 2 ? 'Motor Works' : s.mission === 4 ? 'Waterfront Hospital' : 'Palmetto Lane'
    const objective = s.phase === 'boarding' ? 'Getting into the driver’s seat…' : s.phase === 'opening' ? (s.door >= 1 ? 'Take the driver’s seat.' : 'Opening the driver’s door…') :
      s.inside ? 'Walk to the front door.' : 'Walk to the driver’s door on the right.'
    const labels = [['[data-cast]', lead], ['[data-place]', place], ['[data-instruction]', objective], ['.rr-use span', prompt]]
    for (const [selector, label] of labels) {
      const node = root.querySelector(selector)!
      if (node.textContent !== label) node.textContent = label
    }
    root.querySelector<HTMLButtonElement>('[data-do="use"]')!.hidden = !prompt
  }

  function buildHud(frame: DriveFrame) {
    active = frame.mission
    const aux = touch('lights', 'Headlights', 'Lights') + touch('indicator', 'Left indicator', 'Signal') +
      touch('horn', 'Horn') + touch('interact', 'Interact', 'Use')
    surface('hud', `<div class="rr-drive">
      <div class="rr-order"><p class="rr-meta"><b data-value="lead"></b> · ${routes[active].title}</p><strong data-value="objective"></strong><span data-value="target"></span><span class="rr-route-warning" role="status" data-value="navigation"></span><span class="rr-checkpoint" role="status" data-value="checkpoint"></span></div>
      ${button('menu', 'Pause', 'rr-hud-menu')}
      ${active === 5 ? '<button type="button" class="rr-swap" data-do="swap" hidden></button>' : ''}
      <div class="rr-message" role="status" data-value="feedback"></div>
      <div class="rr-navi"><div class="rr-compass"><canvas width="160" height="160" aria-label="Street map, north up"></canvas><span>N</span></div>
      <div class="rr-speed"><b data-value="speed">0</b> km/h <span data-value="limit"></span></div></div>
      <div class="rr-condition">${meter('health', 'Health')}${meter('damage', 'Damage')}${active === 3 ? meter('friendHealth', 'Niko') : ''}
      <span data-value="alert"></span><span data-value="state"></span></div>
      <details class="rr-keys"><summary>Controls</summary><div><b>W / ↑</b> Gas <b>S / ↓</b> Brake · press again to reverse <b>A D / ← →</b> Steer <b>U-turn</b> Slow to walking pace, hold steer and ease on the gas <b>Q</b> Left indicator <b>L</b> Headlights <b>H</b> Horn <b>E</b> Interact <b>M</b> Mute <b>Esc</b> Pause</div></details>
      <div class="rr-touch"><div class="rr-steer">${touch('left', 'Steer left', '◀')}${touch('right', 'Steer right', '▶')}</div><div class="rr-aux">${aux}</div><div class="rr-pedals">${touch('brake', 'Brake or reverse', 'Brake')}${touch('gas', 'Accelerate', 'Gas')}</div></div>
      </div>`)
    hudNodes = Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-value]')).map(node => [node.dataset.value!, node]))
    lastFrameTime = -1
    previousPosition = undefined
  }

  function setText(key: string, value: string) {
    if (hudNodes[key].textContent !== value) hudNodes[key].textContent = value
  }

  function hud(frame: DriveFrame, lead: StagingFrame['lead'], checkpoint?: string) {
    if (stage !== 'hud' || active !== frame.mission) buildHud(frame)
    setText('lead', lead === 'lucia' ? 'Lucia Caminos' : 'Jason Duval')
    if (frame.mission === 5) {
      const swap = root.querySelector<HTMLButtonElement>('[data-do="swap"]')!
      swap.hidden = Math.abs(frame.speed) > .1
      const switchTo = lead === 'lucia' ? 'Switch to Jason' : 'Switch to Lucia'
      if (swap.textContent !== switchTo) swap.textContent = switchTo
    }
    if (frame.time >= lastFrameTime && frame.time - lastFrameTime < 0.08) return
    lastFrameTime = frame.time
    const speed = speedometerKmh(frame.speed)
    const limit = activeSpeedLimit(frame.mission, districtPoint(frame.mission, frame).d)
    setText('speed', String(speed))
    setText('limit', limit === undefined ? '' : `Limit ${limit}`)
    hudNodes.speed.classList.toggle('rr-speeding', limit !== undefined && speed > limit)
    setText('objective', frame.objective)
    const distance = Math.round(Math.hypot(frame.target.x - frame.x, frame.target.d - frame.d))
    const targetLabel = frame.target.label === 'Traffic signal' ? `Traffic signal · ${frame.signal}` : frame.target.label
    setText('target', targetLabel ? `${targetLabel} · ${distance} m` : '')
    const guidance = roadGuidance(frame, previousPosition)
    previousPosition = { x: frame.x, d: frame.d }
    setText('navigation', guidance.warning)
    if (checkpoint !== lastCheckpoint) {
      lastCheckpoint = checkpoint
      checkpointNoticeUntil = frame.time + 3
    }
    setText('checkpoint', checkpoint && frame.time < checkpointNoticeUntil ? `Checkpoint saved · ${checkpoint}` : '')
    setText('feedback', frame.feedback)
    setText('alert', frame.alert ? `Police alert ${frame.alert}` : '')
    setText('state', [frame.indicator && '◀ Signal', frame.lights && 'Lights on'].filter(Boolean).join(' · '))
    for (const key of ['health', 'damage', 'friendHealth'] as const) {
      if (hudNodes[key]) (hudNodes[key] as HTMLProgressElement).value = frame[key]
    }
    drawRadar(root.querySelector('canvas')!, frame, guidance.route)
  }

  function report(frame: DriveFrame, p: Progress, payout: number, checkpoint?: string) {
    progress = p
    active = frame.mission
    checkpointNoticeUntil = -1
    const passed = frame.status === 'passed'
    const route = routes[active]
    if (checkpoint) {
      surface('report', `<section class="rr-cover rr-brief-cover"><div class="rr-brief-panel rr-report">
        <p class="rr-meta">${route.title}</p><div class="rr-result"><h2 data-focus tabindex="-1">Drive ended</h2></div>
        <p data-reason></p><p class="rr-award" data-restart-point></p>
        <div class="rr-report-actions">${button('checkpoint', 'Retry from checkpoint', 'rr-primary')}${button('menu', 'Mission list', 'rr-text')}</div>
      </div></section>`)
      root.querySelector('[data-reason]')!.textContent = frame.feedback
      root.querySelector('[data-restart-point]')!.textContent = `Last checkpoint · ${checkpoint}`
      return
    }
    const badge = ['', 'Learner’s permit', 'Defensive Driving', 'Hazard Handling · Rain Driving', 'City driving licence · Free roam', ''][active]
    const extras = [
      ['Rules followed', frame.rules], ['Violations', frame.violations], ['Collisions', frame.collisions],
      ['Near misses', frame.nearMisses], ['Speed control', Math.round(frame.smoothness) + '/100'], ['Hazard response', Math.round(frame.response) + '/100'],
      ['Pedestrian safety', Math.round(frame.pedSafety) + '/100'], ['Emergency response', Math.round(frame.emergency) + '/100'],
    ].map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')
    surface('report', `<section class="rr-cover rr-brief-cover"><div class="rr-brief-panel rr-report">
      <p class="rr-meta">${route.title}</p><div class="rr-result"><h2 data-focus tabindex="-1">${passed ? 'Mission passed' : 'Drive ended'}</h2><b aria-label="Rank ${frame.rank}">${frame.rank}</b></div>
      <p data-reason></p>
      ${passed ? `<p class="rr-award">${active === 1 ? route.skill + ' · ' : ''}${badge}</p>` : ''}
      <div class="rr-totals"><span>Earned<strong>${money(payout)}</strong></span><span>Fines<strong>${money(frame.fines)}</strong></span><span>Drive XP<strong>${frame.xp}</strong></span></div>
      <details class="rr-drawer"><summary>Driving score</summary><dl class="rr-scores">${extras}</dl></details>
      <div class="rr-report-actions">${button(passed ? 'next' : 'retry', passed ? (active === 4 ? 'Enter free roam' : active === 2 ? 'Play as Jason' : 'Play as Lucia') : 'Retry drive', 'rr-primary')}${button('menu', 'Mission list', 'rr-text')}</div>
    </div></section>`)
    root.querySelector('[data-reason]')!.textContent = frame.feedback
  }

  root.addEventListener('click', event => {
    const el = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!el) {
      if (stage === 'intro' && (event.target as HTMLElement).closest('.rr-scene')) advance()
      return
    }
    if (el.disabled) return
    if (el.dataset.route) return begin(Number(el.dataset.route) as Mission)
    const action = el.dataset.do
    if (action?.startsWith('answer-')) return answer(Number(action.slice(7)), el)
    switch (action) {
      case 'brief': return begin(active)
      case 'advance': return advance()
      case 'skip': return leaveIntro()
      case 'use': return actions.use()
      case 'swap': return actions.swap()
      case 'gap': return startGapCount(el)
      case 'papers': return finishEncounter()
      case 'retry': return begin(active)
      case 'checkpoint': return actions.retryCheckpoint()
      case 'menu': return actions.menu()
      case 'reset': return actions.reset()
      case 'next': return begin(Math.min(5, active + 1) as Mission)
    }
    if (el.dataset.control && event.detail === 0) {
      const key = el.dataset.control as ControlKey
      actions.control(key, true)
      actions.control(key, false)
    }
  }, options)
  root.addEventListener('change', () => {
    const launchButton = root.querySelector<HTMLButtonElement>('[data-do="papers"]')
    if (launchButton) launchButton.disabled = Boolean(root.querySelector('.rr-docs input:not(:checked)'))
  }, options)
  root.addEventListener('pointerdown', e => {
    const node = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-control]')
    if (!node) return
    e.preventDefault()
    const key = node.dataset.control as ControlKey
    held.set(e.pointerId, { key, node })
    node.classList.add('rr-held')
    node.setPointerCapture(e.pointerId)
    actions.control(key, true)
  }, options)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    root.addEventListener(event, e => release(e.pointerId), options)
  }
  window.addEventListener('blur', () => { for (const id of [...held.keys()]) release(id) }, options)
  function dispose() {
    for (const id of [...held.keys()]) release(id)
    listeners.abort()
  }
  return { menu, foot, hud, encounter, tickEncounter, report, dispose }
}
