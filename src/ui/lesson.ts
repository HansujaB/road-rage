import type { StoryView } from '../game-view'
import { boardingBands } from '../sim'

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const button = (label: string, action: string, kind = 'secondary', disabled = false) => `<button class="${kind}" data-action="${action}" data-focus="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
const dots = (count: number, className: string) => Array.from({length:count}, () => `<i class="${className}"></i>`).join('')
const pipeline = (active: number) => `<div class="signal-path" aria-label="Scanner sends a request to the gate book, then receives a reply"><span class="${active >= 1 ? 'active' : ''}"><b>1</b> Scanner<br><small>Send request</small></span><span class="path-arrow">→</span><span class="${active >= 2 ? 'active' : ''}"><b>2</b> Gate book<br><small>Record admission</small></span><span class="path-arrow">→</span><span class="${active >= 3 ? 'active' : ''}"><b>3</b> Reply<br><small>Confirm to scanner</small></span></div>`

export function lesson(v: StoryView): { title: string; kicker: string; inner: string } | null {
  if (v.panel === 'practice') {
    const p = v.practice
    const messages = [
      ['Six riders, five seats', 'Send the riders to stand A and see who gets a seat.'],
      ['One rider is still waiting', 'Five seats served five riders. Move the extra rider to stand B.'],
      ['One rider moved to B', 'Dispatch again to give that rider a seat.'],
      ['Everyone has a seat', 'Stand B had spare capacity. Use both stands for the next rush.']
    ]
    const [goal, hint] = messages[Math.min(v.tick,3)]
    const actions = [button('Send next wave','dispatch','primary'), button('Move one rider to B','moveRider','primary'), button('Send next wave','dispatch','primary'), button('Continue','continue','primary')]
    const waitingA = v.queueA
    const waitingB = v.queueB
    const boardedA = p.boardedA
    const boardedB = p.boardedB
    return { title: 'A little practice', kicker: 'THE SWITCHBOX / GUIDED PRACTICE', inner: `<div class="lesson-goal"><strong>${goal}</strong><p>${hint}</p>${v.tick === 3 ? `<p>${esc(v.feedback)}</p>` : ''}</div><div class="stand-demo" aria-label="Stand A: ${p.seatsA} seats, ${waitingA} riders waiting, ${boardedA} boarded"><span>□ STAND A</span><div class="seat-row" aria-hidden="true">${dots(p.seatsA,'seat')}</div><small>${p.seatsA} seats</small><div class="rider-row" aria-hidden="true">${dots(waitingA,'rider waiting')}${dots(p.boardedA,'rider boarded')}</div><small>${waitingA} waiting · ${boardedA} boarded this dispatch</small></div><div class="stand-demo" aria-label="Stand B: ${p.seatsB} seats, ${waitingB} riders waiting, ${boardedB} boarded"><span>⌒ STAND B</span><div class="seat-row" aria-hidden="true">${dots(p.seatsB,'seat')}</div><small>${p.seatsB} seats</small><div class="rider-row" aria-hidden="true">${dots(waitingB,'rider waiting')}${dots(p.boardedB,'rider boarded')}</div><small>${waitingB} waiting · ${boardedB} boarded this dispatch</small></div><div class="sheet-actions">${actions[Math.min(v.tick,3)]}</div>` }
  }
  if (v.panel === 'routing') return { title:'Split the fare', kicker:'THE SWITCHBOX / FRESH RUSH', inner:`<div class="lesson-goal"><strong>Clear both queues</strong><p>12 riders arrive each wave. A already has four waiting; it needs a spare seat to catch up.</p>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div><div class="metric"><span>□ STAND A</span><strong>${v.queueA}</strong><small>waiting · 5 seats/wave</small></div><div class="metric"><span>⌒ STAND B</span><strong>${v.queueB}</strong><small>waiting · 9 seats/wave</small></div><div class="split-control"><label for="split">Riders per wave <strong data-split-value>${v.splitA} / ${12-v.splitA}</strong></label><input id="split" data-focus="split" type="range" min="0" max="12" value="${v.splitA}" ${v.busy || v.canRewind?'disabled':''}><div><span>□ A</span><span>B ⌒</span></div></div><div class="sheet-actions">${v.canRewind ? button('Rewind dispatch','rewind') : ''}${button(v.busy ? `Dispatching · ${v.tick}/4` : 'Send next wave','dispatch','primary',v.busy || v.canRewind)}</div>` }
  if (v.panel === 'trace') {
    const goals = ['Send one boarding request.', 'The request reached the gate. Record the admission.', 'The gate opened once. Send the reply back.', 'The reply disappeared. Check the gate book.', 'The retry opened the gate twice for one passenger.']
    const action = v.tick < 3 ? button(['Send request','Record admission','Send reply'][v.tick], 'advanceTrace', 'primary') : v.tick === 3 && !v.bookChecked ? button('Check gate book','inspect','primary') : v.tick === 3 ? button('Show retry','advanceTrace','primary') : button('Continue to scanner','continue','primary')
    return {title:'Follow the signal',kicker:'PIER SCANNER / INSPECTION',inner:`<div class="lesson-goal"><strong>One wristband, two gate openings</strong><p>${goals[Math.min(v.tick,4)]}</p>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div>${pipeline(v.tick)}${v.bookChecked ? `<div class="gate-book"><b>GATE BOOK / ${esc(v.band)}</b>${v.bookEntries.length ? v.bookEntries.map(e=>`<p>${esc(e.band)} · ${esc(e.key)}<br>${esc(e.receiptId || 'No receipt filed')}</p>`).join('') : '<p>No entry for this band.</p>'}</div>` : ''}<ol class="trace-list">${v.trace.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><div class="sheet-actions">${action}</div>`}
  }
  if (v.panel === 'scanner') {
    const initial = v.crossing === 'ready' && v.band === boardingBands[0]
    const missing = v.crossing === 'missing'
    const locked = !initial
    const goal = v.crossing === 'failed' ? 'The gate opened twice. Reset and change the settings.' : missing ? v.bookChecked ? (v.bookEntries.length ? (v.stamp === 'boarding' && v.fileReceipt ? 'The book has a receipt. Resend to request the same result.' : 'The book already records an admission. Resend to test these settings.') : 'The book has no entry. What will the gate do when you resend?') : 'The reply light is dark. Check the book before deciding what to do.' : initial ? 'Which number stays the same on a retry? Choose a stamp and whether to file a receipt.' : 'Send the next passenger’s request.'
    const settings = initial ? `<div class="setting-group"><span>STAMP EACH REQUEST WITH</span><div class="choice-row">${button('New transmission number','stamp-transmission',v.stamp==='transmission'?'choice selected':'choice',locked)}${button('Boarding number','stamp-boarding',v.stamp==='boarding'?'choice selected':'choice',locked)}</div><label class="check"><input type="checkbox" data-action="receipt" data-focus="receipt" ${v.fileReceipt?'checked':''}> File receipt on admission</label></div>` : ''
    const book = v.bookChecked ? `<div class="gate-book"><b>GATE BOOK / ${esc(v.band)}</b>${v.bookEntries.length ? v.bookEntries.map(e=>`<p>${esc(e.band)} · ${esc(e.key)}<br>${esc(e.receiptId || 'No receipt filed')}</p>`).join('') : '<p>No entry for this band.</p>'}</div>` : ''
    const action = v.crossing === 'failed' ? button('Reset test','reset','primary') : missing ? v.bookChecked ? button('Resend','resend','primary') : button('Inspect','inspect','primary') : button('Run crossing','send','primary',v.busy)
    return {title:'Repair the crossing',kicker:'PIER SCANNER / TEST BENCH',inner:`<div class="lesson-goal"><strong>${esc(goal)}</strong>${v.feedback ? `<p class="feedback">${esc(v.feedback)}</p>` : ''}</div>${pipeline(missing ? 2 : v.crossing === 'ready' ? 0 : 3)}${settings}<div class="metric"><span>ADMISSIONS</span><strong>${v.admissions}</strong><small>${esc(v.band)}</small></div>${book}<ol class="trace-list scanner-trace">${v.trace.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><div class="scanner-actions">${action}</div>`}
  }
  return null
}
