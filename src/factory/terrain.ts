import { Color } from 'three'
import { B, BLOCKS, D, FURNITURE, H, W, at } from './world'

// El terreno de vóxeles sin la escena: lo comparten el motor y el worker que construye el mundo al arrancar
export const CHUNK = 32
export const CHUNKS_X = W / CHUNK
export const CHUNKS_COUNT = CHUNKS_X * (D / CHUNK)
export const CELLS = W * H * D
export const LIGHT_MAX = 9
const LAYER = W * D

const AO = [0.5, 0.68, 0.84, 1]
// Bit de la clave de una cara que la marca como nevada
export const SNOW_BIT = 1 << 26
const AO8 = new Uint8Array([128, 82, 41, 0])
const OP8 = new Uint8Array([255, 191, 128, 64, 0])
// Esquinas en orden abajo-izquierda, abajo-derecha, arriba-derecha, arriba-izquierda
export const FACES = [
  { n: [1, 0, 0], a: [1, 2], shade: 0.84, c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], a: [1, 2], shade: 0.68, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], a: [0, 2], shade: 1, c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], a: [0, 2], shade: 0.5, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], a: [0, 1], shade: 0.92, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], a: [0, 1], shade: 0.6, c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
]

export const TILE = {
  PLATE: 0, FLOOR: 1, SOFT: 2, PLANKS: 3, CHOC: 4, LEAVES: 5, LAMP: 6, GIFT: 7,
  PIPE: 8, BELT: 9, BOUNCE: 10, BRICK: 11, SHINGLE: 12, STRIPE: 13, GLASS: 14, COBBLE: 15,
}

export const TILE_OF: Record<number, number> = {
  [B.FLOOR_A]: TILE.FLOOR,
  [B.FLOOR_B]: TILE.FLOOR,
  [B.PIPE]: TILE.PIPE,
  [B.PIPE_BLUE]: TILE.PIPE,
  [B.CHOC]: TILE.CHOC,
  [B.CHOC_LIGHT]: TILE.CHOC,
  [B.RED]: TILE.SOFT,
  [B.CREAM]: TILE.SOFT,
  [B.PURPLE]: TILE.SOFT,
  [B.SNOW]: TILE.SOFT,
  [B.GREEN]: TILE.LEAVES,
  [B.GLOW]: TILE.LAMP,
  [B.TEAL]: TILE.LAMP,
  [B.DOOR_GLOW]: TILE.LAMP,
  [B.WOOD]: TILE.PLANKS,
  [B.BELT_XP]: TILE.BELT,
  [B.BELT_XN]: TILE.BELT,
  [B.BELT_ZP]: TILE.BELT,
  [B.BELT_ZN]: TILE.BELT,
  [B.BOUNCE]: TILE.BOUNCE,
  [B.GIFT]: TILE.GIFT,
  [B.BRICK]: TILE.BRICK,
  [B.STONE]: TILE.BRICK,
  [B.DARK_STONE]: TILE.BRICK,
  [B.ICE]: TILE.BRICK,
  [B.ROOF_RED]: TILE.SHINGLE,
  [B.ROOF_BLUE]: TILE.SHINGLE,
  [B.CANDY]: TILE.STRIPE,
  [B.GLASS]: TILE.GLASS,
  [B.COBBLE]: TILE.COBBLE,
  [B.GINGER]: TILE.SOFT,
  [B.COAL]: TILE.SOFT,
  [B.PINK]: TILE.SOFT,
  [B.FRAME_WOOD]: TILE.PLANKS,
  [B.FRAME_STONE]: TILE.BRICK,
  [B.FRAME_CANDY]: TILE.STRIPE,
  [B.PLASTER]: TILE.SOFT,
  [B.TIMBER]: TILE.PLANKS,
  [B.WINDOW]: TILE.LAMP,
  [B.TURRON]: TILE.BRICK,
  [B.STAR]: TILE.LAMP,
  [B.BAUBLE]: TILE.GLASS,
}

