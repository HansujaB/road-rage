import { documents, documentsSource, routes } from './curriculum'
import { drawRadar } from './radar'
import type { ControlKey, DriveFrame, Mission, Progress } from './types'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-900.css'
import './driving.css'

interface DriveActions {
  start(mission: Mission): void
  menu(): void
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
  let stage: 'menu' | 'brief' | 'hud' | 'report' = 'menu'
  let page = 0
  let gapTime = 0
  let lastFrameTime = -1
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
    stage = next
    root.dataset.screen = next
    root.innerHTML = content
    if (next !== 'hud') root.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
  }

  function menu(p: Progress) {
    progress = p
    active = nextMission()
    const route = routes[active]
    const others = missions.map(m => {
      const done = p.completed.includes(m)
      const text = m === 5 ? 'Open city' : `Mission ${m}`
      const state = done ? 'Completed' : unlocked(m) ? 'Available' : `After mission ${m - 1}`
      return `<button type="button" class="rr-route" data-route="${m}" ${unlocked(m) ? '' : 'disabled'}><span>${text}</span><strong>${routes[m].title}</strong><small>${state}</small></button>`
    }).join('')
    surface('menu', `<section class="rr-cover"><div class="rr-menu-panel">
      <div class="rr-location"><i aria-hidden="true"></i>Vice City waterfront</div>
      <h1 class="rr-wordmark" aria-label="Road Rage: India">Road<br>Rage<span>India</span></h1>
      <div class="rr-feature"><p class="rr-meta">${active === 5 ? 'Free roam unlocked' : `Mission ${active} of 4`}</p>
      <h2>${route.title}</h2><p>${route.story}</p>
      ${button('brief', active === 5 ? 'Enter free roam' : 'Start mission', 'rr-primary')}</div>
      <details class="rr-drawer"><summary>Mission list <small>${p.completed.length} / 4</small></summary>${others}</details>
      ${p.completed.length || p.xp || p.cash ? `<p class="rr-wallet">${money(p.cash)} &nbsp;·&nbsp; ${p.xp} XP &nbsp;·&nbsp; ${p.reputation} rep</p>` : ''}
      </div></section>`)
  }

  function launch() {
    actions.start(active)
  }

  function begin(m: Mission) {
    if (!unlocked(m)) return
    active = m
    page = 0
    gapTime = 0
    if (m === 5) launch()
    else brief()
  }

  function brief() {
    const route = routes[active]
    const gap = active === 2 && page === 0
    const papers = active === 4 && page === route.lessons.length
    const count = route.lessons.length + Number(active === 2 || active === 4)
    if (page >= count) {
      launch()
      return
    }
    let content = ''
    if (gap) {
      content = `<div class="rr-gap-art" role="img" aria-label="An auto beside a roadside pole"><div class="rr-pole"></div><div class="rr-mini-auto"><i></i></div></div>
        <h2 data-focus tabindex="-1">Give the auto a head start.</h2>
        <p>Watch it pass the pole. Count three seconds before you reach the same spot.</p>
        ${button('gap', 'Send the auto past the pole', 'rr-primary')}`
    } else if (papers) {
      content = `<h2 data-focus tabindex="-1">Pack the papers.</h2><p>Tap each valid document for the borrowed car.</p>
        <fieldset class="rr-docs"><legend class="rr-sr">Vehicle documents</legend>${documents.map(doc => `<label><input type="checkbox"> ${doc}</label>`).join('')}</fieldset>
        <p class="rr-fineprint">Issued digital records in DigiLocker or mParivahan are accepted. <a href="${documentsSource}" target="_blank" rel="noopener">Official guidance</a></p>
        <button type="button" class="rr-primary" data-do="launch" disabled>Drive to the checkpoint</button>`
    } else {
      const lesson = route.lessons[page - Number(active === 2)]
      content = `<div class="rr-lesson-art" role="img" aria-label="${lesson.description}">${lesson.art}</div>
        <h2 data-focus tabindex="-1">${lesson.question}</h2>
        <div class="rr-answers">${lesson.choices.map((answer, i) => button(`answer-${i}`, answer, 'rr-choice')).join('')}</div>`
    }
    surface('brief', `<section class="rr-cover rr-brief-cover"><div class="rr-brief-panel">
      <header class="rr-brief-head">${button('menu', '‹ Missions', 'rr-text')}<span>${page + 1} / ${count}</span></header>
      <p class="rr-meta">${route.activity}</p>${content}<p data-status role="status" class="rr-response"></p>
      </div></section>`)
  }

  function answer(index: number, el: HTMLButtonElement) {
    const route = routes[active]
    const lesson = route.lessons[page - Number(active === 2)]
    if (!lesson) return
    if (index === lesson.answer) {
      page++
      brief()
    } else {
      el.disabled = true
      root.querySelector<HTMLElement>('[data-status]')!.textContent = lesson.hint
      root.querySelector<HTMLButtonElement>('.rr-choice:not(:disabled)')?.focus({ preventScroll: true })
    }
  }

  function gap(el: HTMLButtonElement) {
    const status = root.querySelector<HTMLElement>('[data-status]')!
    if (!gapTime) {
      gapTime = performance.now()
      root.querySelector('.rr-gap-art')?.classList.add('rr-gap-going')
      el.textContent = 'I’ve reached the pole'
      status.textContent = 'One thousand one…'
      return
    }
    const seconds = (performance.now() - gapTime) / 1000
    if (seconds >= 3) {
      page++
      brief()
    } else {
      gapTime = 0
      root.querySelector('.rr-gap-art')?.classList.remove('rr-gap-going')
      el.textContent = 'Try the gap again'
      status.textContent = `Only ${seconds.toFixed(1)} s. Leave three full seconds on a dry road. Allow more in rain.`
    }
  }

  function touch(key: ControlKey, name: string, label = name) {
    return `<button type="button" aria-label="${name}" data-control="${key}">${label}</button>`
  }

  function buildHud(frame: DriveFrame) {
    active = frame.mission
    const aux = touch('lights', 'Headlights', 'Lights') + touch('indicator', 'Left indicator', 'Signal') +
      touch('horn', 'Horn') + touch('interact', 'Interact', 'Use')
    surface('hud', `<div class="rr-drive">
      <div class="rr-order"><p class="rr-meta">${routes[active].title}</p><strong data-value="objective"></strong><span data-value="target"></span></div>
      ${button('menu', 'Pause', 'rr-hud-menu')}
      <div class="rr-message" role="status" data-value="feedback"></div>
      <div class="rr-navi"><div class="rr-compass"><canvas width="160" height="160" aria-label="Street map, north up"></canvas><span>N</span></div>
      <div class="rr-speed"><b data-value="speed">0</b> km/h</div></div>
      <div class="rr-condition">${meter('health', 'Health')}${meter('damage', 'Damage')}${active === 3 ? meter('friendHealth', 'Friend') : ''}
      <span data-value="alert"></span><span data-value="state"></span></div>
      <details class="rr-keys"><summary>Controls</summary><div><b>W / ↑</b> Gas <b>S / ↓</b> Brake · press again to reverse <b>A D / ← →</b> Steer <b>Q</b> Left indicator <b>L</b> Headlights <b>H</b> Horn <b>E</b> Interact <b>M</b> Mute <b>Esc</b> Pause</div></details>
      <div class="rr-touch"><div class="rr-steer">${touch('left', 'Steer left', '◀')}${touch('right', 'Steer right', '▶')}</div><div class="rr-aux">${aux}</div><div class="rr-pedals">${touch('brake', 'Brake or reverse', 'Brake')}${touch('gas', 'Accelerate', 'Gas')}</div></div>
      </div>`)
    hudNodes = Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-value]')).map(node => [node.dataset.value!, node]))
    lastFrameTime = -1
  }

  function setText(key: string, value: string) {
    if (hudNodes[key].textContent !== value) hudNodes[key].textContent = value
  }

  function hud(frame: DriveFrame) {
    if (stage !== 'hud' || active !== frame.mission) buildHud(frame)
    if (frame.time >= lastFrameTime && frame.time - lastFrameTime < 0.08) return
    lastFrameTime = frame.time
    setText('speed', String(Math.round(Math.abs(frame.speed) * 3.6)))
    setText('objective', frame.objective)
    const distance = Math.round(Math.hypot(frame.target.x - frame.x, frame.target.d - frame.d))
    setText('target', frame.target.label ? `${frame.target.label} · ${distance} m` : '')
    setText('feedback', frame.feedback)
    setText('alert', frame.alert ? `Police alert ${frame.alert}` : '')
    setText('state', [frame.indicator && '◀ Signal', frame.lights && 'Lights on'].filter(Boolean).join(' · '))
    for (const key of ['health', 'damage', 'friendHealth'] as const) {
      if (hudNodes[key]) (hudNodes[key] as HTMLProgressElement).value = frame[key]
    }
    drawRadar(root.querySelector('canvas')!, frame)
  }

  function report(frame: DriveFrame, p: Progress, payout: number) {
    progress = p
    active = frame.mission
    const passed = frame.status === 'passed'
    const route = routes[active]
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
      <div class="rr-report-actions">${button(passed ? 'next' : 'retry', passed ? (active === 4 ? 'Enter free roam' : 'Next mission') : 'Retry drive', 'rr-primary')}${button('menu', 'Mission list', 'rr-text')}</div>
    </div></section>`)
    root.querySelector('[data-reason]')!.textContent = frame.feedback
  }

  root.addEventListener('click', event => {
    const el = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!el || el.disabled) return
    if (el.dataset.route) return begin(Number(el.dataset.route) as Mission)
    const action = el.dataset.do
    if (action?.startsWith('answer-')) return answer(Number(action.slice(7)), el)
    switch (action) {
      case 'brief': return begin(active)
      case 'gap': return gap(el)
      case 'launch': case 'retry': return launch()
      case 'menu': return actions.menu()
      case 'next': return begin(Math.min(5, active + 1) as Mission)
    }
    if (el.dataset.control && event.detail === 0) {
      const key = el.dataset.control as ControlKey
      actions.control(key, true)
      actions.control(key, false)
    }
  }, options)
  root.addEventListener('change', () => {
    const launchButton = root.querySelector<HTMLButtonElement>('[data-do="launch"]')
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
  return { menu, hud, report, dispose }
}
