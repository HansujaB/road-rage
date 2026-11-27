import './page.css'

type Variant = 'before_mission' | 'at_the_sign'
type Counts = {
  starters: number
  firstReached: number
  firstStopped: number
  secondReached: number
  secondStopped: number
}
interface Snapshot {
  updatedAt: string
  groups: Record<Variant, Counts>
  analysis: {
    analyzedAt: string
    winProbability: number | null
    interval: [number, number] | null
  } | null
}

const variants: Variant[] = ['before_mission', 'at_the_sign']
const rows: { key: keyof Counts; label: string; note?: string; rate?: boolean }[] = [
  { key: 'starters', label: 'Unique Mission 1 starters' },
  { key: 'firstReached', label: 'Reached first STOP' },
  { key: 'firstStopped', label: 'Stopped on first approach', note: 'First STOP · 174 m', rate: true },
  { key: 'secondReached', label: 'Reached unprompted STOP' },
  { key: 'secondStopped', label: 'Stopped on first approach', note: 'Unprompted STOP · 534 m', rate: true }
]

const table = document.querySelector<HTMLTableSectionElement>('#counts')!
const status = document.querySelector<HTMLElement>('#status')!
const updated = document.querySelector<HTMLTimeElement>('#updated')!
const analyzed = document.querySelector<HTMLTimeElement>('#analyzed')!
const conclusion = document.querySelector<HTMLElement>('#conclusion')!
const detail = document.querySelector<HTMLElement>('#analysis-detail')!
const number = new Intl.NumberFormat()
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })
const timestamp = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })

// All markup is fixed at startup. API values are written to existing text nodes.
for (const row of rows) {
  const tr = table.insertRow()
  if (row.rate) tr.className = 'stop'
  const th = document.createElement('th')
  th.scope = 'row'
  th.textContent = row.label
  if (row.note) {
    const note = document.createElement('small')
    note.textContent = row.note
    th.append(note)
  }
  tr.append(th)
  for (const variant of variants) {
    const td = tr.insertCell()
    td.id = variant + '-' + row.key
    if (row.rate) {
      td.innerHTML = '<strong>—</strong><span class="bar" aria-hidden="true"><i></i></span><small class="denominator"></small><small class="reached"></small>'
    } else td.textContent = '—'
  }
}

function showTime(element: HTMLTimeElement, iso?: string) {
  if (iso && Number.isFinite(Date.parse(iso))) {
    element.dateTime = iso
    element.textContent = timestamp.format(new Date(iso))
  } else {
    element.removeAttribute('datetime')
    element.textContent = '—'
  }
}

function drawCounts(snapshot: Snapshot) {
  for (const variant of variants) {
    const group = snapshot.groups[variant]
    for (const row of rows) {
      const cell = document.getElementById(variant + '-' + row.key)!
      const count = group[row.key]
      if (!row.rate) {
        cell.textContent = number.format(count)
        continue
      }
      const rate = group.starters ? count / group.starters : 0
      cell.querySelector('strong')!.textContent = group.starters ? percent.format(rate) : '—'
      cell.querySelector<HTMLElement>('.bar i')!.style.width = (100 * rate) + '%'
      cell.querySelector('.denominator')!.textContent = `${number.format(count)} of ${number.format(group.starters)} starters`
      if (row.key === 'secondStopped') {
        cell.querySelector('.reached')!.textContent = group.secondReached
          ? `${percent.format(count / group.secondReached)} of those who reached it` : 'No arrivals yet'
      }
    }
  }
  showTime(updated, snapshot.updatedAt)
  status.textContent = variants.some(variant => snapshot.groups[variant].starters > 0)
    ? '' : 'Waiting for the first Mission 1 starter.'
}

function drawAnalysis(analysis: Snapshot['analysis']) {
  showTime(analyzed, analysis?.analyzedAt)
  conclusion.textContent = 'Too early to call'
  if (!analysis) {
    detail.textContent = 'An official Flagsmith estimate for first-stop success has yet to arrive.'
    return
  }
  const lines: string[] = []
  if (analysis.winProbability !== null) {
    lines.push(`Flagsmith estimates a ${percent.format(analysis.winProbability)} chance that the upfront quiz improves first-stop success.`)
  }
  if (analysis.interval) {
    const [low, high] = analysis.interval
    lines.push(`The credible interval for relative lift runs from ${percent.format(low)} to ${percent.format(high)}.`)
    if (low > 0) conclusion.textContent = 'The interval favors the upfront quiz'
    else if (high < 0) conclusion.textContent = 'The interval favors the roadside quiz'
  }
  detail.textContent = lines.join(' ') || 'Flagsmith is still collecting first-stop outcomes.'
}

let inFlight = false
let timer: number | undefined
async function refresh() {
  if (inFlight || document.hidden) return
  inFlight = true
  try {
    const response = await fetch('/api/results', { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    if (!response.ok) throw new Error('Results unavailable')
    const snapshot: Snapshot = await response.json()
    const validCounts = variants.every(variant => rows.every(row => {
      const value = snapshot.groups?.[variant]?.[row.key]
      return Number.isSafeInteger(value) && value >= 0
    }))
    if (!validCounts || !Number.isFinite(Date.parse(snapshot.updatedAt))) throw new Error('Invalid results')
    drawCounts(snapshot)
    drawAnalysis(snapshot.analysis)
  } catch {
    status.textContent = updated.dateTime
      ? 'Couldn’t refresh. Showing the last available counts. Retrying automatically.'
      : 'Live counts are unavailable. Retrying automatically.'
  } finally {
    inFlight = false
  }
}

function watch() {
  window.clearInterval(timer)
  if (document.hidden) return
  void refresh()
  timer = window.setInterval(refresh, 5_000)
}
document.addEventListener('visibilitychange', watch)
watch()