// Bloques que se cubren de nieve cuando nada los tapa por encima
export const SNOWY = new Uint8Array(64)
for (const t of [
  B.STEEL, B.STEEL_LIGHT, B.STEEL_DARK, B.PIPE, B.PIPE_BLUE, B.CHOC, B.CHOC_LIGHT, B.GOLD, B.RED, B.GREEN, B.CREAM,
  B.WOOD, B.PURPLE, B.VAT, B.BRICK, B.STONE, B.DARK_STONE, B.ROOF_RED, B.ROOF_BLUE, B.GLASS, B.ICE, B.CANDY, B.GINGER,
  B.COAL, B.PINK, B.FRAME, B.FRAME_WOOD, B.FRAME_STONE, B.FRAME_GOLD, B.FRAME_CANDY, B.PLASTER, B.TIMBER, B.TURRON,
]) SNOWY[t] = 1

// Los muebles y las puertas del jugador se dibujan aparte, como modelos
export const isOpaque = (t: number) =>
  t !== B.AIR && t !== B.LIQUID && t !== B.DOOR_CELL && t !== B.DOOR && t !== B.DOOR_OPEN && !FURNITURE.includes(t)
export const OPAQUE = new Uint8Array(64)
export const GLOW = new Uint8Array(64)
for (let t = 1; t < 64; t++) {
  OPAQUE[t] = isOpaque(t) ? 1 : 0
  GLOW[t] = BLOCKS[t]?.glow ? 1 : 0
}

export const palette = new Float32Array(64 * 3)
export const palette8 = new Uint8Array(64 * 3)
{
  const color = new Color()
  for (const [id, def] of Object.entries(BLOCKS)) {
    color.set(def.color)
    const idx3 = Number(id) * 3
    palette.set([color.r, color.g, color.b], idx3)
    palette8[idx3] = Math.round(color.r * 255)
    palette8[idx3 + 1] = Math.round(color.g * 255)
    palette8[idx3 + 2] = Math.round(color.b * 255)
  }
}

// La luz se propaga celda a celda por el aire y pierde un nivel en cada paso: no atraviesa paredes
export function createLighting() {
  const queue = new Int32Array(CELLS)
  const box = [0, 0, 0, 0, 0, 0]
  let queued = 0
  let blocks: Uint8Array = new Uint8Array(0)
  let lightVol: Uint8Array = new Uint8Array(0)
  const shine = (i: number, level: number) => {
    if (lightVol[i] >= level || OPAQUE[blocks[i]] || queued >= CELLS) return
    lightVol[i] = level
    queue[queued++] = i
  }
  const shineAround = (i: number, level: number) => {
    const x = i & 127
    const z = (i >> 7) & 127
    const y = i >> 14
    const inX = x >= box[0] && x <= box[3]
    const inY = y >= box[1] && y <= box[4]
    const inZ = z >= box[2] && z <= box[5]
    if (inY && inZ) {
      if (x + 1 >= box[0] && x < box[3]) shine(i + 1, level)
      if (x > box[0] && x - 1 <= box[3]) shine(i - 1, level)
    }
    if (inX && inZ) {
      if (y + 1 >= box[1] && y < box[4]) shine(i + LAYER, level)
      if (y > box[1] && y - 1 <= box[4]) shine(i - LAYER, level)
    }
    if (inX && inY) {
      if (z + 1 >= box[2] && z < box[5]) shine(i + W, level)
      if (z > box[2] && z - 1 <= box[5]) shine(i - W, level)
    }
  }
  // Recalcula solo la caja dada: se siembra con sus focos y con la luz que ya había justo fuera
  return (
    world: Uint8Array,
    vol: Uint8Array,
    glowCells: Set<number> | null,
    x0 = 0, y0 = 0, z0 = 0, x1 = W - 1, y1 = H - 1, z1 = D - 1
  ) => {
    blocks = world
    lightVol = vol
    box[0] = Math.max(0, x0)
    box[1] = Math.max(0, y0)
    box[2] = Math.max(0, z0)
    box[3] = Math.min(W - 1, x1)
    box[4] = Math.min(H - 1, y1)
    box[5] = Math.min(D - 1, z1)
    for (let y = box[1]; y <= box[4]; y++) {
      for (let z = box[2]; z <= box[5]; z++) lightVol.fill(0, at(box[0], y, z), at(box[3], y, z) + 1)
    }
    queued = 0
    const ex = Math.min(W - 1, box[3] + 1)
    const ey = Math.min(H - 1, box[4] + 1)
    const ez = Math.min(D - 1, box[5] + 1)
    for (let y = Math.max(0, box[1] - 1); y <= ey; y++) {
      const outY = y < box[1] || y > box[4]
      for (let z = Math.max(0, box[2] - 1); z <= ez; z++) {
        const outZ = outY || z < box[2] || z > box[5]
        const row = (y << 14) | (z << 7)
        for (let x = Math.max(0, box[0] - 1); x <= ex; x++) {
          const i = row | x
          if (GLOW[blocks[i]]) {
            glowCells?.add(i)
            shineAround(i, LIGHT_MAX)
          } else if (lightVol[i] > 1 && (outZ || x < box[0] || x > box[3])) queue[queued++] = i
        }
      }
    }
    for (let head = 0; head < queued; head++) {
      const level = lightVol[queue[head]] - 1
      if (level > 0) shineAround(queue[head], level)
    }
  }
}

