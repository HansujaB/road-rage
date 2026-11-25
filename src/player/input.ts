import './input.css'

type ScreenPoint = { x: number; y: number }
type InputHandlers = {
  orbit(dx: number, dy: number): void
  zoom(delta: number): void
  jump(): void
  use(): void
  pause(): void
}

const stickRadius = 52
const stickDeadZone = 0.12
const movementKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'shift'])
const position = (event: PointerEvent): ScreenPoint => ({ x: event.clientX, y: event.clientY })
const distance = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y)

export function createInput(canvas: HTMLCanvasElement, handlers: InputHandlers) {
  const doc = canvas.ownerDocument
  const win = doc.defaultView!
  const keys = new Set<string>()
  const lookPointers = new Map<number, ScreenPoint>()
  const parent = canvas.parentElement
  const stick = doc.createElement('div')
  const knob = doc.createElement('div')
  stick.className = 'game-thumbstick'
  stick.setAttribute('aria-hidden', 'true')
  stick.hidden = true
  stick.append(knob)
  parent?.append(stick)

  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0
  if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label', 'Vice City waterfront gameplay')

  let enabled = false
  let movePointer: number | null = null
  let stickOrigin = { x: 0, y: 0 }
  let touchMove = { x: 0, y: 0, run: false }
  let mousePointer: number | null = null
  let mousePosition = { x: 0, y: 0 }
  const previousTouchAction = canvas.style.touchAction

  function release(pointerId: number) {
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
  }

  function clearStick() {
    movePointer = null
    touchMove = { x: 0, y: 0, run: false }
    stick.hidden = true
  }

  function clear() {
    const captured = Array.from(lookPointers.keys())
    if (movePointer !== null) captured.push(movePointer)
    if (mousePointer !== null) captured.push(mousePointer)
    keys.clear()
    lookPointers.clear()
    clearStick()
    mousePointer = null
    for (const pointerId of captured) release(pointerId)
  }

  function keydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    if (event.defaultPrevented) return
    if (key === 'escape' && !event.repeat) {
      event.preventDefault()
      handlers.pause()
      return
    }
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as Element | null
    if (target?.closest?.('input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"])')) return
    if (movementKeys.has(key)) {
      event.preventDefault()
      keys.add(key)
    } else if (key === ' ') {
      event.preventDefault()
      if (!event.repeat && !keys.has(key)) handlers.jump()
      keys.add(key)
    } else if (key === 'e' && !event.repeat) {
      event.preventDefault()
      handlers.use()
    }
  }

  function keyup(event: KeyboardEvent) { keys.delete(event.key.toLowerCase()) }

  function pointerdown(event: PointerEvent) {
    if (!enabled) return
    if (event.pointerType === 'touch') {
      const bounds = canvas.getBoundingClientRect()
      const point = position(event)
      if (movePointer === null && point.x < bounds.left + bounds.width / 2) {
        movePointer = event.pointerId
        stickOrigin = point
        const parentBounds = parent?.getBoundingClientRect() ?? bounds
        stick.style.left = `${point.x - parentBounds.left}px`
        stick.style.top = `${point.y - parentBounds.top}px`
        knob.style.transform = ''
        stick.hidden = false
      } else {
        if (lookPointers.size >= 2) return
        lookPointers.set(event.pointerId, point)
      }
    } else {
      if (event.button !== 2) return
      mousePointer = event.pointerId
      mousePosition = position(event)
    }
    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
  }

  function pointermove(event: PointerEvent) {
    if (!enabled) return
    const point = position(event)
    if (event.pointerId === mousePointer) {
      if (!(event.buttons & 2)) {
        pointerend(event)
        return
      }
      handlers.orbit(point.x - mousePosition.x, point.y - mousePosition.y)
      mousePosition = point
    } else if (event.pointerId === movePointer) {
      const dx = (point.x - stickOrigin.x) / stickRadius
      const dy = (point.y - stickOrigin.y) / stickRadius
      const magnitude = Math.hypot(dx, dy)
      const limited = Math.min(magnitude, 1)
      const scale = magnitude > stickDeadZone ? (limited - stickDeadZone) / (1 - stickDeadZone) / magnitude : 0
      touchMove = { x: dx * scale, y: -dy * scale, run: limited >= 0.94 }
      const knobScale = stickRadius / Math.max(1, magnitude)
      knob.style.transform = `translate(${dx * knobScale}px, ${dy * knobScale}px)`
    } else {
      const previous = lookPointers.get(event.pointerId)
      if (!previous) return
      lookPointers.set(event.pointerId, point)
      if (lookPointers.size === 2) {
        const other = Array.from(lookPointers.entries()).find(([id]) => id !== event.pointerId)![1]
        handlers.zoom((distance(previous, other) - distance(point, other)) * 0.027)
      } else {
        handlers.orbit(point.x - previous.x, point.y - previous.y)
      }
    }
    event.preventDefault()
  }

  function pointerend(event: PointerEvent) {
    if (event.pointerId === movePointer) clearStick()
    if (event.pointerId === mousePointer) mousePointer = null
    lookPointers.delete(event.pointerId)
    release(event.pointerId)
  }

  function wheel(event: WheelEvent) {
    if (!enabled) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1
    handlers.zoom(event.deltaY * unit * 0.008)
  }

  const contextmenu = (event: MouseEvent) => { if (enabled) event.preventDefault() }
  const visibilitychange = () => { if (doc.hidden) clear() }
  const listeners = new AbortController()
  const { signal } = listeners
  win.addEventListener('keydown', keydown, { signal })
  win.addEventListener('keyup', keyup, { signal })
  win.addEventListener('blur', clear, { signal })
  doc.addEventListener('visibilitychange', visibilitychange, { signal })
  canvas.addEventListener('blur', clear, { signal })
  canvas.addEventListener('pointerdown', pointerdown, { signal })
  canvas.addEventListener('pointermove', pointermove, { signal })
  canvas.addEventListener('pointerup', pointerend, { signal })
  canvas.addEventListener('pointercancel', clear, { signal })
  canvas.addEventListener('lostpointercapture', pointerend, { signal })
  canvas.addEventListener('contextmenu', contextmenu, { signal })
  canvas.addEventListener('wheel', wheel, { passive: false, signal })

  return {
    sample() {
      if (movePointer !== null) return touchMove
      const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
      const y = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'))
      const magnitude = Math.max(1, Math.hypot(x, y))
      return { x: x / magnitude, y: y / magnitude, run: keys.has('shift') }
    },
    setEnabled(active: boolean) {
      enabled = active
      clear()
      canvas.style.touchAction = active ? 'none' : previousTouchAction
    },
    dispose() {
      listeners.abort()
      clear()
      canvas.style.touchAction = previousTouchAction
      stick.remove()
    }
  }
}

