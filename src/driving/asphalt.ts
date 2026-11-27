import * as T from 'three'
import { lastDistrictJunction } from './routes'

// World-space UVs keep the aggregate and tar seams fixed to the road through turns.
export function makeAsphalt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  let seed = 8257
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pixels = ctx.createImageData(512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grit = Math.round(175 + 80 * random())
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = grit
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 950; i++) {
    ctx.fillStyle = i % 3 ? 'rgba(54,54,54,.29)' : 'rgba(255,255,255,.58)'
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 2)
  }
  ctx.strokeStyle = 'rgba(62,62,62,.45)'
  ctx.lineWidth = 1.8
  for (let i = 0; i < 9; i++) {
    let x = 60 + random() * 335, y = 20 + random() * 435
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let j = 0; j < 5; j++) {
      x += 5 + random() * 12
      y += random() * 10 - 5
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace

  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  function pave(left: number, right: number, start: number, end: number) {
    const first = positions.length / 3
    for (const [x, d] of [[left, start], [right, start], [right, end], [left, end]]) {
      positions.push(x, -.01, -d)
      uv.push(x / 9, d / 9)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  for (const x of [-36, 0, 36]) pave(x - 9, x + 9, -22, lastDistrictJunction + 16)
  for (let d = 0; d <= lastDistrictJunction; d += 60) {
    pave(-27, -9, d - 9, d + 9)
    pave(9, 27, d - 9, d + 9)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const surface = new T.MeshStandardMaterial({ color: '#424e59', map, roughness: .95 })
  surface.addEventListener('dispose', () => map.dispose())
  return new T.Mesh(geo, surface)
}