// Altura del primer bloque opaco de cada columna; devuelve el techo del mundo actualizado
export function scanRoof(blocks: Uint8Array, roof: Int8Array, top: number, x0 = 0, z0 = 0, x1 = W - 1, z1 = D - 1, yMax = H - 1) {
  for (let z = z0; z <= z1; z++) {
    const zOff = z << 7
    for (let x = x0; x <= x1; x++) {
      let y = yMax
      while (y >= 0 && !OPAQUE[blocks[x | zOff | (y << 14)]]) y--
      roof[x | zOff] = y
      if (y >= top) top = y + 1
    }
  }
  return top
}

// Sombras proyectadas: un rayo por celda hacia el sol o la luna, con memoización en el recorrido DDA
export interface SunRays {
  x: number
  y: number
  z: number
  stepX: number
  stepZ: number
  spanX: number
  spanY: number
  spanZ: number
}
export const createSunRays = (): SunRays => ({ x: 0, y: 1, z: 0, stepX: 1, stepZ: 1, spanX: Infinity, spanY: 1, spanZ: Infinity })
export const aimSunRays = (sun: SunRays, x: number, y: number, z: number) => {
  sun.x = x
  sun.y = y
  sun.z = z
  sun.stepX = x > 0 ? 1 : -1
  sun.stepZ = z > 0 ? 1 : -1
  sun.spanX = 1 / Math.abs(x)
  sun.spanY = 1 / y
  sun.spanZ = 1 / Math.abs(z)
}
const sunRayPath = new Int32Array(256)
export function sunAt(sun: SunRays, sunVol: Uint8Array, blocks: Uint8Array, top: number, x: number, y: number, z: number) {
  if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) return 1
  const i = x | (z << 7) | (y << 14)
  const hit0 = sunVol[i]
  if (hit0) return hit0 - 1
  let lit = 1
  let pathLen = 1
  sunRayPath[0] = i
  let tx = sun.spanX * 0.5
  let ty = sun.spanY * 0.5
  let tz = sun.spanZ * 0.5
  for (;;) {
    if (tx < ty && tx < tz) {
      x += sun.stepX
      tx += sun.spanX
      if (x < 0 || x >= W) break
    } else if (ty < tz) {
      y++
      ty += sun.spanY
      if (y >= top) break
    } else {
      z += sun.stepZ
      tz += sun.spanZ
      if (z < 0 || z >= D) break
    }
    const ni = x | (z << 7) | (y << 14)
    if (OPAQUE[blocks[ni]]) {
      lit = 0
      break
    }
    const cached = sunVol[ni]
    if (cached) {
      lit = cached - 1
      break
    }
    if (pathLen < 256) sunRayPath[pathLen++] = ni
  }
  const val = lit + 1
  for (let k = 0; k < pathLen; k++) sunVol[sunRayPath[k]] = val
  return lit
}

