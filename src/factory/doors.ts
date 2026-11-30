import { Color, Matrix4, type BufferGeometry } from 'three'
import { Voxels } from './voxels'
import { B, type DoorSlot } from './world'

type Opts = { jitter?: number; glow?: boolean }
const flat: Opts = { jitter: 0 }
const soft: Opts = { jitter: 0.04 }
const lit: Opts = { jitter: 0, glow: true }

const GOLD = 0xf8b132
const GOLD_LIGHT = 0xffe08a
const IRON = 0x2a2c38
const WARM = 0xffd98a
const SNOW = 0xf4f8ff
const YELLOW = 0xf2c230
const FIR = 0x1f6b3e
const FIR_LIGHT = 0x2f8a52
const BULBS = [0xffd24a, 0xff4a5e, 0x4fe3d0, 0xfff4e0, 0xff8ad0]

const tmpColor = new Color()
const tone = (hex: number, k: number) => tmpColor.set(hex).multiplyScalar(k).getHex()

// Cada caja de bombilla (24 vértices) recibe una fase al azar en el alfa del color para titilar a su ritmo
export function twinklePhases(geo: BufferGeometry) {
  const color = geo.attributes.color
  let seed = 7
  for (let i = 0; i < color.count; i += 24) {
    seed = (seed * 16807) % 2147483647
    const phase = seed / 2147483647
    for (let k = i; k < Math.min(i + 24, color.count); k++) color.setW(k, phase)
  }
  return geo
}

