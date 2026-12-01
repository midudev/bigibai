import type { BufferGeometry } from 'three'
import { yieldToMain } from './tasks'
import { Voxels } from './voxels'
import type { DoorSlot } from './world'

// Alto de las figuras verticales y ancho máximo de las apaisadas, en bloques
const HEIGHT = 2.5
const MAX_WIDTH = 3.1
const MAX_DEPTH = 4
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
// Todas las caras leen el mismo texel de la textura de ruido: el color sale de la imagen
const UV_COORD = 0.5 / 16
// Luz de farola que reciben de noche aunque no tengan una cerca
const LIT = 0.5

// La figura de chocolate de cada día, de imagen a relieve de vóxeles: más gruesa en el centro, como el chocolate moldeado
let reader: CanvasRenderingContext2D | null = null

export async function loadFigure(day: number, rows: number) {
  const img = new Image()
  img.src = `/2026/chocolates/mini/${day}.webp`
  await img.decode()
  await yieldToMain()
  const voxel = HEIGHT / rows
  const k = Math.min(rows / img.naturalHeight, MAX_WIDTH / voxel / img.naturalWidth)
  const w = Math.max(1, Math.round(img.naturalWidth * k))
  const h = Math.max(1, Math.round(img.naturalHeight * k))
  const g = (reader ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!)
  g.canvas.width = w
  g.canvas.height = h
  g.drawImage(img, 0, 0, w, h)
  return buildFigure(g.getImageData(0, 0, w, h).data, w, h, voxel)
}

function buildFigure(px: Uint8ClampedArray, w: number, h: number, size: number): BufferGeometry {
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] >= 128

  // Distancia al borde para dar volumen
  const dist = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) dist[y * w + x] = solid(x, y) ? Infinity : 0
  }
  const pass = (x: number, y: number, dx: number, dy: number) => {
    const i = y * w + x
    if (!dist[i]) return
    const at = (nx: number, ny: number) => (nx < 0 || ny < 0 || nx >= w || ny >= h ? 0 : dist[ny * w + nx])
    dist[i] = Math.min(dist[i], at(x - dx, y) + 1, at(x, y - dy) + 1, at(x - dx, y - dy) + 1.4, at(x + dx, y - dy) + 1.4)
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pass(x, y, 1, 1)
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) pass(x, y, -1, -1)
  const depth = (x: number, y: number) =>
    solid(x, y) ? Math.min(MAX_DEPTH, Math.max(1, Math.round(1.4 * Math.sqrt(dist[y * w + x])))) : 0

  const vox = new Voxels()
  const hw = (w * size) / 2
  const emitSide = (
    dx: number, dy: number,
    x0: number, x1: number, y0: number, y1: number,
    za: number, zb: number, hex: number
  ) => {
    if (dx > 0) {
      vox.alignedQuad(x1, y0, zb, x1, y0, za, x1, y1, za, x1, y1, zb, 1, 0, 0, UV_COORD, UV_COORD, hex, 1.45, LIT)
    } else if (dx < 0) {
      vox.alignedQuad(x0, y0, za, x0, y0, zb, x0, y1, zb, x0, y1, za, -1, 0, 0, UV_COORD, UV_COORD, hex, 1.45, LIT)
    } else if (dy < 0) {
      vox.alignedQuad(x0, y1, zb, x1, y1, zb, x1, y1, za, x0, y1, za, 0, 1, 0, UV_COORD, UV_COORD, hex, 1.45, LIT)
    } else {
      vox.alignedQuad(x0, y0, za, x1, y0, za, x1, y0, zb, x0, y0, zb, 0, -1, 0, UV_COORD, UV_COORD, hex, 1.45, LIT)
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = depth(x, y)
      if (!t) continue
      const i = (y * w + x) * 4
      const hex = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]
      const x0 = x * size - hw
      const x1 = x0 + size
      const y0 = (h - 1 - y) * size
      const y1 = y0 + size
      const z = t * size
      vox.alignedQuad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, 0, 0, 1, UV_COORD, UV_COORD, hex, 1.7, LIT)
      vox.alignedQuad(x1, y0, -z, x0, y0, -z, x0, y1, -z, x1, y1, -z, 0, 0, -1, UV_COORD, UV_COORD, hex, 1.55, LIT)
      for (let d = 0; d < 4; d++) {
        const dx = DIRS[d][0]
        const dy = DIRS[d][1]
        const n = depth(x + dx, y + dy)
        if (n >= t) continue
        if (n) {
          emitSide(dx, dy, x0, x1, y0, y1, n * size, z, hex)
          emitSide(dx, dy, x0, x1, y0, y1, -z, -n * size, hex)
        } else {
          emitSide(dx, dy, x0, x1, y0, y1, -z, z, hex)
        }
      }
    }
  }
  return vox.build()
}

// Encima del cartel más alto de la puerta y separada de la fachada para que no la atraviese al girar.
// Si choca con un alero, sube o se aleja lo mínimo
export function figureAnchor(slot: DoorSlot, geo: BufferGeometry, blocked: (x: number, y: number, z: number) => boolean) {
  geo.computeBoundingBox()
  const box = geo.boundingBox!
  const r = Math.max(-box.min.x, box.max.x, box.max.z) + 0.1
  let top = slot.y + slot.h + 1
  for (const sign of slot.signs) if (sign.v[1] > 0) top = Math.max(top, sign.c[1] + sign.v[1])
  const spot = (off: number, lift: number) => ({
    x: slot.cx + slot.nx * (0.75 + r + off),
    y: top + 0.35 + lift,
    z: slot.cz + slot.nz * (0.75 + r + off),
  })
  const clear = ({ x, y, z }: { x: number; y: number; z: number }) => {
    for (let dy = -0.15; dy <= box.max.y + 0.15; dy += 0.25) {
      for (let dx = -r; dx <= r; dx += 0.25) {
        for (let dz = -r; dz <= r; dz += 0.25) {
          if (dx * dx + dz * dz <= r * r && blocked(x + dx, y + dy, z + dz)) return false
        }
      }
    }
    return true
  }
  for (let step = 0; step <= 12; step++) {
    for (const candidate of [spot(0, step * 0.5), spot(step * 0.25, 0)]) if (clear(candidate)) return candidate
  }
  return spot(0, 0)
}
