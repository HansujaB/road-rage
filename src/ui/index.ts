import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import './cast-picker.css'
import { castPicker } from './cast-picker'
import type { GameScreen, UICommand } from '../game-view'
import { boardingBands } from '../sim'

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const button = (label: string, action: string, kind = '', disabled = false) => `<button class="${kind}" data-action="${action}" data-focus="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
const mark = `<div class="station-mark" aria-label="Last Exit FM"><span class="mark-disc"><i></i></span><span>LAST EXIT<small>FM / VICE CITY</small></span></div>`

export function createUI(hud: HTMLElement, command: (cmd: UICommand) => void) {
  let state: GameScreen
  let controlsOpen = false
  let collapsed = false
  let lastPanel = ''
  let dragPointer: number | null = null
  const render = (next: GameScreen) => {
    state = next
    const panel = next.story.panel || ''
    const openedPanel = Boolean(panel && panel !== lastPanel)
    if (panel !== lastPanel) {
      collapsed = false
      dragPointer = null
      lastPanel = panel
    }
    // Keep the native range element alive throughout a drag.
    if (dragPointer !== null && panel === 'routing') {
      const val = hud.querySelector<HTMLElement>('[data-split-value]')
      if (val) val.textContent = `${next.story.splitA} / ${12-next.story.splitA}`
      return
    }
    const focused = document.activeElement instanceof HTMLElement && hud.contains(document.activeElement) ? document.activeElement.dataset.focus : undefined
    const scroll = hud.querySelector<HTMLElement>('.sheet-body')?.scrollTop || 0
    hud.innerHTML = content(next)
    const body = hud.querySelector<HTMLElement>('.sheet-body'); if (body) body.scrollTop = scroll
    if (openedPanel) hud.querySelector<HTMLElement>('.equipment h2')?.focus({preventScroll:true})
    else if (focused) hud.querySelector<HTMLElement>(`[data-focus="${focused}"]`)?.focus({preventScroll:true})
  }
  const content = (s: GameScreen): string => {
    if (s.screen === 'loading' || s.screen === 'unsupported') return `<div class="cover loading">${mark}<div class="load-copy"><span>${s.screen === 'loading' ? 'TUNING IN TO VICE CITY' : 'SIGNAL UNAVAILABLE'}</span><h1>${s.screen === 'loading' ? 'The waterfront is waking up.' : 'Couldn’t open the waterfront.'}</h1><p>${s.screen === 'loading' ? `${s.progress}% loaded` : esc(s.title)}</p>${s.screen === 'loading' ? `<div class="progress"><i style="width:${s.progress}%"></i></div>` : ''}</div></div>`
    if (s.screen === 'start') return `<div class="cover title-cover"><div class="title-inner">${mark}<div class="title-copy"><div class="station-line"><span>ON AIR</span> 107.8 <b>◆</b> THE NIGHT SHIFT</div><h1>THE LAST<br><em>BOAT</em></h1><p class="premise">The festival is over. The last ferry is waiting. Get Vice City’s cab lines moving so ${s.lead === 'lucia' ? 'Jason' : 'Lucia'} and the instruments make the crossing.</p>${castPicker(s.lead)}${button(s.resumed ? 'Continue shift' : 'Start shift','start','primary start-button')}<div class="title-settings">${button(s.sound ? '◖)) Sound on' : '◖ Sound off','sound','text-button')}<button class="text-button controls-toggle" data-action="controls" data-focus="controls" aria-expanded="${controlsOpen}" aria-controls="title-controls">${controlsOpen ? 'Hide controls' : 'Controls'}</button></div>${controlsOpen ? `<div id="title-controls" class="title-controls" aria-label="Controls">${s.touch ? '<span><b>Move</b> Left thumbstick</span><span><b>Look</b> Drag right side</span><span><b>Zoom</b> Pinch with two fingers</span><span><b>Act</b> Tap Jump or Use</span>' : '<span><b>Move</b> WASD / arrows</span><span><b>Look</b> Right mouse + drag</span><span><b>Zoom</b> Mouse wheel</span><span><b>Act</b> Space to jump · E to use</span>'}</div>` : ''}</div><div class="title-footer"><span>VICE CITY, LEONIDA / COMMUNITY RADIO</span></div></div></div>`
    if (s.screen === 'pause') return `<div class="modal-backdrop"><section class="pause-card" aria-label="Paused">${mark}<span class="overline">THE NIGHT SHIFT</span><h1>Take a breath.</h1><p>Vice City will wait for you.</p><div class="pause-actions">${button('Resume shift','resume','primary')}${button(s.sound ? 'Sound on' : 'Sound off','sound','secondary')}${button(s.reducedMotion ? 'Reduced motion on' : 'Reduced motion off','motion','secondary')}${button('Restart checkpoint','restart','secondary')}</div><p class="control-note">WASD / arrows to move · Right drag to look · Space to jump · E to use</p></section></div>`
    const story = s.story
    return `<div class="play-hud"><div class="top-hud"><div class="objective"><span class="objective-tag">ON THE AIR <i></i></span><strong>${esc(story.objective)}</strong><small>${s.touch ? 'Move with the left stick · drag right to look' : 'WASD to move · right drag to look'}</small></div>${button('<span aria-hidden="true">Ⅱ</span><span class="sr-only">Pause</span>','pause','pause-button')}</div>${story.caption ? `<div class="radio-caption" role="status"><span class="radio-icon">◖))</span><div><b>CAL HAMPTON / LAST EXIT FM</b><p>${esc(story.caption)}</p></div></div>` : ''}${s.candidate && !story.panel ? `<div class="use-prompt">${button(`<kbd>${s.touch ? 'USE' : 'E'}</kbd> ${s.candidate === 'splitBox' ? 'Inspect switchbox' : 'Inspect scanner'}`,'interact','use-button')}</div>` : ''}${s.touch && !story.panel ? `<div class="touch-actions">${button('JUMP','jump','round-button')}</div>` : ''}${story.panel ? sheet(s) : ''}</div>`
  }
  const sheet = (s: GameScreen): string => {
    const v = s.story
    let title = '', kicker = '', inner = ''
    if (v.panel === 'practice') {
      const tick = v.tick
      title = 'A little practice'; kicker = 'THE SWITCHBOX / SAMPLE SHIFT'
      inner = `<div class="sheet-intro"><p>Cal has a sample shift queued up. Watch how the two stands handle an even split.</p><div class="tick-track" aria-label="Practice tick ${tick} of 4">${[1,2,3,4].map(n=>`<i class="${tick>=n?'lit':''}"></i>`).join('')}</div><small>${v.busy ? 'Playing sample shift…' : 'Sample complete'}</small></div><div class="metric"><span>ARRIVALS / MIN</span><strong>12</strong><small>6 to each stand</small></div><div class="metric"><span>STAND A</span><strong>${v.queueA}</strong><small>waiting · capacity 8</small></div><div class="metric"><span>STAND B</span><strong>${v.queueB}</strong><small>waiting · capacity 8</small></div><div class="sheet-actions">${button('Continue','continue','primary',v.busy)}</div>`
    } else if (v.panel === 'routing') {
      title = 'Split the fare'; kicker = 'THE SWITCHBOX / FRESH RUSH'
      inner = `<div class="sheet-intro"><p>12 riders arrive each minute. Share them between the stands so neither queue grows.</p>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div><div class="metric"><span>□ STAND A</span><strong>${v.queueA}</strong><small>waiting · capacity 5/min</small></div><div class="metric"><span>⌒ STAND B</span><strong>${v.queueB}</strong><small>waiting · capacity 9/min</small></div><div class="split-control"><label for="split">Riders per minute <strong data-split-value>${v.splitA} / ${12-v.splitA}</strong></label><input id="split" data-focus="split" type="range" min="0" max="12" value="${v.splitA}" ${v.busy || v.canRewind?'disabled':''}><div><span>□ A</span><span>B ⌒</span></div></div><div class="sheet-actions">${v.canRewind ? button('Rewind dispatch','rewind','secondary') : ''}${button(v.busy ? `Dispatching · ${v.tick}/4` : 'Send next wave','dispatch','primary',v.busy || v.canRewind)}</div>`
    } else if (v.panel === 'taxiReceipt') {
      title = 'Dispatch receipt'; kicker = 'LAST EXIT FM / SHIFT NOTES'
      inner = `<div class="receipt-copy"><p>${esc(v.taxiReceipt || v.feedback)}</p><p><b>Load balancing</b> means sending work where there is capacity to handle it.</p></div><div class="sheet-actions">${button('Replay dispatch','replayTaxi','secondary')}${button('Continue to the pier','continue','primary')}</div>`
    } else if (v.panel === 'trace') {
      title = 'Follow the signal'; kicker = 'PIER SCANNER / INSPECTION'
      inner = `<div class="sheet-intro"><p>One wristband, two admissions. Follow the paper trail to see what happened.</p>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div><ol class="trace-list">${v.trace.map(t=>`<li>${esc(t)}</li>`).join('') || '<li>The gate tally reads two.</li>'}</ol><div class="sheet-actions">${button('Inspect trace','inspect','secondary',v.busy)}${button('Continue to scanner','continue','primary',v.busy)}</div>`
    } else if (v.panel === 'scanner') {
      title = 'Repair the crossing'; kicker = 'PIER SCANNER / TEST BENCH'
      inner = `<div class="sheet-intro"><p>Choose what the scanner stamps, then test the crossing.</p>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div><div class="setting-group"><span>STAMP EACH REQUEST WITH</span><div class="choice-row">${button('New transmission number','stamp-transmission',v.stamp==='transmission'?'choice selected':'choice',v.crossing !== 'ready' || v.band !== boardingBands[0])}${button('Boarding number','stamp-boarding',v.stamp==='boarding'?'choice selected':'choice',v.crossing !== 'ready' || v.band !== boardingBands[0])}</div><label class="check"><input type="checkbox" data-action="receipt" data-focus="receipt" ${v.crossing !== 'ready' || v.band !== boardingBands[0] ? 'disabled' : ''} ${v.fileReceipt?'checked':''}> File receipt on admission</label></div><div class="metric"><span>ADMISSIONS</span><strong>${v.admissions}</strong><small>${esc(v.band)}</small></div><ol class="trace-list scanner-trace">${v.trace.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><div class="scanner-actions">${button('Run crossing','send','primary',v.busy || v.crossing !== 'ready')}${button('Resend','resend','secondary',v.busy || v.crossing !== 'missing')}${button('Wait','wait','secondary',v.busy || v.crossing !== 'missing')}${button('Inspect','inspect','secondary',v.busy)}${button('Reset test','reset','secondary',v.busy)}</div>`
    } else {
      title = 'Your shift, in receipts'; kicker = 'LAST EXIT FM / END OF SHIFT'
      inner = `<div class="receipt-copy"><p>${esc(v.taxiReceipt)}</p><p>${esc(v.scannerReceipt)}</p><p><b>Idempotency:</b> keeping the boarding number lets the gate recognize a retry. Storing its receipt lets the gate answer again without admitting someone twice.</p></div><div class="sheet-actions">${button('Replay dispatch','replayTaxi','secondary',v.busy)}${button('Replay scanner','replayScanner','secondary',v.busy)}${button('Back to Vice City','close','primary')}</div>`
    }
    return `<section class="equipment ${collapsed?'collapsed':''}" aria-label="${esc(title)}"><div class="sheet-heading"><div><span class="overline">${kicker}</span><h2 tabindex="-1" data-focus="panel-heading">${title}</h2></div><div class="sheet-heading-actions">${button(collapsed?'Expand':'Watch','collapse','sheet-icon')}${button('Back','close','sheet-icon')}</div></div><div class="sheet-body">${inner}</div></section>`
  }
  hud.addEventListener('change', event => {
    const target = event.target
    if (target instanceof HTMLInputElement && target.name === 'shift-lead' &&
        (target.value === 'lucia' || target.value === 'jason')) command({type:'selectLead',lead:target.value})
  })
  hud.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
    if (!target || target.disabled) return
    const action = target.dataset.action!
    if (action === 'controls') { controlsOpen = !controlsOpen; render(state); return }
    if (action === 'collapse') { collapsed = !collapsed; render(state); return }
    if (action === 'stamp-transmission' || action === 'stamp-boarding') { command({type:'stamp',value:action === 'stamp-boarding' ? 'boarding' : 'transmission'}); return }
    command({type: action} as UICommand)
  })
  hud.addEventListener('input', event => {
    const target = event.target as HTMLInputElement
    if (target.id === 'split') command({type:'split',value:Number(target.value)})
    if (target.dataset.action === 'receipt') command({type:'fileReceipt',value:target.checked})
  })
  hud.addEventListener('pointerdown', event => { if ((event.target as HTMLElement).id === 'split') dragPointer = event.pointerId })
  const endDrag = (event: PointerEvent) => {
    if (event.pointerId !== dragPointer) return
    dragPointer = null
    render(state)
  }
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
  window.addEventListener('blur', () => {
    if (dragPointer === null) return
    dragPointer = null
    render(state)
  })
  return { render }
}