// Hoja de una puerta con la bisagra en x = 0 y la cara hacia +z; la hoja espejo abre hacia el otro lado
export function buildLeaf(slot: DoorSlot, mirror: boolean): BufferGeometry {
  const { style, h, paint } = slot
  const L = slot.w / slot.leaves
  const vox = new Voxels(11 + slot.day * 7 + (mirror ? 3 : 0))
  const T = 0.12
  const b = (x: number, y: number, z: number, bw: number, bh: number, bd: number, hex: number, opts = flat) =>
    vox.box(mirror ? -x - bw : x, y, z, bw, bh, bd, hex, opts)
  const disc = (cx: number, cy: number, r: number, z: number, d: number, hex: number, opts = flat, step = 0.08) => {
    for (let y = -r + step / 2; y < r; y += step) {
      const hw = Math.sqrt(Math.max(0, r * r - y * y))
      if (hw > 0.02) b(cx - hw, cy + y - step / 2, z, hw * 2, step, d, hex, opts)
    }
  }
  const studs = (cx: number, cy: number, r: number, n: number, size: number, z: number, d: number, hex: number, opts = flat) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      b(cx + Math.cos(a) * r - size / 2, cy + Math.sin(a) * r - size / 2, z, size, size, d, hex, opts)
    }
  }
  const frame = (f: number, hex: number, d = 0.04, bottom = f) => {
    b(0, 0, T, f, h, d, hex)
    b(L - f, 0, T, f, h, d, hex)
    b(f, h - f, T, L - 2 * f, f, d, hex)
    b(f, 0, T, L - 2 * f, bottom, d, hex)
  }
  const dark = tone(paint, 0.6)
  const light = tone(paint, 1.3)
  b(0, 0, 0, L, h, T, paint, soft)

  if (style === 'panel') {
    const f = 0.13
    frame(f, dark, 0.04, 0.26)
    const wb = h - 1.2
    b(f, wb - 0.14, T, L - 2 * f, 0.14, 0.04, dark)
    b(f + 0.03, wb, T, L - 2 * f - 0.06, h - f - wb, 0.015, WARM, lit)
    b(L / 2 - 0.03, wb, T, 0.06, h - f - wb, 0.04, dark)
    b(f, wb + (h - f - wb) * 0.5 - 0.03, T, L - 2 * f, 0.06, 0.04, dark)
    const top = wb - 0.14
    const mid = (0.26 + top) / 2
    for (const [y0, y1] of [[0.36, mid - 0.06], [mid + 0.06, top - 0.1]]) {
      b(f + 0.08, y0, T, L - 2 * f - 0.16, y1 - y0, 0.025, light)
      b(f + 0.16, y0 + 0.08, T + 0.025, L - 2 * f - 0.32, y1 - y0 - 0.16, 0.025, paint)
    }
    b(L - 0.29, 0.98, T + 0.04, 0.1, 0.28, 0.02, GOLD)
    b(L - 0.27, 1.07, T + 0.06, 0.06, 0.09, 0.07, GOLD_LIGHT)
    b(f, 0.05, T + 0.04, L - 2 * f, 0.15, 0.02, GOLD)
  } else if (style === 'candy') {
    const f = 0.12
    const pink = 0xf08bb4
    frame(f, pink)
    const r = Math.min(L * 0.32, 0.44)
    const cx = L / 2
    const cy = h - 0.22 - r
    for (let y = 0.34; y < cy - r - 0.25; y += 0.46) {
      b(f, y, T, L - 2 * f, 0.18, 0.03, 0xd8323e)
      b(f, y + 0.12, T + 0.03, L - 2 * f, 0.04, 0.01, 0xff7a86)
    }
    disc(cx, cy, r + 0.07, T, 0.03, pink)
    const step = 0.1
    for (let y = -r; y < r; y += step) {
      for (let x = -r; x < r; x += step) {
        const px = x + step / 2
        const py = y + step / 2
        if (px * px + py * py > r * r) continue
        const sector = Math.floor(((Math.atan2(py, px) + Math.PI) / (Math.PI * 2)) * 8)
        const hub = px * px + py * py < (r * 0.28) ** 2
        b(cx + x, cy + y, T + 0.03, step, step, 0.02, hub || sector % 2 ? 0xfff4f0 : 0xff4a5e, lit)
      }
    }
    b(L - 0.3, 0.98, T, 0.15, 0.15, 0.08, 0x3ccf6a)
    b(L - 0.28, 1.13, T, 0.11, 0.05, 0.06, 0x8ff0a8)
  } else if (style === 'porthole') {
    const f = 0.14
    frame(f, dark, 0.03)
    for (let y = 0.3; y < h - 0.2; y += 0.42) {
      b(0.045, y, T + 0.03, 0.05, 0.05, 0.03, 0xc8d6ee)
      b(L - 0.095, y, T + 0.03, 0.05, 0.05, 0.03, 0xc8d6ee)
    }
    for (let x = 0.3; x < L - 0.2; x += 0.42) b(x, h - 0.095, T + 0.03, 0.05, 0.05, 0.03, 0xc8d6ee)
    const r = Math.min(L * 0.26, 0.5)
    const cx = L / 2
    const cy = h - 0.4 - r
    disc(cx, cy, r + 0.12, T, 0.05, light)
    disc(cx, cy, r, T, 0.058, 0x8ff5e6, lit)
    studs(cx, cy, r + 0.06, 10, 0.06, T + 0.05, 0.03, 0x22385e)
    for (const y of [cy - r - 0.42, 0.9]) b(f, y, T, L - 2 * f, 0.12, 0.03, light)
    b(f, f + 0.02, T, L - 2 * f, 0.26, 0.02, IRON)
    for (let x = f; x < L - f - 0.02; x += 0.22) b(x, f + 0.02, T + 0.02, Math.min(0.11, L - f - x), 0.26, 0.01, YELLOW)
    b(L - 0.44, h * 0.4, T, 0.08, 0.32, 0.04, IRON)
    b(L - 0.52, h * 0.4 + 0.24, T + 0.04, 0.32, 0.07, 0.05, GOLD)
  } else if (style === 'tall') {
    for (let x = 0.25; x < L - 0.1; x += 0.25) b(x - 0.015, 0.02, T, 0.03, h - 0.04, 0.01, dark)
    const ww = Math.min(0.56, L - 0.44)
    const wx = (L - ww) / 2
    const wy = h - 1.6
    for (const y of [0.45, (0.45 + wy) / 2, h - 0.42]) {
      b(0, y, T, L * 0.84, 0.12, 0.03, IRON)
      for (let x = 0.12; x < L * 0.8; x += 0.3) b(x, y + 0.035, T + 0.03, 0.05, 0.05, 0.03, 0x6a6e80)
    }
    b(wx - 0.07, wy - 0.07, T, ww + 0.14, 0.97, 0.02, dark)
    b(wx, wy, T + 0.005, ww, 0.66, 0.02, WARM, lit)
    b(wx + 0.07, wy + 0.66, T + 0.005, ww - 0.14, 0.1, 0.02, WARM, lit)
    b(wx + 0.17, wy + 0.76, T + 0.005, ww - 0.34, 0.07, 0.02, WARM, lit)
    b(wx + ww / 2 - 0.025, wy, T + 0.02, 0.05, 0.83, 0.02, IRON)
    b(wx, wy + 0.34, T + 0.02, ww, 0.05, 0.02, IRON)
    const ry = (0.45 + wy) / 2 + 0.3
    const rx = L - 0.36
    b(rx + 0.06, ry + 0.2, T + 0.03, 0.06, 0.08, 0.04, GOLD)
    b(rx, ry, T + 0.03, 0.18, 0.04, 0.04, GOLD)
    b(rx, ry + 0.16, T + 0.03, 0.18, 0.04, 0.04, GOLD)
    b(rx, ry, T + 0.03, 0.04, 0.2, 0.04, GOLD)
    b(rx + 0.14, ry, T + 0.03, 0.04, 0.2, 0.04, GOLD)
  } else if (style === 'barn') {
    const f = 0.12
    for (let x = 0.25; x < L - 0.1; x += 0.25) b(x - 0.015, 0.02, T, 0.03, h - 0.04, 0.01, dark)
    frame(f, 0xf6efe4)
    const yb = h * 0.52
    b(f, yb, T, L - 2 * f, 0.12, 0.04, 0xf6efe4)
    const n = 12
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const x = f + t * (L - 2 * f - 0.15)
      const y = f + t * (yb - f - 0.15)
      b(x, y, T + 0.01, 0.15, 0.15, 0.03, 0xf6efe4)
      b(L - x - 0.15, y, T + 0.01, 0.15, 0.15, 0.03, 0xf6efe4)
    }
    const wy = yb + 0.28
    const wt = h - f - 0.18
    b(f + 0.14, wy, T, L - 2 * f - 0.28, wt - wy, 0.015, WARM, lit)
    b(L / 2 - 0.03, wy, T, 0.06, wt - wy, 0.035, 0xf6efe4)
    b(f + 0.14, (wy + wt) / 2 - 0.03, T, L - 2 * f - 0.28, 0.06, 0.035, 0xf6efe4)
    b(L - 0.32, yb - 0.5, T + 0.04, 0.06, 0.34, 0.05, IRON)
  } else if (style === 'vault') {
    const cx = L / 2
    const cy = h / 2
    const R = Math.min(L, h) / 2 - 0.1
    for (const [x, y] of [[0.08, 0.08], [L - 0.2, 0.08], [0.08, h - 0.2], [L - 0.2, h - 0.2]]) b(x, y, T, 0.12, 0.12, 0.04, 0x9aa6c2)
    disc(cx, cy, R, T, 0.05, 0x9aa6c2)
    disc(cx, cy, R - 0.14, T + 0.05, 0.03, 0xd2d9e8)
    disc(cx, cy, R - 0.4, T + 0.08, 0.03, GOLD)
    disc(cx, cy, R - 0.52, T + 0.11, 0.02, 0xd2d9e8)
    studs(cx, cy, R - 0.07, 18, 0.08, T + 0.05, 0.04, 0x55607a)
    studs(cx, cy, 0.46, 22, 0.07, T + 0.13, 0.05, GOLD)
    b(cx - 0.46, cy - 0.035, T + 0.13, 0.92, 0.07, 0.04, GOLD)
    b(cx - 0.035, cy - 0.46, T + 0.13, 0.07, 0.92, 0.04, GOLD)
    for (let k = -4; k <= 4; k++) {
      if (!k) continue
      const d = k * 0.08
      b(cx + d - 0.03, cy + d - 0.03, T + 0.13, 0.06, 0.06, 0.04, GOLD)
      b(cx + d - 0.03, cy - d - 0.03, T + 0.13, 0.06, 0.06, 0.04, GOLD)
    }
    b(cx - 0.11, cy - 0.11, T + 0.13, 0.22, 0.22, 0.08, GOLD_LIGHT)
    b(cx - 0.05, cy - 0.05, T + 0.21, 0.1, 0.1, 0.02, 0xff5a4a, lit)
    b(L - 0.42, h - 0.32, T, 0.22, 0.12, 0.03, 0x4fe3d0, lit)
  } else if (style === 'gate') {
    for (let x = 0.25; x < L - 0.1; x += 0.25) b(x - 0.015, 0.02, T, 0.03, h - 0.04, 0.01, dark)
    for (const y of [0.5, h * 0.48, h - 0.95]) {
      b(0, y, T, L, 0.14, 0.03, IRON)
      for (let x = 0.14; x < L - 0.05; x += 0.28) b(x, y + 0.04, T + 0.03, 0.06, 0.06, 0.03, 0x7a7e90)
    }
    const stone = 0x6a6f8a
    b(0, h - 0.3, T, L * 0.62, 0.3, 0.06, stone)
    b(0, h - 0.52, T, L * 0.34, 0.22, 0.06, stone)
    b(0, h - 0.7, T, L * 0.14, 0.18, 0.06, stone)
    b(L - 0.64, h - 1.55, T, 0.44, 0.48, 0.015, WARM, lit)
    for (const x of [L - 0.53, L - 0.4, L - 0.27]) b(x - 0.02, h - 1.55, T + 0.015, 0.04, 0.48, 0.03, IRON)
    const ky = h * 0.3
    b(L - 0.38, ky + 0.22, T + 0.03, 0.1, 0.1, 0.05, GOLD_LIGHT)
    b(L - 0.46, ky, T + 0.03, 0.26, 0.05, 0.04, GOLD)
    b(L - 0.46, ky, T + 0.03, 0.05, 0.22, 0.04, GOLD)
    b(L - 0.25, ky, T + 0.03, 0.05, 0.22, 0.04, GOLD)
  } else {
    for (let y = 0.34; y < h - 0.2; y += 0.22) b(0, y, T, L, 0.06, 0.03, light)
    b(0, 0, T, L, 0.32, 0.05, dark)
    for (let x = 0; x < L - 0.01; x += 0.26) b(x, 0.06, T + 0.05, Math.min(0.13, L - x), 0.2, 0.02, YELLOW)
    for (let x = 0.2; x + 0.4 < L; x += 0.5) {
      b(x - 0.04, h - 1.12, T + 0.02, 0.44, 0.4, 0.02, dark)
      b(x, h - 1.08, T + 0.04, 0.36, 0.32, 0.02, WARM, lit)
    }
    b(L - 0.66, 0.36, T + 0.05, 0.44, 0.07, 0.06, GOLD)
  }
  return vox.build()
}

