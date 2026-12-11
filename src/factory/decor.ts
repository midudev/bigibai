import { Voxels, packGeometry } from './voxels'
import { buildPorches } from './doors'
import type { generate } from './world'
import { B, D, G, H, W, at, type Strand } from './world'

const BULBS = [0xffd24a, 0xff4a5e, 0x4fe3d0, 0xfff4e0, 0xff8ad0, 0x7fb4ff]
const WIRE = 0x1d3a28
const flat = { jitter: 0 }
const lit = { jitter: 0, glow: true }

// Bloques de los que cuelgan carámbanos cuando hacen de alero
const ICY = new Set<number>([
  B.SNOW, B.ROOF_RED, B.ROOF_BLUE, B.STONE, B.BRICK, B.WOOD, B.TIMBER, B.CANDY, B.CREAM, B.STEEL, B.STEEL_LIGHT,
  B.STEEL_DARK, B.CHOC, B.CHOC_LIGHT, B.GINGER, B.PLASTER, B.DARK_STONE, B.GOLD, B.PINK, B.PURPLE, B.VAT, B.COAL,
  B.GLASS, B.RED, B.ICE, B.GREEN,
])

const hash = (x: number, y: number, z: number, k = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453
  return n - Math.floor(n)
}

// Carámbanos bajo los aleros nevados y guirnaldas de bombillas entre aleros y farolas
function buildDecor(blocks: Uint8Array, strands: Strand[], wheels: [number, number, number][], lowEnd: boolean) {
  const decor = new Voxels(301)
  const bulbs = new Voxels(302)
  const air = (x: number, y: number, z: number) =>
    x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D || blocks[at(x, y, z)] === B.AIR

  const top = new Int16Array(W * D)
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      let y = H - 1
      while (y > 0 && air(x, y, z)) y--
      top[x + z * W] = y
    }
  }
  // Solo cuelgan donde el hueco de debajo da al cielo por algún lado: así no salen en interiores
  const open = (x: number, y: number, z: number) =>
    x < 0 || z < 0 || x >= W || z >= D || (air(x, y, z) && top[x + z * W] < y)
  const eaves: [number, number, number][] = []
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const y = top[x + z * W]
      const t = blocks[at(x, y, z)]
      if (y < G + 2 || !ICY.has(t) || !air(x, y - 1, z) || !air(x, y - 2, z)) continue
      if (!open(x + 1, y - 1, z) && !open(x - 1, y - 1, z) && !open(x, y - 1, z + 1) && !open(x, y - 1, z - 1)) continue
      // Los abetos solo gotean de vez en cuando; los tejados, casi siempre
      if (t === B.GREEN && hash(x, y, z, 9) > 0.35) continue
      eaves.push([x, y, z])
    }
  }
  const limit = lowEnd ? 160 : 800
  const every = Math.max(1, eaves.length / limit)
  for (let e = 0; e < eaves.length; e += every) {
    const [x, y, z] = eaves[Math.floor(e)]
    {
      const n = hash(x, y, z) < 0.3 ? 1 : 2
      for (let k = 0; k < n; k++) {
        const len = 0.22 + hash(x, y, z, k + 1) ** 2 * 0.7
        const w = 0.1 + hash(x, y, z, k + 5) * 0.06
        const px = x + 0.15 + hash(x, y, z, k + 2) * 0.7
        const pz = z + 0.15 + hash(x, y, z, k + 3) * 0.7
        decor.box(px - w / 2, y - len * 0.45, pz - w / 2, w, len * 0.45, w, 0xd2ecff, flat)
        decor.box(px - w * 0.32, y - len * 0.85, pz - w * 0.32, w * 0.64, len * 0.4, w * 0.64, 0xe6f6ff, flat)
        decor.box(px - w * 0.14, y - len, pz - w * 0.14, w * 0.28, len * 0.15, w * 0.28, 0xffffff, flat)
      }
    }
  }

  let bulb = 0
  for (const [ax, ay, az, bx, by, bz, sag] of strands) {
    const len = Math.hypot(bx - ax, by - ay, bz - az)
    const steps = Math.max(2, Math.ceil(len / (lowEnd ? 0.16 : 0.1)))
    const point = (t: number) => [ax + (bx - ax) * t, ay + (by - ay) * t - sag * 4 * t * (1 - t), az + (bz - az) * t]
    // En los tramos rectos el cable va en trozos largos; en los inclinados, a cuentas
    const straight = Math.abs(by - ay) < 0.01 && (Math.abs(bx - ax) < 0.01 || Math.abs(bz - az) < 0.01)
    const parts = straight ? Math.max(2, Math.ceil(len / (lowEnd ? 0.5 : 0.3))) : steps
    for (let i = 0; i < parts + (straight ? 0 : 1); i++) {
      const [x0, y0, z0] = point(i / parts)
      if (!straight) {
        decor.box(x0 - 0.025, y0 - 0.025, z0 - 0.025, 0.05, 0.05, 0.05, WIRE, flat)
        continue
      }
      const [x1, y1, z1] = point((i + 1) / parts)
      const lx = Math.min(x0, x1) - 0.02
      const ly = Math.min(y0, y1) - 0.02
      const lz = Math.min(z0, z1) - 0.02
      decor.box(lx, ly, lz, Math.abs(x1 - x0) + 0.04, Math.abs(y1 - y0) + 0.04, Math.abs(z1 - z0) + 0.04, WIRE, flat)
    }
    const n = Math.max(1, Math.round(len / 0.45))
    for (let i = 0; i < n; i++) {
      const [x, y, z] = point((i + 0.5) / n)
      decor.box(x - 0.04, y - 0.08, z - 0.04, 0.08, 0.06, 0.08, WIRE, flat)
      bulbs.box(x - 0.055, y - 0.21, z - 0.055, 0.11, 0.14, 0.11, BULBS[bulb++ % BULBS.length], lit)
    }
  }
  // Ruedas del tren a ambos lados: llanta oscura, rueda roja, radios y buje dorado
  const disc = (cx: number, cy: number, z: number, r: number, d: number, hex: number) => {
    for (let y = -r + 0.04; y < r; y += 0.08) {
      const hw = Math.sqrt(Math.max(0, r * r - y * y))
      decor.box(cx - hw, cy + y - 0.04, z, hw * 2, 0.08, d, hex, flat)
    }
  }
  for (const [x, y, z] of wheels) {
    for (const [face, dir] of [[z, -1], [z + 3, 1]]) {
      const z0 = dir < 0 ? face - 0.1 : face
      disc(x, y, z0, 0.46, 0.1, 0x23263a)
      disc(x, y, dir < 0 ? z0 - 0.02 : z0 + 0.02, 0.34, 0.1, 0xc8323c)
      decor.box(x - 0.3, y - 0.035, dir < 0 ? z0 - 0.05 : z0 + 0.05, 0.6, 0.07, 0.1, 0xf8b132, flat)
      decor.box(x - 0.035, y - 0.3, dir < 0 ? z0 - 0.05 : z0 + 0.05, 0.07, 0.6, 0.1, 0xf8b132, flat)
      decor.box(x - 0.09, y - 0.09, dir < 0 ? z0 - 0.08 : z0 + 0.08, 0.18, 0.18, 0.1, 0xffe08a, flat)
    }
  }
  return { decor, bulbs: bulbs.build() }
}

// La misma distribución sirve para el worker y para navegadores sin workers.
export function buildScenery(world: ReturnType<typeof generate>, lowEnd: boolean, transfer: Transferable[] = []) {
  const porches = buildPorches(world.doors)
  const decor = buildDecor(world.blocks, world.lights, world.wheels, lowEnd)
  const sectors = Voxels.sectors([porches.porches, decor.decor], 16)
  for (const sector of sectors) {
    for (const array of Object.values(sector)) transfer.push(array.buffer)
  }
  return {
    sectors,
    porchBulbs: packGeometry(porches.bulbs, transfer),
    decorBulbs: packGeometry(decor.bulbs, transfer),
  }
}
