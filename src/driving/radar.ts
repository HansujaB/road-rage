import type { DriveFrame, RoadPoint } from './types'

/** Fixed north-up street map. Off-screen destinations stay visible on the rim. */
export function drawRadar(canvas: HTMLCanvasElement, frame: DriveFrame, route: readonly RoadPoint[]) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const center = size / 2
  const scale = size / 205
  const px = (x: number) => center + (x - frame.x) * scale
  const py = (d: number) => center - (d - frame.d) * scale
  ctx.clearRect(0, 0, size, size)
  ctx.fillStyle = '#2a504f'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#5b6862'
  for (const x of [-36, 0, 36]) ctx.fillRect(px(x - 9), 0, 18 * scale, size)
  const first = Math.floor((frame.d - 115) / 60) * 60
  for (let d = first; d <= frame.d + 115; d += 60) ctx.fillRect(0, py(d + 9), size, 18 * scale)
  ctx.strokeStyle = '#9caaa033'
  ctx.lineWidth = 1
  for (const x of [-36, 0, 36]) {
    ctx.beginPath()
    ctx.moveTo(px(x), 0)
    ctx.lineTo(px(x), size)
    ctx.stroke()
  }
  if (route.length > 1) {
    ctx.beginPath()
    ctx.moveTo(px(route[0].x), py(route[0].d))
    for (const step of route.slice(1)) ctx.lineTo(px(step.x), py(step.d))
    ctx.strokeStyle = '#83e5d8'
    ctx.lineWidth = 3.5
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
  ctx.fillStyle = '#dfd7b9'
  for (const actor of frame.actors) {
    ctx.beginPath()
    ctx.arc(px(actor.x), py(actor.d), 2.1, 0, 2 * Math.PI)
    ctx.fill()
  }
  let dx = px(frame.target.x) - center
  let dy = py(frame.target.d) - center
  const distance = Math.hypot(dx, dy)
  const radius = center - 13
  if (distance > radius) {
    dx *= radius / distance
    dy *= radius / distance
  }
  ctx.save()
  ctx.translate(center + dx, center + dy)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = '#ffd064'
  ctx.strokeStyle = '#253b41'
  ctx.lineWidth = 2
  ctx.fillRect(-5, -5, 10, 10)
  ctx.strokeRect(-5, -5, 10, 10)
  ctx.restore()
  ctx.save()
  ctx.translate(center, center)
  ctx.rotate(frame.heading)
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(8, 9)
  ctx.lineTo(0, 6)
  ctx.lineTo(-8, 9)
  ctx.closePath()
  ctx.fillStyle = '#fff5d9'
  ctx.strokeStyle = '#1c383d'
  ctx.lineWidth = 2
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