export interface ChunkArrays {
  position: Float32Array
  color: Uint8Array
  uv: Float32Array
  normal: Int8Array
  occ: Uint8Array
  tile: Uint8Array
  index: Uint16Array | Uint32Array
}
export interface TerrainView {
  blocks: Uint8Array
  roof: Int8Array
  top: number
  snowCaps: boolean
  sun: SunRays
  sunVol: Uint8Array
}

// Solo se generan las caras a la vista, con greedy meshing, oclusión ambiental, sombra y luz por vértice
export function createMesher() {
  // Buffers reutilizables compactos (26 B/vértice en vez de 51 B/vértice) sin generar basura en el GC
  let capV = 32768
  let sPos = new Float32Array(capV * 3)
  let sCol = new Uint8Array(capV * 4)
  let sUv = new Float32Array(capV * 2)
  let sNrm = new Int8Array(capV * 3)
  let sOcc = new Uint8Array(capV * 2)
  let sTile = new Uint8Array(capV)
  let sIdx = new Uint32Array((capV >> 2) * 6)
  const ensureScratch = (needV: number) => {
    if (needV <= capV) return
    while (capV < needV) capV <<= 1
    const grow = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(
      old: T,
      Ctor: new (len: number) => T,
      len: number
    ) => {
      const next = new Ctor(len)
      next.set(old)
      return next
    }
    sPos = grow(sPos, Float32Array, capV * 3)
    sCol = grow(sCol, Uint8Array, capV * 4)
    sUv = grow(sUv, Float32Array, capV * 2)
    sNrm = grow(sNrm, Int8Array, capV * 3)
    sOcc = grow(sOcc, Uint8Array, capV * 2)
    sTile = grow(sTile, Uint8Array, capV)
    sIdx = grow(sIdx, Uint32Array, (capV >> 2) * 6)
  }
  const maskKey = new Int32Array(CHUNK * H)

  return (view: TerrainView, ci: number): ChunkArrays | null => {
    const { blocks, roof, top, snowCaps, sun, sunVol } = view
    const occ = (x: number, y: number, z: number) =>
      x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? 0 : OPAQUE[blocks[at(x, y, z)]]
    const x0 = (ci % CHUNKS_X) * CHUNK
    const z0 = Math.floor(ci / CHUNKS_X) * CHUNK
    let yMax = -1
    for (let z = z0; z < z0 + CHUNK; z++) {
      const zOff = z << 7
      for (let x = x0; x < x0 + CHUNK; x++) {
        const r = roof[x | zOff]
        if (r > yMax) yMax = r
      }
    }
    if (yMax < 0) return null

    let vCount = 0
    let iCount = 0

    const emitQuad = (
      x0v: number, y0v: number, z0v: number,
      x1v: number, y1v: number, z1v: number,
      x2v: number, y2v: number, z2v: number,
      x3v: number, y3v: number, z3v: number,
      nx: number, ny: number, nz: number,
      key: number, rw: number, rh: number
    ) => {
      ensureScratch(vCount + 4)
      const base = vCount
      const p3 = base * 3
      const p4 = base * 4
      const p2 = base * 2
      const t = key & 63
      const r = palette8[t * 3]
      const g = palette8[t * 3 + 1]
      const b = palette8[t * 3 + 2]
      const tile = (TILE_OF[t] ?? TILE.PLATE) | (key & SNOW_BIT ? 16 : 0)
      const em = GLOW[t] ? 255 : 0
      const ao0i = (key >> 6) & 3
      const ao1i = (key >> 8) & 3
      const ao2i = (key >> 10) & 3
      const ao3i = (key >> 12) & 3
      const ao0 = AO[ao0i]
      const ao1 = AO[ao1i]
      const ao2 = AO[ao2i]
      const ao3 = AO[ao3i]
      const op0 = (key >> 14) & 7
      const op1 = (key >> 17) & 7
      const op2 = (key >> 20) & 7
      const op3 = (key >> 23) & 7

      sPos[p3] = x0v; sPos[p3 + 1] = y0v; sPos[p3 + 2] = z0v
      sPos[p3 + 3] = x1v; sPos[p3 + 4] = y1v; sPos[p3 + 5] = z1v
      sPos[p3 + 6] = x2v; sPos[p3 + 7] = y2v; sPos[p3 + 8] = z2v
      sPos[p3 + 9] = x3v; sPos[p3 + 10] = y3v; sPos[p3 + 11] = z3v

      for (let k = 0; k < 4; k++) {
        const k3 = p3 + k * 3
        const k4 = p4 + k * 4
        sNrm[k3] = nx; sNrm[k3 + 1] = ny; sNrm[k3 + 2] = nz
        sCol[k4] = r; sCol[k4 + 1] = g; sCol[k4 + 2] = b; sCol[k4 + 3] = em
        sTile[base + k] = tile
      }
      sOcc[p2] = AO8[ao0i]; sOcc[p2 + 1] = OP8[op0]
      sOcc[p2 + 2] = AO8[ao1i]; sOcc[p2 + 3] = OP8[op1]
      sOcc[p2 + 4] = AO8[ao2i]; sOcc[p2 + 5] = OP8[op2]
      sOcc[p2 + 6] = AO8[ao3i]; sOcc[p2 + 7] = OP8[op3]

      sUv[p2] = 0; sUv[p2 + 1] = 0
      sUv[p2 + 2] = rw; sUv[p2 + 3] = 0
      sUv[p2 + 4] = rw; sUv[p2 + 5] = rh
      sUv[p2 + 6] = 0; sUv[p2 + 7] = rh

      const l0 = ao0 * (0.58 + op0 * 0.105)
      const l1 = ao1 * (0.58 + op1 * 0.105)
      const l2 = ao2 * (0.58 + op2 * 0.105)
      const l3 = ao3 * (0.58 + op3 * 0.105)
      if (l0 + l2 >= l1 + l3) {
        sIdx[iCount] = base; sIdx[iCount + 1] = base + 1; sIdx[iCount + 2] = base + 2
        sIdx[iCount + 3] = base; sIdx[iCount + 4] = base + 2; sIdx[iCount + 5] = base + 3
      } else {
        sIdx[iCount] = base + 1; sIdx[iCount + 1] = base + 2; sIdx[iCount + 2] = base + 3
        sIdx[iCount + 3] = base + 1; sIdx[iCount + 4] = base + 3; sIdx[iCount + 5] = base
      }
      vCount += 4
      iCount += 6
    }

    // Empaqueta (t, ao0..3, open0..3) en 26 bits para fusionar también tiras 1D con gradiente lineal de AO/sombra
    const UNIFORM_GLOW_BITS = (3 << 6) | (3 << 8) | (3 << 10) | (3 << 12) | (4 << 14) | (4 << 17) | (4 << 20) | (4 << 23)
    const packCell = (x: number, y: number, z: number, t: number, f: number, sunlit: boolean) => {
      if (GLOW[t]) return t | UNIFORM_GLOW_BITS
      const face = FACES[f]
      const n = face.n
      const px = x + n[0]
      const py = y + n[1]
      const pz = z + n[2]
      const fs = sunlit ? sunAt(sun, sunVol, blocks, top, px, py, pz) : 1
      let key = t | (snowCaps && f !== 3 && SNOWY[t] && y >= roof[x | (z << 7)] ? SNOW_BIT : 0)
      for (let k = 0; k < 4; k++) {
        const c = face.c[k]
        const o1 = c[face.a[0]] * 2 - 1
        const o2 = c[face.a[1]] * 2 - 1
        const ux = face.a[0] === 0 ? o1 : 0
        const uy = face.a[0] === 1 ? o1 : 0
        const wy = face.a[1] === 1 ? o2 : 0
        const wz = face.a[1] === 2 ? o2 : 0
        const s1 = occ(px + ux, py + uy, pz)
        const s2 = occ(px, py + wy, pz + wz)
        const s3 = occ(px + ux, py + uy + wy, pz + wz)
        const hid = s3 || (s1 && s2)
        const open = sunlit
          ? fs +
            (s1 ? fs : sunAt(sun, sunVol, blocks, top, px + ux, py + uy, pz)) +
            (s2 ? fs : sunAt(sun, sunVol, blocks, top, px, py + wy, pz + wz)) +
            (hid ? fs : sunAt(sun, sunVol, blocks, top, px + ux, py + uy + wy, pz + wz))
          : 4
        const aoIdx = s1 && s2 ? 0 : 3 - s1 - s2 - s3
        key |= (aoIdx << (6 + k * 2)) | (open << (14 + k * 3))
      }
      return key
    }

    const greedyMerge = (w: number, h: number, emit: (i: number, j: number, rw: number, rh: number, key: number) => void) => {
      for (let j = 0; j < h; j++) {
        const row = j * w
        for (let i = 0; i < w; ) {
          const key = maskKey[row + i]
          if (!key) {
            i++
            continue
          }
          const ao0 = (key >> 6) & 3
          const ao1 = (key >> 8) & 3
          const ao2 = (key >> 10) & 3
          const ao3 = (key >> 12) & 3
          const op0 = (key >> 14) & 7
          const op1 = (key >> 17) & 7
          const op2 = (key >> 20) & 7
          const op3 = (key >> 23) & 7
          // Solo se fusiona a lo largo de un eje si la iluminación es constante en ese eje (interpolación 100 % exacta)
          const constU = ao0 === ao1 && ao3 === ao2 && op0 === op1 && op3 === op2
          const constV = ao0 === ao3 && ao1 === ao2 && op0 === op3 && op1 === op2
          let rw = 1
          if (constU) {
            while (i + rw < w && maskKey[row + i + rw] === key) rw++
          }
          let rh = 1
          if (constV) {
            outer: while (j + rh < h) {
              const nextRow = (j + rh) * w + i
              for (let k = 0; k < rw; k++) {
                if (maskKey[nextRow + k] !== key) break outer
              }
              rh++
            }
          }
          for (let dj = 0; dj < rh; dj++) maskKey.fill(0, (j + dj) * w + i, (j + dj) * w + i + rw)
          emit(i, j, rw, rh, key)
          i += rw
        }
      }
    }

    const hSlice = yMax + 1
    // Caras +X (0) y -X (1): planos en x, máscara (z, y)
    for (let f = 0; f < 2; f++) {
      const nx = f === 0 ? 1 : -1
      const sunlit = nx * sun.x > 0
      for (let lx = 0; lx < CHUNK; lx++) {
        const x = x0 + lx
        const px = x + nx
        let any = false
        for (let y = 0; y <= yMax; y++) {
          const yOff = y << 14
          const row = y * CHUNK
          for (let lz = 0; lz < CHUNK; lz++) {
            const z = z0 + lz
            const t = blocks[x | (z << 7) | yOff]
            if (!OPAQUE[t] || (px >= 0 && px < W && OPAQUE[blocks[px | (z << 7) | yOff]])) {
              maskKey[row + lz] = 0
              continue
            }
            maskKey[row + lz] = packCell(x, y, z, t, f, sunlit)
            any = true
          }
        }
        if (!any) continue
        const fx = f === 0 ? x + 1 : x
        greedyMerge(CHUNK, hSlice, (i, j, rw, rh, key) => {
          const zs = z0 + i
          if (f === 0) emitQuad(fx, j, zs + rw, fx, j, zs, fx, j + rh, zs, fx, j + rh, zs + rw, 1, 0, 0, key, rw, rh)
          else emitQuad(fx, j, zs, fx, j, zs + rw, fx, j + rh, zs + rw, fx, j + rh, zs, -1, 0, 0, key, rw, rh)
        })
      }
    }

    // Caras +Y (2) y -Y (3): planos en y, máscara (x, z)
    for (let f = 2; f < 4; f++) {
      const ny = f === 2 ? 1 : -1
      const sunlit = ny > 0
      for (let y = 0; y <= yMax; y++) {
        const py = y + ny
        const yOff = y << 14
        const pyOff = py << 14
        let any = false
        for (let lz = 0; lz < CHUNK; lz++) {
          const z = z0 + lz
          const zOff = z << 7
          const row = lz * CHUNK
          for (let lx = 0; lx < CHUNK; lx++) {
            const x = x0 + lx
            const t = blocks[x | zOff | yOff]
            if (!OPAQUE[t] || (py >= 0 && py < H && OPAQUE[blocks[x | zOff | pyOff]])) {
              maskKey[row + lx] = 0
              continue
            }
            maskKey[row + lx] = packCell(x, y, z, t, f, sunlit)
            any = true
          }
        }
        if (!any) continue
        const fy = f === 2 ? y + 1 : y
        greedyMerge(CHUNK, CHUNK, (i, j, rw, rh, key) => {
          const xs = x0 + i
          const zs = z0 + j
          if (f === 2) emitQuad(xs, fy, zs + rh, xs + rw, fy, zs + rh, xs + rw, fy, zs, xs, fy, zs, 0, 1, 0, key, rw, rh)
          else emitQuad(xs, fy, zs, xs + rw, fy, zs, xs + rw, fy, zs + rh, xs, fy, zs + rh, 0, -1, 0, key, rw, rh)
        })
      }
    }

    // Caras +Z (4) y -Z (5): planos en z, máscara (x, y)
    for (let f = 4; f < 6; f++) {
      const nz = f === 4 ? 1 : -1
      const sunlit = nz * sun.z > 0
      for (let lz = 0; lz < CHUNK; lz++) {
        const z = z0 + lz
        const pz = z + nz
        const zOff = z << 7
        const pzOff = pz << 7
        let any = false
        for (let y = 0; y <= yMax; y++) {
          const yOff = y << 14
          const row = y * CHUNK
          for (let lx = 0; lx < CHUNK; lx++) {
            const x = x0 + lx
            const t = blocks[x | zOff | yOff]
            if (!OPAQUE[t] || (pz >= 0 && pz < D && OPAQUE[blocks[x | pzOff | yOff]])) {
              maskKey[row + lx] = 0
              continue
            }
            maskKey[row + lx] = packCell(x, y, z, t, f, sunlit)
            any = true
          }
        }
        if (!any) continue
        const fz = f === 4 ? z + 1 : z
        greedyMerge(CHUNK, hSlice, (i, j, rw, rh, key) => {
          const xs = x0 + i
          if (f === 4) emitQuad(xs, j, fz, xs + rw, j, fz, xs + rw, j + rh, fz, xs, j + rh, fz, 0, 0, 1, key, rw, rh)
          else emitQuad(xs + rw, j, fz, xs, j, fz, xs, j + rh, fz, xs + rw, j + rh, fz, 0, 0, -1, key, rw, rh)
        })
      }
    }

    if (!vCount) return null
    return {
      position: sPos.slice(0, vCount * 3),
      color: sCol.slice(0, vCount * 4),
      uv: sUv.slice(0, vCount * 2),
      normal: sNrm.slice(0, vCount * 3),
      occ: sOcc.slice(0, vCount * 2),
      tile: sTile.slice(0, vCount),
      index: vCount > 65535 ? sIdx.slice(0, iCount) : new Uint16Array(sIdx.subarray(0, iCount)),
    }
  }
}