interface Theme {
  pillar: number
  dark: number
  trim: number
  accent: number
  glow: number
  mat: number
}

const THEMES: Record<number, Theme> = {
  [B.FRAME]: { pillar: 0x3a74c4, dark: 0x1f4a8f, trim: 0xe8f1ff, accent: YELLOW, glow: 0x8ff5e6, mat: 0x2a4f8f },
  [B.FRAME_GOLD]: { pillar: GOLD, dark: 0xc07a14, trim: GOLD_LIGHT, accent: 0xe0283c, glow: 0xffd27a, mat: 0x9c2a3a },
  [B.FRAME_WOOD]: { pillar: 0x8a5a30, dark: 0x5a3820, trim: 0xb07a45, accent: 0xc8323c, glow: 0xffc060, mat: 0x7a2a2a },
  [B.FRAME_STONE]: { pillar: 0xd3dbee, dark: 0x9aa6c2, trim: 0xf2f5fb, accent: 0x5b7fd0, glow: 0xffd27a, mat: 0x3b4f80 },
  [B.FRAME_CANDY]: { pillar: 0xffffff, dark: 0xd8323e, trim: 0xf08bb4, accent: 0x21c7b0, glow: 0xffb0d8, mat: 0xd8323e },
}

// Centro del medallón con el número, en coordenadas de la fachada
export const badgeCenter = (slot: DoorSlot) => slot.h + 0.2 + slot.badge

