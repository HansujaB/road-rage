import { SAVE_VERSION, type Lead, type Point } from './contracts'

const key = 'last-exit-fm.shift.v1'
interface Save {
  version: number
  lead: Lead
  story?: unknown
  position?: Point
  sound: boolean
  reducedMotion: boolean
}

export function openSave() {
  const data: Save = {
    version: SAVE_VERSION, lead: 'lucia', sound: true,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  try {
    // Preserve open ledger transactions from the original waterfront build.
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null',
      (_property, value: unknown) => value === 'INEZ-01' ? 'LUCIA-01' : value)
    if (saved?.version === SAVE_VERSION) {
      data.story = saved.story
      data.lead = saved.lead === 'lucia' || saved.lead === 'jason'
        ? saved.lead : saved.story ? 'jason' : 'lucia'
      if (typeof saved.sound === 'boolean') data.sound = saved.sound
      if (typeof saved.reducedMotion === 'boolean') data.reducedMotion = saved.reducedMotion
      if (Number.isFinite(saved.position?.x) && Number.isFinite(saved.position?.z)) {
        data.position = { x: saved.position.x, z: saved.position.z }
      }
    }
  } catch { /* A private or full browser store still permits a local shift. */ }
  return {
    data,
    write() {
      try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* Continue in memory. */ }
    }
  }
}
