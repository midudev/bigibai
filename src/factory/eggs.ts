import { Voxels } from './voxels'

const flat = { jitter: 0 }
const glow = { jitter: 0, glow: true }
const INK = 0x1a1a2a

// Galletín: el muñeco de jengibre que se escapa de su casa y recorre la aldea a saltos
export function buildGalletin() {
  const v = new Voxels(401)
  const dough = 0xb5733a
  const icing = 0xfff4e6
  for (const x of [-0.21, 0.05]) {
    v.box(x, 0, -0.1, 0.16, 0.3, 0.2, dough)
    v.box(x, 0.07, 0.1, 0.16, 0.035, 0.012, icing, flat)
  }
  v.box(-0.24, 0.28, -0.11, 0.48, 0.44, 0.22, dough)
  for (const side of [-1, 1]) {
    const x = side < 0 ? -0.47 : 0.23
    v.box(x, 0.5, -0.09, 0.24, 0.14, 0.18, dough)
    v.box(side < 0 ? x + 0.04 : x + 0.16, 0.5, 0.09, 0.035, 0.14, 0.012, icing, flat)
  }
  for (const [y, hex] of [[0.6, 0xd8323e], [0.48, 0x3ccf6a], [0.36, 0xd8323e]]) v.box(-0.04, y, 0.11, 0.08, 0.07, 0.04, hex, flat)
  v.box(-0.22, 0.7, -0.12, 0.44, 0.4, 0.24, dough)
  v.box(-0.17, 1.1, -0.1, 0.34, 0.05, 0.2, dough)
  for (const x of [-0.12, 0.06]) {
    v.box(x, 0.93, 0.12, 0.06, 0.08, 0.02, INK, glow)
    v.box(x + 0.01, 0.98, 0.135, 0.02, 0.02, 0.01, 0xffffff, glow)
  }
  v.box(-0.09, 0.8, 0.12, 0.18, 0.035, 0.02, icing, flat)
  v.box(-0.12, 0.83, 0.12, 0.04, 0.035, 0.02, icing, flat)
  v.box(0.08, 0.83, 0.12, 0.04, 0.035, 0.02, icing, flat)
  for (const x of [-0.19, 0.14]) v.box(x, 0.86, 0.12, 0.05, 0.04, 0.012, 0xf08bb4, flat)
  v.box(-0.23, 0.66, -0.13, 0.46, 0.08, 0.26, 0xd8323e)
  v.box(0.1, 0.46, 0.12, 0.08, 0.22, 0.03, 0xd8323e)
  v.box(0.1, 0.44, 0.14, 0.08, 0.03, 0.02, 0xffffff, flat)
  return v.build()
}

// Un yeti bebé que se ha hecho su casa dentro del iglú
export function buildYeti() {
  const v = new Voxels(402)
  const fur = 0xf2f6ff
  const shade = 0xd6e2f8
  const face = 0x7fb4ff
  for (const x of [-0.3, 0.06]) {
    v.box(x, 0, -0.18, 0.24, 0.3, 0.32, fur)
    v.box(x, 0, 0.14, 0.24, 0.06, 0.06, 0x9cc0f0, flat)
  }
  v.box(-0.42, 0.28, -0.3, 0.84, 0.8, 0.6, fur)
  v.box(-0.27, 0.36, 0.3, 0.54, 0.52, 0.02, shade)
  for (const x of [-0.62, 0.4]) {
    v.box(x, 0.42, -0.14, 0.22, 0.58, 0.28, fur)
    v.box(x, 0.42, 0.14, 0.22, 0.1, 0.03, face, flat)
  }
  v.box(-0.37, 1.05, -0.28, 0.74, 0.56, 0.56, fur)
  for (const [x, z] of [[-0.3, -0.1], [-0.05, 0.05], [0.18, -0.12]]) v.box(x, 1.6, z, 0.16, 0.1, 0.16, fur)
  v.box(-0.27, 1.1, 0.28, 0.54, 0.4, 0.02, face, flat)
  for (const x of [-0.18, 0.06]) {
    v.box(x, 1.32, 0.3, 0.12, 0.12, 0.02, INK, glow)
    v.box(x + 0.02, 1.4, 0.32, 0.04, 0.03, 0.01, 0xffffff, glow)
  }
  v.box(-0.12, 1.16, 0.3, 0.24, 0.07, 0.015, 0x1a2a4a, flat)
  for (const x of [-0.1, 0.06]) v.box(x, 1.16, 0.315, 0.04, 0.05, 0.01, 0xffffff, flat)
  for (const x of [-0.27, 0.21]) v.box(x, 1.26, 0.3, 0.06, 0.04, 0.012, 0xf08bb4, flat)
  for (const x of [-0.45, 0.35]) {
    v.box(x, 1.5, -0.06, 0.1, 0.16, 0.12, 0xe8d8b8)
    v.box(x + (x < 0 ? -0.04 : 0.04), 1.64, -0.04, 0.1, 0.1, 0.08, 0xe8d8b8)
  }
  return v.build()
}

// Recorrido de Galletín: sale de la casa de jengibre, da la vuelta por la aldea y vuelve a meterse
const ROUTE: [number, number][] = [[42.5, 97.2], [60.5, 97.5], [61.5, 86.5], [50.5, 86.5], [50.5, 97.4], [42.5, 97.2]]
const SPEED = 2.4
const STRIDE = 0.9
const REST = 16
const LENGTHS = ROUTE.slice(1).map(([x, z], i) => Math.hypot(x - ROUTE[i][0], z - ROUTE[i][1]))
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0)
export const GALLETIN_CYCLE = TOTAL / SPEED + REST

export interface GalletinPose {
  x: number
  z: number
  yaw: number
  // Altura del salto, giro de la voltereta y tamaño al asomar
  hop: number
  flip: number
  size: number
}

// Dónde está Galletín en el segundo t de su ciclo; null mientras descansa dentro de la casa
export function galletinAt(t: number, out: GalletinPose): GalletinPose | null {
  const walk = TOTAL / SPEED
  t = ((t % GALLETIN_CYCLE) + GALLETIN_CYCLE) % GALLETIN_CYCLE
  if (t > walk) return null
  let d = t * SPEED
  let i = 0
  while (i < LENGTHS.length - 1 && d > LENGTHS[i]) d -= LENGTHS[i++]
  const [ax, az] = ROUTE[i]
  const [bx, bz] = ROUTE[i + 1]
  const k = Math.min(1, d / LENGTHS[i])
  out.x = ax + (bx - ax) * k
  out.z = az + (bz - az) * k
  out.yaw = Math.atan2(bx - ax, bz - az)
  const hops = (t * SPEED) / STRIDE
  const n = Math.floor(hops)
  const f = hops - n
  const big = n % 6 === 5
  out.hop = Math.sin(f * Math.PI) * (big ? 1.25 : 0.4)
  out.flip = big ? f * Math.PI * 2 : 0
  out.size = Math.min(1, t * 3, (walk - t) * 3)
  return out
}
