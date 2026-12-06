import { Voxels } from './voxels'

// Grosor de la hoja de una puerta, como en Minecraft: 3/16 de bloque
export const DOOR_T = 3 / 16

const WOOD = 0x9a6b3a
const WOOD_DARK = 0x6b4424
const WOOD_LIGHT = 0xc89a5e
const IRON = 0x2a2c38
const GLASS = 0x9fdcf2
const STEEL = 0x9aa6c2
const flat = { jitter: 0 }
const soft = { jitter: 0.05 }

// Hoja centrada en su grosor, de x = -0.5 a 0.5 y de y = 0 a 2; el pomo va hacia +x por las dos caras
export function buildDoorPanel() {
  const v = new Voxels(53)
  const t = DOOR_T
  v.box(-0.5, 0, -t / 2, 1, 2, t, WOOD, soft)
  for (const side of [-1, 1]) {
    const z = side > 0 ? t / 2 : -t / 2 - 0.02
    for (const x of [-0.5, 0.42]) v.box(x, 0, z, 0.08, 2, 0.02, WOOD_DARK, flat)
    for (const y of [0, 0.94, 1.92]) v.box(-0.42, y, z, 0.84, 0.08, 0.02, WOOD_DARK, flat)
    for (const x of [-0.17, 0.13]) v.box(x, 0.08, z, 0.04, 0.86, 0.02, WOOD_DARK, flat)
    for (const [x, y] of [[-0.36, 1.12], [0.04, 1.12], [-0.36, 1.48], [0.04, 1.48]]) {
      v.box(x, y, z, 0.32, 0.3, 0.02, GLASS, flat)
    }
    v.box(0.26, 0.86, side > 0 ? t / 2 : -t / 2 - 0.07, 0.1, 0.1, 0.07, IRON, flat)
  }
  return v.build()
}

// Mesa de trabajo: un bloque entero con tablero cuadriculado y herramientas colgadas
export function buildBench() {
  const v = new Voxels(52)
  v.box(0, 0, 0, 1, 0.86, 1, WOOD_DARK, soft)
  v.box(0, 0.86, 0, 1, 0.14, 1, WOOD_LIGHT, soft)
  for (const k of [1 / 3, 2 / 3]) {
    v.box(k - 0.02, 1, 0.06, 0.04, 0.015, 0.88, WOOD_DARK, flat)
    v.box(0.06, 1, k - 0.02, 0.88, 0.015, 0.04, WOOD_DARK, flat)
  }
  for (const [x, z] of [[0, 0], [0.88, 0], [0, 0.88], [0.88, 0.88]]) v.box(x, 0, z, 0.12, 0.86, 0.12, 0x4f3220, flat)
  // Martillo en las caras x y sierra en las caras z
  for (const x of [-0.02, 1]) {
    v.box(x, 0.2, 0.46, 0.02, 0.42, 0.08, WOOD_LIGHT, flat)
    v.box(x, 0.56, 0.34, 0.02, 0.12, 0.32, STEEL, flat)
  }
  for (const z of [-0.02, 1]) {
    v.box(0.24, 0.3, z, 0.42, 0.2, 0.02, STEEL, flat)
    v.box(0.66, 0.26, z, 0.12, 0.28, 0.02, WOOD_LIGHT, flat)
    for (let i = 0; i < 6; i++) v.box(0.26 + i * 0.07, 0.26, z, 0.035, 0.04, 0.02, STEEL, flat)
  }
  return v.build()
}

// Icono de la puerta para el inventario: plano, como se ven los objetos en la mano
export function doorIcon() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')!
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  px(4, 0, 8, 16, '#9a6b3a')
  px(4, 0, 1, 16, '#6b4424')
  px(11, 0, 1, 16, '#6b4424')
  px(4, 0, 8, 1, '#6b4424')
  px(4, 8, 8, 1, '#6b4424')
  px(4, 15, 8, 1, '#6b4424')
  px(5, 2, 3, 2, '#9fdcf2')
  px(8, 2, 3, 2, '#9fdcf2')
  px(5, 5, 3, 2, '#9fdcf2')
  px(8, 5, 3, 2, '#9fdcf2')
  px(9, 9, 2, 1, '#2a2c38')
  px(7, 10, 1, 5, '#6b4424')
  const big = document.createElement('canvas')
  big.width = big.height = 64
  const bctx = big.getContext('2d')!
  bctx.imageSmoothingEnabled = false
  bctx.drawImage(canvas, 0, 0, 64, 64)
  return big.toDataURL()
}

// Caras del icono de la mesa: 0 el tablero cuadriculado y 1-2 los lados con el martillo y la sierra
export function paintBenchFace(ctx: CanvasRenderingContext2D, face: number) {
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  if (face === 0) {
    px(0, 0, 16, 16, '#6b4424')
    px(1, 1, 14, 14, '#c89a5e')
    for (const k of [5, 10]) {
      px(k, 1, 1, 14, '#8a5a30')
      px(1, k, 14, 1, '#8a5a30')
    }
    return
  }
  px(0, 0, 16, 16, '#6b4424')
  px(0, 0, 16, 3, '#c89a5e')
  px(0, 3, 2, 13, '#4f3220')
  px(14, 3, 2, 13, '#4f3220')
  if (face === 1) {
    px(4, 6, 7, 3, '#9aa6c2')
    px(6, 9, 2, 5, '#c89a5e')
    return
  }
  px(3, 7, 8, 3, '#9aa6c2')
  px(11, 6, 2, 5, '#c89a5e')
  for (let x = 3; x < 11; x += 2) px(x, 10, 1, 1, '#9aa6c2')
}