// Pórticos de todas las puertas en una sola malla: pilastras, dintel nevado, guirnalda, farolillos y felpudo.
// Las bombillas van aparte para que titilen
export function buildPorches(slots: DoorSlot[]) {
  const vox = new Voxels(97)
  const bulbs = new Voxels(98)
  const m = new Matrix4()
  for (const slot of slots) {
    const rx = slot.nz
    const rz = -slot.nx
    m.set(
      rx, 0, slot.nx, slot.x + 0.5 - rx * 0.5 + slot.nx * 0.5,
      0, 1, 0, slot.y,
      rz, 0, slot.nz, slot.z + 0.5 - rz * 0.5 + slot.nz * 0.5,
      0, 0, 0, 1
    )
    vox.xf = m
    bulbs.xf = m
    porch(vox, bulbs, slot)
  }
  return { porches: vox.build(), bulbs: bulbs.build() }
}

function porch(vox: Voxels, bulbs: Voxels, slot: DoorSlot) {
  const { w, h, badge: s } = slot
  const th = THEMES[slot.frame] ?? THEMES[B.FRAME]
  const frame = slot.frame
  const b = (x: number, y: number, z: number, bw: number, bh: number, bd: number, hex: number, opts = flat) =>
    vox.box(x, y, z, bw, bh, bd, hex, opts)
  const disc = (cx: number, cy: number, r: number, z: number, d: number, hex: number, opts = flat, step = 0.08) => {
    for (let y = -r + step / 2; y < r; y += step) {
      const hw = Math.sqrt(Math.max(0, r * r - y * y))
      if (hw > 0.02) b(cx - hw, cy + y - step / 2, z, hw * 2, step, d, hex, opts)
    }
  }
  const mid = w / 2
  const by = badgeCenter(slot)

  // Pilastras a los lados del hueco
  for (const u0 of [-0.95, w + 0.25]) {
    if (frame === B.FRAME_CANDY) {
      b(u0 - 0.06, 0, 0, 0.82, 0.3, 0.32, th.trim)
      let k = 0
      for (let y = 0.3; y < h - 0.3; y += 0.2, k++) {
        const top = Math.min(0.2, h - 0.3 - y)
        b(u0 + (k % 2 ? 0.03 : -0.03), y, 0, 0.7, top, 0.24, k % 2 ? 0xffffff : th.dark, soft)
      }
    } else {
      b(u0 - 0.06, 0, 0, 0.82, 0.32, 0.34, th.dark)
      b(u0, 0.32, 0, 0.7, h - 0.62, 0.24, th.pillar, soft)
      if (frame === B.FRAME_STONE) {
        for (const g of [0.17, 0.47]) b(u0 + g, 0.45, 0.24, 0.06, h - 0.9, 0.01, th.dark)
      } else if (frame === B.FRAME_GOLD) {
        for (const y of [h * 0.3, h * 0.62]) {
          b(u0 + 0.2, y - 0.05, 0.24, 0.3, 0.3, 0.03, GOLD_LIGHT)
          b(u0 + 0.25, y, 0.27, 0.2, 0.2, 0.04, th.accent, lit)
        }
      } else if (frame === B.FRAME_WOOD) {
        for (let y = 0.7; y < h - 0.4; y += 0.55) b(u0 - 0.01, y, 0, 0.72, 0.06, 0.255, th.dark)
      } else {
        for (let y = 0.5; y < h - 0.4; y += 0.45) {
          b(u0 + 0.1, y, 0.24, 0.07, 0.07, 0.03, th.trim)
          b(u0 + 0.53, y, 0.24, 0.07, 0.07, 0.03, th.trim)
        }
        for (let x = 0; x < 0.82; x += 0.2) b(u0 - 0.06 + x, 0.05, 0.34, 0.1, 0.22, 0.01, YELLOW)
      }
    }
    b(u0 - 0.08, h - 0.3, 0, 0.86, 0.3, 0.36, th.dark)
    // Nieve amontonada al pie
    b(u0 - 0.12, 0, 0.2, 0.42, 0.12, 0.36, SNOW, soft)
    b(u0 + 0.4, 0, 0.26, 0.36, 0.08, 0.3, SNOW, soft)
  }

  // Dintel con cornisa y nieve
  b(-1.1, h, 0, w + 2.2, 0.55, 0.3, frame === B.FRAME_CANDY ? th.trim : th.dark, soft)
  if (frame === B.FRAME) {
    for (let x = -1.0; x < w + 1.0; x += 0.36) b(x, h + 0.12, 0.3, 0.18, 0.3, 0.01, YELLOW)
  }
  b(-1.2, h + 0.55, 0, w + 2.4, 0.15, 0.42, th.pillar)
  b(-1.22, h + 0.7, 0, w + 2.44, 0.1, 0.45, SNOW, soft)
  for (let x = -1.1; x < w + 1.1; x += 0.55) b(x, h + 0.8, 0.05, 0.3 + ((x * 7) % 0.2), 0.06, 0.32, SNOW, soft)

  // Detrás del medallón: frontón, tejadillo o corona según el pórtico
  if (frame === B.FRAME_STONE) {
    const n = 6
    for (let i = 0; i < n; i++) {
      const half = (mid + 1.05) * (1 - i / n)
      b(mid - half, h + 0.8 + i * 0.22, 0, half * 2, 0.22, 0.28, i === n - 1 ? th.dark : th.pillar, soft)
    }
  } else if (frame === B.FRAME_WOOD) {
    const n = 7
    const peak = by + s + 0.35
    for (let i = 0; i < n; i++) {
      const y = peak - i * 0.2
      const half = 0.25 + i * ((s + 0.5) / n)
      b(mid - half - 0.18, y, 0, 0.36, 0.2, 0.62, th.dark)
      b(mid + half - 0.18, y, 0, 0.36, 0.2, 0.62, th.dark)
      b(mid - half - 0.18, y + 0.2, 0.05, 0.36, 0.07, 0.55, SNOW, soft)
      b(mid + half - 0.18, y + 0.2, 0.05, 0.36, 0.07, 0.55, SNOW, soft)
    }
    b(mid - 0.2, peak + 0.2, 0, 0.4, 0.18, 0.62, th.dark)
  } else if (frame === B.FRAME_GOLD) {
    const top = by + s * 0.82
    for (const [dx, tall] of [[-0.62, 0.5], [0, 0.72], [0.62, 0.5]] as const) {
      b(mid + dx * s - 0.13, top, 0.3, 0.26, tall * s, 0.16, GOLD)
      b(mid + dx * s - 0.08, top + tall * s, 0.32, 0.16, 0.16, 0.14, th.accent, lit)
    }
    b(mid - s * 0.72, top - 0.05, 0.3, s * 1.44, 0.22, 0.17, GOLD_LIGHT)
  } else if (frame === B.FRAME_CANDY) {
    for (const side of [-1, 1]) {
      const x = mid + side * (s + 0.5)
      b(x - 0.05, h + 0.8, 0.2, 0.1, 0.75, 0.1, 0xffffff)
      disc(x, h + 1.8, 0.3, 0.16, 0.12, side < 0 ? 0xff4a5e : 0x4fe3d0, soft, 0.1)
      disc(x, h + 1.8, 0.14, 0.28, 0.02, 0xfff4f0, soft, 0.07)
    }
    for (let x = -0.9; x < w + 0.9; x += 0.62) {
      const hex = BULBS[Math.abs(Math.round(x * 3)) % BULBS.length]
      b(x, h + 0.82, 0.12, 0.2, 0.16, 0.2, hex, soft)
    }
  } else {
    // Baliza naranja sobre la puerta de fábrica
    b(mid - 0.16, by + s - 0.05, 0.12, 0.32, 0.14, 0.3, IRON)
    b(mid - 0.12, by + s + 0.09, 0.15, 0.24, 0.2, 0.24, 0xff8a2a, lit)
  }

  // Corona de abeto detrás del medallón: le da grosor
  disc(mid, by, s * 0.96, 0.34, 0.15, FIR, soft, 0.1)

  // Guirnalda que cuelga del dintel con bombillas
  const span = w / 2 + 0.75
  const sag = 0.32 + w * 0.05
  const garland = (u: number) => h + 0.12 - sag * (1 - ((u - mid) / span) ** 2)
  let bulb = slot.day
  for (let u = mid - span; u <= mid + span + 0.001; u += 0.16) {
    const y = garland(u)
    const k = Math.abs(Math.sin(u * 12.9898 + slot.day) * 43758.5453) % 1
    const size = 0.2 + k * 0.08
    b(u - size / 2, y - size / 2, 0.36 - size / 2, size, size, size, k < 0.5 ? FIR : FIR_LIGHT, soft)
  }
  for (let u = mid - span + 0.2; u < mid + span - 0.1; u += 0.34) {
    bulbs.box(u - 0.06, garland(u) - 0.2, 0.42, 0.12, 0.13, 0.12, BULBS[bulb++ % BULBS.length], lit)
  }
  for (const u of [mid - span, mid + span]) {
    b(u - 0.16, h - 0.02, 0.45, 0.32, 0.18, 0.08, 0xd8323e)
    b(u - 0.06, h - 0.32, 0.47, 0.12, 0.3, 0.05, 0xb02030)
  }

  // Farolillos en las pilastras
  for (const u of [-0.6, w + 0.6]) {
    const y = Math.min(h - 0.95, 1.7)
    b(u - 0.04, y + 0.52, 0.24, 0.08, 0.08, 0.3, IRON)
    b(u - 0.17, y + 0.38, 0.39, 0.34, 0.06, 0.34, IRON)
    b(u - 0.1, y + 0.44, 0.46, 0.2, 0.08, 0.2, IRON)
    b(u - 0.12, y + 0.06, 0.44, 0.24, 0.32, 0.24, th.glow, lit)
    for (const [du, dn] of [[-0.15, 0.41], [0.11, 0.41], [-0.15, 0.67], [0.11, 0.67]]) b(u + du, y + 0.06, dn, 0.04, 0.32, 0.04, IRON)
    b(u - 0.14, y, 0.42, 0.28, 0.06, 0.28, IRON)
  }

  // Felpudo
  b(0.08, 0, 0.12, w - 0.16, 0.03, 1.05, th.mat, soft)
  b(0.22, 0.03, 0.26, w - 0.44, 0.005, 0.77, th.trim)
  b(0.3, 0.035, 0.34, w - 0.6, 0.005, 0.61, th.mat)
}

