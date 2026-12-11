import type { BufferGeometry } from 'three'
import { Voxels } from './voxels'
import type { DoorSlot } from './world'

// Alto de la figura en bloques
const HEIGHT = 2.5
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
// Todas las caras leen el mismo texel de la textura de ruido: el color sale de la imagen
const UV_COORD = 0.5 / 16
// Luz de farola que reciben de noche aunque no tengan una cerca
const LIT = 0.5

// scripts/figures.py calcula tamaño, color y relieve. El bit alto marca tramos transparentes.
export function* buildFigures(data: Uint8Array, rows: number) {
  let offset = 0
  while (offset < data.length) {
    const w = data[offset++]
    const h = data[offset++]
    const cells = new Uint8Array(w * h * 4)
    for (let i = 0; i < cells.length;) {
      const depth = data[offset++]
      if (depth & 128) {
        i += (depth & 127) * 4
        continue
      }
      cells[i++] = data[offset++]
      cells[i++] = data[offset++]
      cells[i++] = data[offset++]
      cells[i++] = depth
    }
    yield buildFigure(cells, w, h, HEIGHT / rows)
  }
}

function buildFigure(px: Uint8Array, w: number, h: number, size: number): BufferGeometry {
  const depth = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h ? px[(y * w + x) * 4 + 3] : 0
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
