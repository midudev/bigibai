import { Matrix4, type BufferGeometry } from 'three'
import { Voxels, mulberry32 } from './voxels'
import { B } from './world'

// Grosor de la hoja de una puerta, como en Minecraft: 3/16 de bloque
export const DOOR_T = 3 / 16

const WOOD = 0x9a6b3a
const WOOD_DARK = 0x6b4424
const WOOD_LIGHT = 0xc89a5e
const IRON = 0x2a2c38
const GLASS = 0x9fdcf2
const STEEL = 0x9aa6c2
const GOLD = 0xf8b132
const RED = 0xc8323c
const CREAM = 0xf2e6c9
const GREEN = 0x1c7a45
const BLUE = 0x2c62b8
const PURPLE = 0x5b2fa0
const LAMP = 0xffd97a
const flat = { jitter: 0 }
const soft = { jitter: 0.05 }
const lit = { jitter: 0, glow: true }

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

// Los muebles van centrados en x y z, apoyados en y = 0 y con el frente hacia +z

// Mesa de trabajo: un bloque entero con tablero cuadriculado y herramientas colgadas
export function buildBench() {
  const v = new Voxels(52)
  v.xf = new Matrix4().makeTranslation(-0.5, 0, -0.5)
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

// Iconos planos para el inventario, como se ven los objetos en la mano
type Px = (x: number, y: number, w: number, h: number, color: string) => void
function flatIcon(draw: (px: Px) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')!
  draw((x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  })
  const big = document.createElement('canvas')
  big.width = big.height = 64
  const bctx = big.getContext('2d')!
  bctx.imageSmoothingEnabled = false
  bctx.drawImage(canvas, 0, 0, 64, 64)
  return big.toDataURL()
}

export const doorIcon = () =>
  flatIcon((px) => {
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
  })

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

// Baúl: cuerpo y tapa con herrajes de hierro y el cierre dorado delante
export function buildChest() {
  const v = new Voxels(55)
  v.box(-0.44, 0, -0.44, 0.88, 0.58, 0.88, WOOD, soft)
  v.box(-0.45, 0.58, -0.45, 0.9, 0.04, 0.9, WOOD_DARK, flat)
  v.box(-0.44, 0.62, -0.44, 0.88, 0.26, 0.88, WOOD_LIGHT, soft)
  for (const x of [-0.46, 0.38]) for (const z of [-0.46, 0.38]) v.box(x, 0, z, 0.08, 0.88, 0.08, IRON, flat)
  for (const x of [-0.24, 0.16]) v.box(x, 0.6, -0.46, 0.08, 0.3, 0.92, IRON, flat)
  v.box(-0.07, 0.44, 0.44, 0.14, 0.22, 0.04, GOLD, flat)
  v.box(-0.03, 0.5, 0.48, 0.06, 0.08, 0.02, IRON, flat)
  return v.build()
}

// Mesa: tablero, faldón y cuatro patas, con camino de mesa y una vela
export function buildTable() {
  const v = new Voxels(56)
  v.box(-0.5, 0.84, -0.5, 1, 0.12, 1, WOOD_LIGHT, soft)
  v.box(-0.42, 0.72, -0.42, 0.84, 0.12, 0.84, WOOD, flat)
  for (const x of [-0.44, 0.32]) for (const z of [-0.44, 0.32]) v.box(x, 0, z, 0.12, 0.84, 0.12, WOOD_DARK, flat)
  v.box(-0.5, 0.96, -0.14, 1, 0.01, 0.28, RED, flat)
  for (const x of [-0.51, 0.5]) v.box(x, 0.86, -0.14, 0.01, 0.11, 0.28, RED, flat)
  v.box(-0.05, 0.97, -0.05, 0.1, 0.14, 0.1, CREAM, flat)
  v.box(-0.02, 1.11, -0.02, 0.04, 0.06, 0.04, LAMP, lit)
  return v.build()
}

// Mesita de noche: dos cajones con tirador y una lamparita encendida encima
export function buildNightstand() {
  const v = new Voxels(57)
  for (const x of [-0.4, 0.3]) for (const z of [-0.4, 0.3]) v.box(x, 0, z, 0.1, 0.06, 0.1, WOOD_DARK, flat)
  v.box(-0.4, 0.06, -0.4, 0.8, 0.62, 0.8, WOOD, soft)
  v.box(-0.44, 0.68, -0.44, 0.88, 0.08, 0.88, WOOD_DARK, soft)
  for (const y of [0.12, 0.4]) {
    v.box(-0.34, y, 0.4, 0.68, 0.22, 0.03, WOOD_LIGHT, flat)
    v.box(-0.05, y + 0.08, 0.43, 0.1, 0.06, 0.04, GOLD, flat)
  }
  v.box(-0.08, 0.76, -0.08, 0.16, 0.04, 0.16, IRON, flat)
  v.box(-0.02, 0.8, -0.02, 0.04, 0.14, 0.04, IRON, flat)
  v.box(-0.13, 0.94, -0.13, 0.26, 0.16, 0.26, LAMP, lit)
  return v.build()
}

// Silla: asiento con cojín rojo y respaldo de barrotes detrás
export function buildChair() {
  const v = new Voxels(58)
  for (const x of [-0.34, 0.24]) for (const z of [-0.34, 0.24]) v.box(x, 0, z, 0.1, 0.48, 0.1, WOOD_DARK, flat)
  v.box(-0.38, 0.48, -0.38, 0.76, 0.08, 0.76, WOOD_LIGHT, soft)
  v.box(-0.32, 0.56, -0.26, 0.64, 0.05, 0.58, RED, flat)
  for (const x of [-0.38, 0.28]) v.box(x, 0.56, -0.38, 0.1, 0.62, 0.1, WOOD_DARK, flat)
  for (const x of [-0.15, 0.05]) v.box(x, 0.56, -0.36, 0.1, 0.52, 0.06, WOOD, flat)
  v.box(-0.38, 1.08, -0.38, 0.76, 0.12, 0.1, WOOD_LIGHT, soft)
  return v.build()
}

// Estantería: dos baldas de libros de colores, con algún hueco
export function buildShelf() {
  const v = new Voxels(59)
  const rand = mulberry32(59)
  const books = [RED, GREEN, BLUE, CREAM, PURPLE, GOLD, 0x21c7b0]
  for (const x of [-0.5, 0.42]) v.box(x, 0, -0.5, 0.08, 1, 1, WOOD_DARK, soft)
  v.box(-0.42, 0, -0.5, 0.84, 1, 0.08, WOOD, soft)
  for (const y of [0, 0.46, 0.92]) v.box(-0.42, y, -0.42, 0.84, 0.08, 0.92, WOOD, soft)
  for (const y of [0.08, 0.54]) {
    for (let x = -0.42; ; ) {
      const w = 0.07 + Math.floor(rand() * 3) * 0.02
      if (x + w > 0.42) break
      if (rand() > 0.1) v.box(x, y, -0.36, w - 0.01, 0.26 + rand() * 0.1, 0.7, books[Math.floor(rand() * books.length)], soft)
      x += w
    }
  }
  return v.build()
}

// Cajón del almacén: lleno de bloques de muestra y con su etiqueta delante
export function buildSupply() {
  const v = new Voxels(60)
  v.box(-0.46, 0, -0.46, 0.92, 0.62, 0.92, WOOD, soft)
  for (const y of [0.04, 0.3, 0.56]) v.box(-0.48, y, -0.48, 0.96, 0.05, 0.96, WOOD_DARK, flat)
  for (const x of [-0.49, 0.41]) for (const z of [-0.49, 0.41]) v.box(x, 0, z, 0.08, 0.64, 0.08, WOOD_DARK, flat)
  const heap: [number, number, number, number][] = [
    [-0.36, -0.36, 0, 0xb5523c], [-0.06, -0.34, 0.04, 0xdfeaff], [0.12, -0.08, 0, 0x1c7a45], [-0.34, -0.04, 0.06, 0x9fdcf2],
    [-0.1, 0.12, 0, 0xc8323c], [0.14, 0.18, 0.02, 0x9aa6c2], [-0.16, -0.14, 0.18, 0xf8b132],
  ]
  for (const [x, z, y, color] of heap) v.box(x, 0.58 + y, z, 0.24, 0.24, 0.24, color, soft)
  v.box(-0.24, 0.12, 0.47, 0.48, 0.16, 0.03, CREAM, flat)
  v.box(-0.16, 0.22, 0.5, 0.32, 0.02, 0.01, IRON, flat)
  v.box(-0.16, 0.16, 0.5, 0.2, 0.02, 0.01, IRON, flat)
  return v.build()
}

// Caras de los iconos con forma de bloque: 0 arriba, 1 el frente y 2 el costado
type Face = (ctx: CanvasRenderingContext2D, face: number) => void
const painter = (ctx: CanvasRenderingContext2D): Px => (x, y, w, h, color) => {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}
const paintChestFace: Face = (ctx, face) => {
  const px = painter(ctx)
  px(0, 0, 16, 16, '#2a2c38')
  if (face === 0) {
    px(1, 1, 14, 14, '#c89a5e')
    for (const x of [4, 11]) px(x, 0, 1, 16, '#2a2c38')
    return
  }
  px(1, 1, 14, 5, '#c89a5e')
  px(1, 6, 14, 1, '#6b4424')
  px(1, 7, 14, 8, '#8a5a2e')
  for (const x of [4, 11]) px(x, 0, 1, 7, '#2a2c38')
  if (face === 1) {
    px(7, 5, 2, 4, '#f8b132')
    px(7, 7, 2, 1, '#2a2c38')
  }
}
const paintNightstandFace: Face = (ctx, face) => {
  const px = painter(ctx)
  px(0, 0, 16, 16, '#6b4424')
  if (face === 0) {
    px(1, 1, 14, 14, '#8a5a30')
    px(6, 6, 4, 4, '#ffd97a')
    return
  }
  px(1, 2, 14, 13, '#9a6b3a')
  if (face !== 1) return
  for (const y of [3, 9]) {
    px(2, y, 12, 5, '#c89a5e')
    px(7, y + 2, 2, 1, '#f8b132')
  }
}
const paintShelfFace: Face = (ctx, face) => {
  const px = painter(ctx)
  px(0, 0, 16, 16, '#6b4424')
  if (face !== 1) {
    px(1, 1, 14, 14, '#9a6b3a')
    return
  }
  const colors = ['#c8323c', '#1c7a45', '#2c62b8', '#f2e6c9', '#5b2fa0', '#f8b132']
  for (const [y, h] of [[1, 6], [9, 6]]) {
    for (let x = 1, i = y; x < 15; x += 2, i++) px(x, y + (i % 3 === 0 ? 1 : 0), 2, h - (i % 3 === 0 ? 1 : 0), colors[i % colors.length])
  }
  px(0, 7, 16, 2, '#9a6b3a')
}

export const FACE_PAINT: Record<number, Face> = {
  [B.BENCH]: paintBenchFace,
  [B.CHEST]: paintChestFace,
  [B.NIGHTSTAND]: paintNightstandFace,
  [B.SHELF]: paintShelfFace,
}

export const FLAT_ICONS: Record<number, () => string> = {
  [B.DOOR]: doorIcon,
  [B.TABLE]: () =>
    flatIcon((px) => {
      px(1, 6, 14, 2, '#c89a5e')
      px(1, 8, 14, 1, '#6b4424')
      px(5, 6, 6, 2, '#c8323c')
      px(7, 3, 2, 3, '#f2e6c9')
      px(7, 2, 2, 1, '#ffd97a')
      for (const x of [2, 12]) px(x, 9, 2, 7, '#6b4424')
      px(4, 9, 8, 1, '#9a6b3a')
    }),
  [B.CHAIR]: () =>
    flatIcon((px) => {
      px(3, 0, 2, 16, '#6b4424')
      px(3, 0, 6, 2, '#c89a5e')
      px(5, 2, 1, 6, '#9a6b3a')
      px(7, 2, 1, 6, '#9a6b3a')
      px(3, 8, 10, 2, '#c89a5e')
      px(5, 7, 7, 1, '#c8323c')
      px(11, 10, 2, 6, '#6b4424')
    }),
}

// Cada mueble: su modelo y cómo se dice en plural para avisar del tope
export const FURNITURE_MODELS: Record<number, { build: () => BufferGeometry; many: string }> = {
  [B.BENCH]: { build: buildBench, many: 'mesas de trabajo' },
  [B.CHEST]: { build: buildChest, many: 'baúles' },
  [B.TABLE]: { build: buildTable, many: 'mesas' },
  [B.NIGHTSTAND]: { build: buildNightstand, many: 'mesitas de noche' },
  [B.CHAIR]: { build: buildChair, many: 'sillas' },
  [B.SHELF]: { build: buildShelf, many: 'estanterías' },
  [B.SUPPLY]: { build: buildSupply, many: 'almacenes' },
}