// Medallones con el número de cada día: corona de abeto, aro dorado y el número con relieve.
// El estado cambia el dibujo: candado, lazo, destellos o la marca de hecho
export const BADGE = 64
export type BadgeState = 'locked' | 'unlocked' | 'today' | 'opened' | 'done'

const DIGITS = [
  ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  ['..##..', '.###..', '####..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  ['.####.', '##..##', '....##', '....##', '...##.', '..##..', '.##...', '##....', '######'],
  ['.####.', '##..##', '....##', '....##', '..###.', '....##', '....##', '##..##', '.####.'],
  ['...##.', '..###.', '.####.', '##.##.', '##.##.', '######', '...##.', '...##.', '...##.'],
  ['######', '##....', '##....', '#####.', '....##', '....##', '....##', '##..##', '.####.'],
  ['..###.', '.##...', '##....', '#####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
  ['######', '....##', '....##', '...##.', '...##.', '..##..', '..##..', '..##..', '..##..'],
  ['.####.', '##..##', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '.####.'],
  ['.####.', '##..##', '##..##', '##..##', '.#####', '....##', '....##', '...##.', '.###..'],
]

type RGB = [number, number, number]
const rgb = (hex: number): RGB => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]

interface Look {
  face: [number, number, number]
  ink: [number, number, number]
  outline: number
  lights: boolean
  frost: number
}

const LOOKS: Record<BadgeState, Look> = {
  locked: { face: [0xe6eeff, 0xc4d3ee, 0x93a7cf], ink: [0x5a72a8, 0x3a4f80, 0x26365e], outline: 0x1c2848, lights: false, frost: 0.55 },
  unlocked: { face: [0xf0505e, 0xd42f3f, 0xa01e2c], ink: [0xffffff, 0xfff1d6, 0xf2cf96], outline: 0x4a0d18, lights: true, frost: 0.18 },
  today: { face: [0xffe58a, 0xffc93a, 0xd99412], ink: [0xf0505e, 0xc8323c, 0x8a1c26], outline: 0x5a2a06, lights: true, frost: 0.12 },
  opened: { face: [0xf0505e, 0xd42f3f, 0xa01e2c], ink: [0xffffff, 0xfff1d6, 0xf2cf96], outline: 0x4a0d18, lights: true, frost: 0.18 },
  done: { face: [0x5fd18f, 0x2fa863, 0x1d7043], ink: [0xffffff, 0xf0fff4, 0xbfe8cf], outline: 0x0b3a22, lights: true, frost: 0.18 },
}

const noise = (x: number, y: number, s: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453
  return n - Math.floor(n)
}

const badgeMask = new Uint8Array(BADGE * BADGE)
const WREATH_GREENS = [0x0f4a2c, 0x1d6b3e, 0x2a8a4c, 0x3aa65a]

function paintBadge(img: ImageData, ox: number, oy: number, day: number, state: BadgeState) {
  const S = BADGE
  const W = img.width
  const data = img.data
  const look = LOOKS[state]
  const putHex = (x: number, y: number, hex: number, a = 255) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return
    const i = ((oy + y) * W + ox + x) * 4
    data[i] = (hex >> 16) & 255
    data[i + 1] = (hex >> 8) & 255
    data[i + 2] = hex & 255
    data[i + 3] = a
  }
  const c = S / 2
  const outer = 30.5
  const inner = 20.5
  const rim = 18.5
  const outerSq = outer * outer
  for (let y = 0; y < S; y++) {
    const dy = y + 0.5 - c
    const dySq = dy * dy
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c
      const dSq = dx * dx + dySq
      if (dSq > outerSq) continue
      const d = Math.sqrt(dSq)
      if (d > inner) {
        const a = Math.atan2(dy, dx)
        // Corona: borde de agujas irregular, más luz arriba a la izquierda
        const jag = outer - (noise(Math.floor((a + Math.PI) * 9), 0, day) < 0.45 ? 1.4 : 0) - ((x + y) % 3 === 0 ? 0.6 : 0)
        if (d <= jag) {
          const blob = noise(x >> 1, y >> 1, day)
          const light = (-dx - dy) / (outer * 1.4)
          let g = Math.min(3, Math.max(0, Math.floor(blob * 2.2 + light * 1.6 + (d > inner + 1 && d < outer - 2 ? 0.8 : 0))))
          if (d > outer - 1.6) g = Math.max(0, g - 1)
          const snowy = dy < -4 && noise(x, y, day + 9) < look.frost * (-dy / outer) * 1.8
          putHex(x, y, snowy ? 0xeaf2ff : WREATH_GREENS[g])
        }
      } else if (d > inner - 0.9) {
        putHex(x, y, 0x1a2a14)
      } else if (d > rim) {
        const k = (-dx - dy) / (inner * 1.4)
        putHex(x, y, k > 0.25 ? GOLD_LIGHT : k > -0.3 ? GOLD : 0xb87a14)
      } else {
        const k = (-dx * 0.55 - dy * 0.85) / rim
        putHex(x, y, look.face[k > 0.35 ? 0 : k > -0.45 ? 1 : 2])
      }
    }
  }
  // Brillo del disco
  for (const [x, y] of [[c - 12, c - 9], [c - 11, c - 11], [c - 9, c - 12], [c - 13, c - 7], [c - 7, c - 13]]) putHex(x, y, 0xffffff, 255)

  // Bombillas y bayas en la corona
  const ring = (inner + outer) / 2
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.26
    const x = Math.round(c + Math.cos(a) * ring - 1)
    const y = Math.round(c + Math.sin(a) * ring - 1)
    if (y > c + 20 && Math.abs(x - c) < 10) continue
    const on = look.lights
    const hex = on ? BULBS[(k + day) % BULBS.length] : 0x56658a
    const darkHex = on ? tone(hex, 0.7) : 0x3c4866
    putHex(x, y, on ? 0xffffff : hex)
    putHex(x + 1, y, hex)
    putHex(x, y + 1, darkHex)
    putHex(x + 1, y + 1, darkHex)
  }
  for (const a of [2.5, 3.6, 5.7, 0.9]) {
    const x = Math.round(c + Math.cos(a) * (ring - 2.5))
    const y = Math.round(c + Math.sin(a) * (ring - 2.5))
    for (const [ex, ey] of [[0, 0], [2, 1], [0, 2]]) {
      putHex(x + ex, y + ey, 0xd8203a)
      putHex(x + ex + 1, y + ey, 0x9a1426)
      putHex(x + ex, y + ey + 1, 0x9a1426)
      putHex(x + ex + 1, y + ey + 1, 0x6a0a18)
    }
  }

  // Número con contorno, sombra y relieve
  const text = String(day)
  const scale = text.length > 1 ? 2 : 3
  const gw = 6 * scale
  const gh = 9 * scale
  const gap = 2
  const total = text.length * gw + (text.length - 1) * gap
  const x0 = Math.round(c - total / 2)
  const y0 = Math.round(c - gh / 2) + (state === 'locked' ? -1 : 0)
  const mask = badgeMask
  mask.fill(0)
  for (let n = 0; n < text.length; n++) {
    const glyph = DIGITS[Number(text[n])]
    const gx = x0 + n * (gw + gap)
    for (let r = 0; r < 9; r++) {
      for (let col = 0; col < 6; col++) {
        if (glyph[r][col] !== '#') continue
        for (let sy = 0; sy < scale; sy++) {
          const rowOff = (y0 + r * scale + sy) * S + gx + col * scale
          for (let sx = 0; sx < scale; sx++) mask[rowOff + sx] = 1
        }
      }
    }
  }
  const outlineHex = look.outline
  const shadowHex = tone(look.face[2], 0.62)
  const yMin = Math.max(0, y0 - 2)
  const yMax = Math.min(S - 1, y0 + gh + 2)
  const xMin = Math.max(0, x0 - 2)
  const xMax = Math.min(S - 1, x0 + total + 2)
  for (let y = yMin; y <= yMax; y++) {
    const rowOff = y * S
    for (let x = xMin; x <= xMax; x++) {
      if (mask[rowOff + x]) continue
      if (
        (x >= 2 && y >= 2 && mask[(y - 2) * S + x - 2]) ||
        (x >= 1 && y >= 2 && mask[(y - 2) * S + x - 1]) ||
        (x >= 2 && y >= 1 && mask[(y - 1) * S + x - 2])
      ) {
        putHex(x, y, shadowHex)
      }
    }
  }
  for (let y = yMin; y <= yMax; y++) {
    const rowOff = y * S
    for (let x = xMin; x <= xMax; x++) {
      if (mask[rowOff + x]) continue
      let near = false
      const dy0 = y > 0 ? -1 : 0
      const dy1 = y < S - 1 ? 1 : 0
      const dx0 = x > 0 ? -1 : 0
      const dx1 = x < S - 1 ? 1 : 0
      for (let dy = dy0; dy <= dy1 && !near; dy++) {
        const nRow = (y + dy) * S
        for (let dx = dx0; dx <= dx1; dx++) {
          if (mask[nRow + x + dx]) {
            near = true
            break
          }
        }
      }
      if (near) putHex(x, y, outlineHex)
    }
  }
  for (let y = yMin; y <= yMax; y++) {
    const rowOff = y * S
    for (let x = xMin; x <= xMax; x++) {
      if (!mask[rowOff + x]) continue
      const top = y < 1 || !mask[(y - 1) * S + x] || y < 2 || !mask[(y - 2) * S + x]
      const bottom = y >= S - 1 || !mask[(y + 1) * S + x]
      putHex(x, y, top ? look.ink[0] : bottom ? look.ink[2] : look.ink[1])
    }
  }

  // Lazo abajo o candado si aún no toca
  if (state === 'locked') {
    const lx = c - 6
    const ly = S - 15
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 10; x++) {
        const inside = x >= 2 && x <= 7 && y >= 2
        const edge = (x <= 1 || x >= 8 || y <= 1) && !(y === 0 && (x === 0 || x === 9))
        if (edge && !inside) putHex(lx + 1 + x, ly + y, x < 5 ? 0xc8d0e0 : 0x6f7d9c)
      }
    }
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 12; x++) {
        const border = x === 0 || x === 11 || y === 0 || y === 8
        putHex(lx + x, ly + 6 + y, border ? 0x6a4208 : y < 3 ? GOLD_LIGHT : y < 6 ? GOLD : 0xc07a14)
      }
    }
    putHex(lx + 5, ly + 9, 0x2a1a06)
    putHex(lx + 6, ly + 9, 0x2a1a06)
    putHex(lx + 5, ly + 10, 0x2a1a06)
    putHex(lx + 6, ly + 10, 0x2a1a06)
    putHex(lx + 5, ly + 11, 0x2a1a06)
    putHex(lx + 6, ly + 11, 0x2a1a06)
  } else {
    const bx = c
    const by = S - 9
    for (let y = -4; y <= 4; y++) {
      for (let x = 1; x <= 9; x++) {
        if (Math.abs(y) > x * 0.55 + 0.6) continue
        const edge = Math.abs(y) > x * 0.55 - 0.6 || x === 9
        const col = edge ? 0x7a1420 : y < 0 ? 0xf0505e : 0xd42f3f
        putHex(bx - x - 1, by + y, col)
        putHex(bx + x, by + y, col)
      }
    }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 1; x++) putHex(bx + x, by + y, Math.abs(y) === 2 || x === -2 || x === 1 ? 0x7a1420 : 0xf0505e)
    for (let t = 0; t < 7; t++) {
      const off = 1 + Math.floor(t * 0.6)
      const col = t === 6 ? 0x7a1420 : 0xd42f3f
      putHex(bx - off - 1, by + 3 + t, col)
      putHex(bx - off - 2, by + 3 + t, 0x7a1420)
      putHex(bx + off, by + 3 + t, col)
      putHex(bx + off + 1, by + 3 + t, 0x7a1420)
    }
  }

  if (state === 'today') {
    for (const [sx, sy, r] of [[7, 8, 3], [56, 6, 2], [58, 55, 3], [5, 56, 2], [33, 1, 1]]) {
      putHex(sx, sy, 0xffffff)
      for (let k = 1; k <= r; k++) {
        const hex = k === 1 ? 0xfff6c0 : 0xffd24a
        putHex(sx + k, sy, hex)
        putHex(sx - k, sy, hex)
        putHex(sx, sy + k, hex)
        putHex(sx, sy - k, hex)
      }
    }
  }
  if (state === 'done') {
    const cx = S - 11
    const cy = 10
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) {
        const dSq = x * x + y * y
        if (dSq <= 51.84) putHex(cx + x, cy + y, dSq > 38.44 ? 0x0b3a22 : y < -2 ? 0x5fd18f : 0x2fa863)
      }
    }
    for (const [x, y] of [[-4, 0], [-3, 1], [-2, 2], [-1, 3], [0, 2], [1, 1], [2, 0], [3, -1], [4, -2], [5, -3]]) {
      putHex(cx + x, cy + y, 0xffffff)
      putHex(cx + x, cy + y - 1, 0xffffff)
    }
  }
}

// Atlas de 6 x 4 medallones, uno por día, pintados según el estado de su puerta
export function paintBadges(canvas: HTMLCanvasElement, states: Record<number, string>) {
  canvas.width = BADGE * 6
  canvas.height = BADGE * 4
  const g = canvas.getContext('2d')!
  const img = g.createImageData(canvas.width, canvas.height)
  for (let day = 1; day <= 24; day++) {
    const i = day - 1
    const state = (states[day] ?? 'locked') as BadgeState
    paintBadge(img, (i % 6) * BADGE, Math.floor(i / 6) * BADGE, day, LOOKS[state] ? state : 'locked')
  }
  g.putImageData(img, 0, 0)
}
