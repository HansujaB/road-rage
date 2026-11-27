import type { ControlKey, DriveInput } from './types'

const keyboard: Record<string, ControlKey> = {
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyH: 'horn', KeyL: 'lights', KeyQ: 'indicator', KeyE: 'interact'
}

export function driveControls(active: () => boolean, menu: () => void, useOnFoot: () => void) {
  const held = new Map<string, ControlKey>()
  let lights = false
  let indicator = false
  const listeners = new AbortController()
  const options = { signal: listeners.signal }

  function press(source: string, key: ControlKey, down: boolean) {
    if (!down) { held.delete(source); return }
    if (!active() || held.has(source)) return
    held.set(source, key)
    if (key === 'lights') lights = !lights
    if (key === 'indicator') indicator = !indicator
    if (key === 'interact') useOnFoot()
  }

  window.addEventListener('keydown', event => {
    if (!active() || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.code === 'Escape') { event.preventDefault(); menu(); return }
    const key = keyboard[event.code]
    if (!key) return
    event.preventDefault()
    if (!event.repeat) press(event.code, key, true)
  }, options)
  window.addEventListener('keyup', event => { held.delete(event.code) }, options)
  window.addEventListener('blur', () => held.clear(), options)
  document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear() }, options)

  return {
    touch(key: ControlKey, down: boolean) { press('touch-' + key, key, down) },
    read(): DriveInput {
      const down = new Set(held.values())
      return { throttle: Number(down.has('gas')), brake: Number(down.has('brake')),
        steer: Number(down.has('right')) - Number(down.has('left')), lights, indicator,
        horn: down.has('horn'), interact: down.has('interact') }
    },
    release() { held.clear() },
    reset(saved?: Pick<DriveInput, 'lights' | 'indicator'>) {
      held.clear()
      lights = saved?.lights ?? false
      indicator = saved?.indicator ?? false
    },
    dispose() { listeners.abort(); held.clear() }
  }
}
