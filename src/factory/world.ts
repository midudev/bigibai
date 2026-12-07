import { Voxels, mulberry32 } from './voxels'

export const W = 128
export const H = 48
export const D = 128
// Altura a la que se pisa el suelo
export const G = 8
const C = 64
// Centro de la plaza de la aldea
const VX = 110
const VZ = 83
// Islas sueltas: el faro al suroeste y el Mundial de Desayunos al noreste
const ISLE = { x: 7, z: 119, r: 6 }
const BRUNCH = { x: 120, z: 7, r: 6 }
// Zonas de obras en las esquinas libres: centro, radio, celda de la isla donde nace el puente y hacia dónde va
const BUILD_ISLES = [
  { x: 10, z: 10, r: 24, bridge: [10, 24], dir: [1, 0] },
  { x: 117, z: 117, r: 24, bridge: [110, 117], dir: [0, -1] },
]

export const B = {
  AIR: 0,
  FLOOR_A: 1,
  FLOOR_B: 2,
  STEEL: 3,
  STEEL_LIGHT: 4,
  STEEL_DARK: 5,
  PIPE: 6,
  PIPE_BLUE: 7,
  CHOC: 8,
  CHOC_LIGHT: 9,
  GOLD: 10,
  RED: 11,
  GREEN: 12,
  CREAM: 13,
  GLOW: 14,
  WOOD: 15,
  PURPLE: 16,
  TEAL: 17,
  SNOW: 18,
  FRAME: 19,
  VAT: 20,
  BELT_XP: 21,
  BELT_XN: 22,
  BELT_ZP: 23,
  BELT_ZN: 24,
  BOUNCE: 25,
  GIFT: 26,
  LIQUID: 27,
  BRICK: 28,
  STONE: 29,
  DOOR_GLOW: 30,
  DOOR_CELL: 31,
  DARK_STONE: 32,
  ROOF_RED: 33,
  ROOF_BLUE: 34,
  GLASS: 35,
  ICE: 36,
  CANDY: 37,
  GINGER: 38,
  COBBLE: 39,
  COAL: 40,
  PINK: 41,
  FRAME_WOOD: 42,
  FRAME_STONE: 43,
  FRAME_GOLD: 44,
  FRAME_CANDY: 45,
  PLASTER: 46,
  TIMBER: 47,
  WINDOW: 48,
  TURRON: 49,
  STAR: 50,
  BAUBLE: 51,
  BENCH: 52,
  DOOR: 53,
  DOOR_OPEN: 54,
  CHEST: 55,
  TABLE: 56,
  NIGHTSTAND: 57,
  CHAIR: 58,
  SHELF: 59,
  SUPPLY: 60,
} as const

// Muebles: se dibujan como modelos y miran hacia quien los pone
export const FURNITURE: number[] = [B.BENCH, B.CHEST, B.TABLE, B.NIGHTSTAND, B.CHAIR, B.SHELF, B.SUPPLY]
// Hacia dónde mira el jugador, en cuartos de vuelta
export const FACING = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

interface BlockDef {
  color: number
  name: string
  glow?: boolean
  // No se puede picar
  fixed?: boolean
}

export const BLOCKS: Record<number, BlockDef> = {
  [B.FLOOR_A]: { color: 0x102a5e, name: 'Baldosa oscura' },
  [B.FLOOR_B]: { color: 0x16377a, name: 'Baldosa' },
  [B.STEEL]: { color: 0x1f4a8f, name: 'Acero azul' },
  [B.STEEL_LIGHT]: { color: 0x3a74c4, name: 'Acero claro' },
  [B.STEEL_DARK]: { color: 0x14306b, name: 'Acero oscuro' },
  [B.PIPE]: { color: 0xe8f1ff, name: 'Tubería' },
  [B.PIPE_BLUE]: { color: 0x2c62b8, name: 'Anilla' },
  [B.CHOC]: { color: 0x5a2d1a, name: 'Chocolate' },
  [B.CHOC_LIGHT]: { color: 0x7a4428, name: 'Chocolate con leche' },
  [B.GOLD]: { color: 0xf8b132, name: 'Oro' },
  [B.RED]: { color: 0xc8323c, name: 'Lazo rojo' },
  [B.GREEN]: { color: 0x1c7a45, name: 'Abeto' },
  [B.CREAM]: { color: 0xf2e6c9, name: 'Papel de regalo' },
  [B.GLOW]: { color: 0xffd97a, name: 'Farol', glow: true },
  [B.WOOD]: { color: 0x9a6b3a, name: 'Madera' },
  [B.PURPLE]: { color: 0x5b2fa0, name: 'Terciopelo' },
  [B.TEAL]: { color: 0x21c7b0, name: 'Luz turquesa', glow: true },
  [B.SNOW]: { color: 0xdfeaff, name: 'Nieve' },
  [B.FRAME]: { color: 0x6fa3e8, name: 'Marco', fixed: true },
  [B.VAT]: { color: 0xbfd8f5, name: 'Cuba' },
  [B.BELT_XP]: { color: 0x4a5d85, name: 'Cinta', fixed: true },
  [B.BELT_XN]: { color: 0x4a5d85, name: 'Cinta', fixed: true },
  [B.BELT_ZP]: { color: 0x4a5d85, name: 'Cinta', fixed: true },
  [B.BELT_ZN]: { color: 0x4a5d85, name: 'Cinta', fixed: true },
  [B.BOUNCE]: { color: 0xe0489a, name: 'Cama elástica' },
  [B.GIFT]: { color: 0xffffff, name: 'Regalo sorpresa' },
  [B.LIQUID]: { color: 0x5a2d1a, name: 'Chocolate fundido', fixed: true },
  [B.BRICK]: { color: 0xb5523c, name: 'Ladrillo' },
  [B.STONE]: { color: 0x9aa6c2, name: 'Piedra' },
  [B.DOOR_GLOW]: { color: 0xffd97a, name: 'Puerta', glow: true, fixed: true },
  [B.DOOR_CELL]: { color: 0, name: 'Puerta', fixed: true },
  [B.DARK_STONE]: { color: 0x474d70, name: 'Piedra del castillo' },
  [B.ROOF_RED]: { color: 0xc8323c, name: 'Teja roja' },
  [B.ROOF_BLUE]: { color: 0x2c62b8, name: 'Teja azul' },
  [B.GLASS]: { color: 0x9fdcf2, name: 'Cristal' },
  [B.ICE]: { color: 0xcfeaff, name: 'Hielo' },
  [B.CANDY]: { color: 0xffffff, name: 'Bastón de caramelo' },
  [B.GINGER]: { color: 0xb5733a, name: 'Galleta de jengibre' },
  [B.COBBLE]: { color: 0x6f7da6, name: 'Adoquín' },
  [B.COAL]: { color: 0x23263a, name: 'Carbón' },
  [B.PINK]: { color: 0xf08bb4, name: 'Glaseado' },
  [B.FRAME_WOOD]: { color: 0x6b4424, name: 'Marco de madera', fixed: true },
  [B.FRAME_STONE]: { color: 0xd3dbee, name: 'Marco de piedra', fixed: true },
  [B.FRAME_GOLD]: { color: 0xf8b132, name: 'Marco dorado', fixed: true },
  [B.FRAME_CANDY]: { color: 0xffffff, name: 'Marco de caramelo', fixed: true },
  [B.PLASTER]: { color: 0xeee2c8, name: 'Enlucido' },
  [B.TIMBER]: { color: 0x4f3220, name: 'Viga' },
  [B.WINDOW]: { color: 0xffbf5e, name: 'Ventana', glow: true },
  // Solo salen del taller
  [B.TURRON]: { color: 0xe2bf86, name: 'Turrón' },
  [B.STAR]: { color: 0xffe14a, name: 'Estrella', glow: true },
  [B.BAUBLE]: { color: 0xe23448, name: 'Bola de Navidad', glow: true },
  [B.BENCH]: { color: 0xa8743f, name: 'Mesa de trabajo' },
  [B.DOOR]: { color: 0x9a6b3a, name: 'Puerta de madera' },
  [B.DOOR_OPEN]: { color: 0x9a6b3a, name: 'Puerta de madera' },
  [B.CHEST]: { color: 0x8a5a2e, name: 'Baúl' },
  [B.TABLE]: { color: 0xc89a5e, name: 'Mesa' },
  [B.NIGHTSTAND]: { color: 0x9a6b3a, name: 'Mesita de noche' },
  [B.CHAIR]: { color: 0xc89a5e, name: 'Silla' },
  [B.SHELF]: { color: 0x6b4424, name: 'Estantería' },
  [B.SUPPLY]: { color: 0x9a6b3a, name: 'Almacén', fixed: true },
}

// Lo que da el almacén de las zonas de obras, sin límite
export const SUPPLIES = [
  B.WOOD, B.TIMBER, B.STONE, B.COBBLE, B.BRICK, B.DARK_STONE, B.PLASTER, B.SNOW, B.ICE,
  B.GLASS, B.ROOF_RED, B.ROOF_BLUE, B.STEEL, B.STEEL_LIGHT, B.STEEL_DARK, B.CHOC, B.CHOC_LIGHT, B.COAL,
  B.RED, B.CREAM, B.GREEN, B.PURPLE, B.PINK, B.GINGER, B.CANDY, B.GLOW, B.FLOOR_B,
]

// Lo que puede salir de un regalo sorpresa
export const LOOT = [B.GOLD, B.TEAL, B.PURPLE, B.RED, B.CREAM, B.BOUNCE, B.GLOW, B.CANDY, B.PINK]

export const BELT = { length: 88, speed: 2.5 }

// Cada estilo de puerta tiene su tamaño por defecto, sus hojas y su color
export const DOOR_STYLES = {
  panel: { w: 2, h: 3, leaves: 2, paint: 0xb8323c },
  candy: { w: 2, h: 3, leaves: 2, paint: 0xfbf4ec },
  porthole: { w: 2, h: 3, leaves: 1, paint: 0x4f74b0 },
  tall: { w: 2, h: 4, leaves: 2, paint: 0x6b3d24 },
  barn: { w: 3, h: 3, leaves: 2, paint: 0xb5322e },
  vault: { w: 3, h: 3, leaves: 1, paint: 0x3d4a66 },
  gate: { w: 3, h: 4, leaves: 2, paint: 0x7a4a26 },
  shutter: { w: 4, h: 4, leaves: 2, paint: 0x2f6fb8 },
} as const
export type DoorStyle = keyof typeof DOOR_STYLES
type Vec3 = [number, number, number]

export interface DoorSign {
  // Centro y semiejes del medallón
  c: Vec3
  u: Vec3
  v: Vec3
}

export interface DoorSlot {
  day: number
  style: DoorStyle
  w: number
  h: number
  leaves: number
  frame: number
  paint: number
  // Radio del medallón con el número
  badge: number
  // Celda de la jamba izquierda; el hueco sigue hacia la derecha de quien mira la puerta
  x: number
  y: number
  z: number
  nx: number
  nz: number
  angle: number
  // Centro del hueco
  cx: number
  cz: number
  signs: DoorSign[]
}

// Guirnalda de bombillas: de un extremo al otro, con su comba
export type Strand = [number, number, number, number, number, number, number]

export const at = (x: number, y: number, z: number) => x | (z << 7) | (y << 14)

export function beltPoint(d: number, out: { x: number; z: number }) {
  d = ((d % BELT.length) + BELT.length) % BELT.length
  const lo = C - 10.5
  const hi = C + 11.5
  if (d < 22) return (out.x = lo + d), (out.z = hi), out
  if (d < 44) return (out.x = hi), (out.z = hi - (d - 22)), out
  if (d < 66) return (out.x = hi - (d - 44)), (out.z = lo), out
  return (out.x = lo), (out.z = lo + (d - 66)), out
}

// Caminos de adoquín entre la plaza y cada edificio
const PATHS = [
  [62, 81, 66, 119], [62, 31, 66, 47], [104, 76, 116, 89], [101, 87, 103, 89], [117, 82, 117, 84], [39, 62, 47, 66], [81, 62, 88, 66], [88, 56, 91, 61],
  [40, 95, 61, 97], [58, 99, 61, 103], [33, 95, 40, 97], [33, 87, 35, 95], [67, 89, 71, 91],
  [67, 84, 79, 86], [67, 100, 99, 102], [29, 45, 47, 48], [48, 40, 61, 42], [20, 73, 24, 76],
  [20, 75, 40, 76], [39, 67, 41, 76], [67, 45, 99, 47], [91, 39, 93, 44], [40, 49, 42, 61],
  [42, 67, 43, 81],
]

export function generate() {
  const blocks = new Uint8Array(W * H * D)
  const rand = mulberry32(42)
  const doors: DoorSlot[] = []
  const coins: Vec3[] = []
  const lights: Strand[] = []
  // Tramo de guirnalda partido en trozos iguales, cada uno con su comba
  const strand = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, parts = 1) => {
    for (let i = 0; i < parts; i++) {
      const t0 = i / parts
      const t1 = (i + 1) / parts
      lights.push([
        ax + (bx - ax) * t0, ay + (by - ay) * t0, az + (bz - az) * t0,
        ax + (bx - ax) * t1, ay + (by - ay) * t1, az + (bz - az) * t1,
        sag,
      ])
    }
  }

  const get = (x: number, y: number, z: number) =>
    x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? blocks[at(x, y, z)] : B.AIR
  const set = (x: number, y: number, z: number, t: number) => {
    if (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D) blocks[at(x, y, z)] = t
  }
  const fill = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) set(x, y, z, t)
      }
    }
  }
  const ring = (x0: number, z0: number, x1: number, z1: number, y: number, t: number) => {
    fill(x0, y, z0, x1, y, z0, t)
    fill(x0, y, z1, x1, y, z1, t)
    fill(x0, y, z0, x0, y, z1, t)
    fill(x1, y, z0, x1, y, z1, t)
  }
  const cyl = (cx: number, cz: number, r: number, y0: number, y1: number, t: number) => {
    for (let z = cz - r; z <= cz + r; z++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.hypot(x - cx, z - cz) <= r + 0.5) fill(x, y0, z, x, y1, z, t)
      }
    }
  }
  // Media esfera hueca apoyada en y0
  const dome = (cx: number, y0: number, cz: number, r: number, pick: (x: number, y: number, z: number) => number) => {
    for (let y = y0; y <= y0 + r; y++) {
      for (let z = cz - r; z <= cz + r; z++) {
        for (let x = cx - r; x <= cx + r; x++) {
          const d = Math.hypot(x - cx, y - y0, z - cz)
          if (d <= r + 0.5 && d > r - 0.6) set(x, y, z, pick(x, y, z))
        }
      }
    }
  }
  const pyramid = (x0: number, z0: number, x1: number, z1: number, y: number, t: number) => {
    for (let i = 0; x0 + i <= x1 - i && z0 + i <= z1 - i; i++) fill(x0 + i, y + i, z0 + i, x1 - i, y + i, z1 - i, t)
  }
  const coin = (x: number, y: number, z: number) => coins.push([x + 0.5, y + 0.5, z + 0.5])
  const hash = (x: number, y: number, z: number) => (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % 97

  // Colina del castillo: terrazas de un bloque que se suben a saltos
  const hill = (x: number, z: number) => Math.max(0, 4 - Math.max(46 - x, x - 81, 12 - z, z - 36, 0))

  // Isla flotante: nieve, baldosas en la plaza, adoquín en los caminos y chocolate bajo el suelo.
  // Al este se ensancha para la aldea y su borde sube en terrazas
  const pathMap = new Uint8Array(W * D)
  for (const [x0, z0, x1, z1] of PATHS) {
    for (let z = z0; z <= z1; z++) {
      const zOff = z << 7
      for (let x = x0; x <= x1; x++) pathMap[x | zOff] = 1
    }
  }
  for (let z = 0; z < D; z++) {
    const zOff = z << 7
    for (let x = 0; x < W; x++) {
      const dx = x - 63.5
      const dz = z - 63.5
      const angle = Math.atan2(dz, dx)
      const bulge = 7 * Math.exp(-(((angle - 0.4) / 0.38) ** 2))
      const edge = 57 + Math.sin(angle * 5) * 2 + Math.sin(angle * 11 + 1) + bulge
      const r = Math.hypot(dx, dz)
      if (r > edge) continue
      const terrace = bulge > 1.5 && x > VX + 2 ? Math.max(0, Math.min(3, Math.floor((r - edge + 8) / 2.4))) : 0
      const level = G + hill(x, z) + terrace
      const plaza = Math.abs(dx) < 17 && Math.abs(dz) < 17
      const top = plaza ? (((x >> 1) + (z >> 1)) % 2 ? B.FLOOR_A : B.FLOOR_B) : pathMap[x | zOff] ? B.COBBLE : B.SNOW
      for (let y = Math.max(0, Math.round(7 - (edge - r) * 1.2)); y < level; y++) {
        set(x, y, z, y === level - 1 ? top : y >= 4 ? B.CHOC : B.STEEL_DARK)
      }
    }
  }

  // Hueco de una puerta: celdas invisibles, fondo iluminado y marco irrompible. El pórtico y el medallón
  // con el número son modelos que se montan sobre la fachada
  const door = (
    day: number, style: DoorStyle, x: number, y: number, z: number, nx: number, nz: number,
    opts: { frame?: number; w?: number; h?: number; paint?: number; badge?: number } = {}
  ) => {
    const def = DOOR_STYLES[style]
    const { frame = B.FRAME, w = def.w, h = def.h, paint = def.paint } = opts
    const rx = nz
    const rz = -nx
    for (let k = -1; k <= w; k++) {
      const px = x + rx * k
      const pz = z + rz * k
      for (let dy = 0; dy <= h; dy++) {
        if (k < 0 || k === w || dy === h) set(px, y + dy, pz, frame)
        else {
          set(px, y + dy, pz, B.DOOR_CELL)
          set(px - nx, y + dy, pz - nz, B.DOOR_GLOW)
        }
      }
    }
    const cx = x + 0.5 + (rx * (w - 1)) / 2
    const cz = z + 0.5 + (rz * (w - 1)) / 2
    const badge = opts.badge ?? (w <= 2 ? 1 : w === 3 ? 1.2 : 1.4)
    // Medallón medio bloque por delante de la fachada, apoyado en el dintel
    const by = y + h + 0.2 + badge
    const sign: DoorSign = { c: [cx + nx, by, cz + nz], u: [rx * badge, 0, rz * badge], v: [0, badge, 0] }
    doors.push({ day, style, w, h, leaves: def.leaves, frame, paint, badge, x, y, z, nx, nz, angle: Math.atan2(nx, nz), cx, cz, signs: [sign] })
  }
  const lamp = (x: number, z: number, y = G) => {
    fill(x, y, z, x, y + 2, z, B.STEEL_LIGHT)
    set(x, y + 3, z, B.GLOW)
  }
  const fir = (x: number, z: number, withCoin = false) => {
    if (get(x, G - 1, z) !== B.SNOW || get(x, G, z) !== B.AIR) return
    fill(x, G, z, x, G + 1, z, B.WOOD)
    fill(x - 2, 10, z - 2, x + 2, 10, z + 2, B.GREEN)
    fill(x - 1, 11, z - 1, x + 1, 12, z + 1, B.GREEN)
    set(x, 13, z, B.GREEN)
    set(x, 14, z, B.GOLD)
    set(x - 2, 10, z - 2, B.RED)
    set(x + 2, 10, z + 2, B.TEAL)
    if (withCoin) coin(x, 15, z)
  }

  // Río de chocolate: nace en la cascada de la torre y cae por el borde de la isla
  for (let x = 4; x <= 57; x++) {
    for (const z of [50, 51]) {
      if (get(x, 7, z)) set(x, 7, z, B.LIQUID)
      else if (get(x + 1, 7, z)) fill(x, 0, z, x, 7, z, B.LIQUID)
    }
  }
  fill(56, 7, 52, 57, 7, 57, B.LIQUID)
  fill(40, 7, 50, 42, 7, 51, B.WOOD)
  fill(30, 7, 50, 34, 7, 51, B.WOOD)

  // Torre central: sala secreta, conducto de chocolate y cuba
  fill(C - 5, G, C - 5, C + 5, 13, C + 5, B.STEEL)
  fill(C - 4, G, C - 4, C + 4, 12, C + 4, B.AIR)
  fill(C - 5, 13, C - 5, C + 5, 13, C + 5, B.STEEL_LIGHT)
  ring(C - 5, C - 5, C + 5, C + 5, G, B.STEEL_DARK)
  ring(C - 5, C - 5, C + 5, C + 5, 13, B.GOLD)
  for (const c of [C - 5, C + 5]) {
    for (const e of [C - 5, C + 5]) {
      fill(c, G, e, c, 12, e, B.STEEL_DARK)
      set(c, 14, e, B.GLOW)
    }
  }
  // Ventanales encendidos a los lados de cada puerta
  for (const o of [-4, -3, 3, 4]) {
    for (const [x, z] of [[C + o, C - 5], [C + o, C + 5], [C - 5, C + o], [C + 5, C + o]]) {
      fill(x, 10, z, x, 11, z, B.WINDOW)
      set(x, 9, z, B.STEEL_DARK)
      set(x, 12, z, B.STEEL_DARK)
    }
  }
  door(12, 'gate', C - 1, G, C + 5, 0, 1, { frame: B.FRAME_GOLD, paint: 0x9c2a2a })
  door(2, 'vault', C + 1, G, C - 5, 0, -1)
  door(5, 'panel', C + 5, G, C + 1, 1, 0, { w: 3, paint: 0x2f8a55, frame: B.FRAME_GOLD })
  door(15, 'porthole', C - 5, G, C - 1, -1, 0, { w: 3 })
  fill(C - 3, 14, C - 3, C + 3, 26, C + 3, B.PIPE)
  for (const y of [16, 20, 24]) ring(C - 3, C - 3, C + 3, C + 3, y, B.PIPE_BLUE)
  fill(C - 5, 27, C - 5, C + 5, 27, C + 5, B.STEEL_LIGHT)
  for (let y = 28; y <= 31; y++) ring(C - 5, C - 5, C + 5, C + 5, y, y === 31 ? B.CHOC : B.VAT)
  for (let i = 0; i < 26; i++) {
    const along = C - 5 + Math.floor(rand() * 11)
    const side = Math.floor(rand() * 4)
    const drop = 30 - Math.floor(rand() * 2)
    const [x, z] = side === 0 ? [along, C - 5] : side === 1 ? [along, C + 5] : side === 2 ? [C - 5, along] : [C + 5, along]
    fill(x, drop, z, x, 30, z, B.CHOC)
  }
  fill(C - 4, 28, C - 4, C + 4, 30, C + 4, B.LIQUID)
  fill(C - 2, 13, C - 2, C + 2, 27, C + 2, B.LIQUID)

  // Cascadas de chocolate: se puede subir nadando hasta la cuba
  for (const sg of [1, -1]) {
    const f = C + 6 * sg
    fill(f, G, f, f, 32, f, B.LIQUID)
    fill(Math.min(f, f + sg), 7, Math.min(f, f + sg), Math.max(f, f + sg), 7, Math.max(f, f + sg), B.LIQUID)
    coin(f + sg, G, f + sg)
  }

  // Cinta transportadora que rodea la torre
  for (let i = C - 11; i <= C + 11; i++) {
    set(i, 7, C + 11, B.BELT_XP)
    set(C + 11, 7, i, B.BELT_ZN)
    set(i, 7, C - 11, B.BELT_XN)
    set(C - 11, 7, i, B.BELT_ZP)
  }
  set(C - 11, 7, C + 11, B.BELT_XP)

  // Camas elásticas para subir a la azotea de la torre
  set(C + 6, 7, C - 6, B.BOUNCE)
  set(C - 6, 7, C + 6, B.BOUNCE)
  coin(C - 4, 14, C + 4)
  coin(C + 4, 14, C - 4)
  coin(C, 32, C - 5)
  coin(C, 32, C + 5)
  coin(C - 3, G, C - 3)

  // Arco de entrada de bastones de caramelo
  for (const x of [59, 69]) fill(x, G, 108, x, 14, 108, B.CANDY)
  fill(59, 15, 108, 69, 15, 108, B.CANDY)
  for (let x = 60; x <= 68; x++) set(x, 14, 108, x % 2 ? B.GREEN : x % 4 ? B.RED : B.GOLD)
  set(64, 16, 108, B.GOLD)
  set(64, 17, 108, B.GLOW)
  for (const x of [58, 70]) set(x, 15, 108, B.GLOW)

  // Casa de jengibre: tejado de tableta con glaseado y chimenea
  fill(36, G, 82, 48, 12, 94, B.GINGER)
  fill(37, G, 83, 47, 12, 93, B.AIR)
  fill(37, 7, 83, 47, 7, 93, B.WOOD)
  for (const x of [36, 48]) for (const z of [82, 94]) fill(x, G, z, x, 12, z, B.CHOC)
  for (let i = 0; i <= 7; i++) {
    fill(35 + i, 13 + i, 82, 49 - i, 13 + i, 94, B.CHOC_LIGHT)
    for (const z of [82, 94]) {
      if (i < 7) fill(36 + i, 13 + i, z, 48 - i, 13 + i, z, B.GINGER)
      set(35 + i, 13 + i, z, B.SNOW)
      set(49 - i, 13 + i, z, B.SNOW)
    }
  }
  fill(35, 13, 81, 35, 13, 95, B.SNOW)
  fill(49, 13, 81, 49, 13, 95, B.SNOW)
  // Gominolas en el borde del tejado, apartadas de los medallones de las puertas
  for (let x = 37; x <= 47; x += 2) {
    if (Math.abs(x - 42) < 3) continue
    set(x, 13, 95, [B.RED, B.TEAL, B.GOLD, B.PINK][(x >> 1) % 4])
    set(x, 13, 81, [B.PINK, B.GOLD, B.TEAL, B.RED][(x >> 1) % 4])
  }
  // Esquinas de bastón de caramelo, glaseado bajo el tejado y botones de gominola
  for (const x of [36, 48]) for (const z of [82, 94]) fill(x, G, z, x, 12, z, B.CANDY)
  ring(36, 82, 48, 94, 12, B.CREAM)
  for (let i = 37; i <= 47; i++) {
    if (i % 2) continue
    for (const z of [82, 94]) set(i, 11, z, B.PINK)
  }
  for (let z = 83; z <= 93; z++) {
    if (z % 2) continue
    for (const x of [36, 48]) set(x, 11, z, B.PINK)
  }
  // Ventanas con alféizar de glaseado
  for (const z of [82, 94]) {
    for (const x0 of [37, 46]) {
      fill(x0, 9, z, x0 + 1, 10, z, B.WINDOW)
      fill(x0, G, z, x0 + 1, G, z, B.CREAM)
    }
  }
  for (const z of [85, 86, 89, 90]) {
    for (const x of [36, 48]) {
      fill(x, 9, z, x, 10, z, B.WINDOW)
      set(x, G, z, B.CREAM)
    }
  }
  for (let z = 82; z <= 94; z += 2) set(42, 21, z, [B.RED, B.TEAL, B.GOLD, B.PINK, B.GREEN][(z >> 1) % 5])
  set(42, 16, 94, B.GLOW)
  set(42, 16, 82, B.GLOW)
  set(42, 18, 94, B.PINK)
  fill(45, 15, 86, 46, 19, 87, B.BRICK)
  fill(45, 20, 86, 46, 20, 87, B.SNOW)
  door(7, 'barn', 41, G, 94, 0, 1, { frame: B.FRAME_CANDY, paint: 0xd8323e })
  door(4, 'candy', 43, G, 82, 0, -1, { w: 3, frame: B.FRAME_CANDY })
  // Piruletas en el jardín
  for (const [x, z, t] of [[37, 99, B.PINK], [47, 99, B.TEAL], [34, 92, B.RED]]) {
    fill(x, G, z, x, G + 2, z, B.CANDY)
    fill(x - 1, G + 3, z, x + 1, G + 5, z, t)
    set(x, G + 4, z, B.CREAM)
  }

  // El regalo gigante: de su tapa asoma Ibai
  fill(80, G, 80, 90, 15, 90, B.CREAM)
  fill(81, G, 81, 89, 14, 89, B.AIR)
  for (let y = G; y <= 15; y++) {
    for (let i = 80; i <= 90; i++) {
      if ((i + y) % 4 === 0 && y % 3 === 1) for (const e of [80, 90]) set(i, y, e, B.GOLD), set(e, y, i, B.GOLD)
    }
  }
  for (const e of [80, 90]) {
    fill(84, G, e, 86, 15, e, B.RED)
    fill(e, G, 84, e, 15, 86, B.RED)
  }
  fill(79, 16, 79, 91, 17, 91, B.CREAM)
  fill(84, 16, 79, 86, 17, 91, B.RED)
  fill(79, 16, 84, 91, 17, 86, B.RED)
  // Lazo con dos lazadas a los lados de Ibai
  for (const s of [-1, 1]) {
    for (let i = 2; i <= 5; i++) {
      for (let y = 18; y <= 21; y++) {
        const edge = i === 2 || i === 5 || y === 18 || y === 21
        if (edge && !((i === 2 || i === 5) && (y === 18 || y === 21))) fill(85 + s * i, y, 84, 85 + s * i, y, 86, B.RED)
      }
    }
  }
  door(19, 'tall', 80, G, 84, -1, 0, { w: 3, frame: B.FRAME_GOLD, paint: 0x9c2a2a })
  coin(82, 18, 82)
  coin(88, 18, 88)

  // Casetas del mercadillo: la puerta en el piñón y un mostrador con toldo a un lado
  const chalet = (x0: number, z0: number, x1: number, z1: number, east: boolean, wall: number, post: number, roof: number, stripe: number) => {
    fill(x0, G, z0, x1, 11, z1, wall)
    fill(x0 + 1, G, z0 + 1, x1 - 1, 11, z1 - 1, B.AIR)
    fill(x0 + 1, 7, z0 + 1, x1 - 1, 7, z1 - 1, B.WOOD)
    for (const x of [x0, x1]) for (const z of [z0, z1]) fill(x, G, z, x, 11, z, post)
    ring(x0, z0, x1, z1, 11, post)
    for (let i = 0; z0 - 1 + i <= z1 + 1 - i; i++) {
      const y = 12 + i
      const za = z0 - 1 + i
      const zb = z1 + 1 - i
      fill(x0, y, za, x1, y, zb, roof)
      if (zb - za >= 2) for (const x of [x0, x1]) fill(x, y, za + 1, x, y, zb - 1, wall)
    }
    const back = east ? x0 : x1
    const cz = Math.floor((z0 + z1) / 2)
    set(back, 13, cz, B.WINDOW)
    // Mostrador al norte con toldo de rayas, golosinas y un farol dentro
    fill(x0 + 1, 9, z0, x1 - 1, 10, z0, B.AIR)
    for (let x = x0 + 1; x <= x1 - 1; x++) {
      fill(x, 11, z0 - 2, x, 11, z0 - 1, x % 2 ? stripe : B.CREAM)
      set(x, G, z0 + 1, [B.GIFT, B.PINK, B.CHOC_LIGHT, B.TEAL, B.GOLD][(x * 3) % 5])
    }
    set(x0 + 1, 10, z0 + 2, B.GLOW)
    set(x1 - 1, 10, z0 + 2, B.GLOW)
  }
  chalet(52, 98, 57, 104, true, B.WOOD, B.TIMBER, B.ROOF_RED, B.RED)
  door(1, 'panel', 57, G, 102, 1, 0, { w: 3, frame: B.FRAME_WOOD, paint: 0x2f8a55 })
  set(58, G, 104, B.GIFT)
  chalet(72, 87, 77, 93, false, B.PURPLE, B.GOLD, B.ROOF_BLUE, B.GREEN)
  door(6, 'candy', 72, G, 89, -1, 0, { w: 3, frame: B.FRAME_CANDY })
  set(71, G, 86, B.GIFT)

  // Nave de empaquetado: tejado a dos aguas, chimeneas y una caseta en la azotea
  fill(16, G, 56, 38, 14, 72, B.STEEL)
  fill(17, G, 57, 37, 14, 71, B.AIR)
  ring(16, 56, 38, 72, 11, B.STEEL_LIGHT)
  for (let i = 0; i < 3; i++) {
    fill(16, 15 + i, 56 + i * 2, 38, 15 + i, 72 - i * 2, B.STEEL_LIGHT)
    for (let x = 16; x <= 38; x += 4) fill(x, 15 + i, 56 + i * 2, x, 15 + i, 72 - i * 2, B.PIPE_BLUE)
  }
  // Pilastras oscuras, zócalo y ventanales encendidos
  ring(16, 56, 38, 72, G, B.STEEL_DARK)
  ring(16, 56, 38, 72, 14, B.STEEL_DARK)
  for (let x = 18; x <= 36; x += 4) for (const z of [56, 72]) fill(x, G, z, x, 14, z, B.STEEL_DARK)
  for (let z = 58; z <= 70; z += 4) for (const x of [16, 38]) fill(x, G, z, x, 14, z, B.STEEL_DARK)
  for (let x = 19; x <= 35; x += 4) {
    for (const z of [56, 72]) {
      if (z === 72 && x === 23) continue
      fill(x, 12, z, x + 1, 13, z, B.WINDOW)
    }
  }
  for (let z = 59; z <= 67; z += 4) fill(16, 12, z, 16, 13, z + 1, B.WINDOW)
  for (const z of [60, 68]) fill(38, G, z, 38, 13, z, z === 60 ? B.GOLD : B.COAL)
  door(21, 'shutter', 38, G, 66, 1, 0, { paint: 0xd8572a, frame: B.FRAME_GOLD })
  door(9, 'porthole', 22, G, 72, 0, 1, { w: 3 })
  // Caseta de la azotea con tejado a dos aguas y la puerta en el piñón
  fill(23, 18, 61, 28, 21, 67, B.BRICK)
  fill(24, 18, 62, 27, 21, 66, B.AIR)
  for (const x of [23, 28]) for (const z of [61, 67]) fill(x, 18, z, x, 21, z, B.STONE)
  for (let i = 0; 60 + i <= 68 - i; i++) {
    fill(23, 22 + i, 60 + i, 28, 22 + i, 68 - i, B.ROOF_RED)
    if (68 - i - (60 + i) >= 2) for (const x of [23, 28]) fill(x, 22 + i, 61 + i, x, 22 + i, 67 - i, B.BRICK)
  }
  set(23, 23, 64, B.WINDOW)
  for (const z of [62, 66]) fill(25, 19, z === 62 ? 61 : 67, 26, 20, z === 62 ? 61 : 67, B.WINDOW)
  door(17, 'panel', 28, 18, 65, 1, 0, { w: 3, frame: B.FRAME_STONE, paint: 0x5b2fa0 })
  for (let i = 0; i <= 7; i++) fill(37 - i, G, 54, 37 - i, G + i, 55, B.STEEL_DARK)
  fill(19, 16, 59, 20, 23, 60, B.PIPE)
  fill(19, 21, 59, 20, 21, 60, B.PIPE_BLUE)
  fill(34, 16, 68, 35, 21, 69, B.PIPE)
  fill(34, 19, 68, 35, 19, 69, B.PIPE_BLUE)
  for (const [x, y, z] of [[20, 26, 60], [21, 28, 61], [35, 24, 69], [36, 26, 69]]) fill(x, y, z, x + 1, y, z + 1, B.SNOW)
  fill(40, G, 58, 41, G, 59, B.WOOD)
  set(40, G + 1, 58, B.WOOD)
  set(41, G + 1, 59, B.GIFT)
  set(15, 7, 62, B.BOUNCE)
  coin(22, 18, 58)
  coin(32, 18, 70)
  coin(20, 24, 60)

  // Silos de leche, cacao y fresa unidos por una pasarela
  const silo = (x: number, z: number, top: number, band: number) => {
    cyl(x, z, 4, G, top, B.VAT)
    for (let y = G + 3; y < top; y += 4) cyl(x, z, 4, y, y, band)
  }
  // Cada silo luce lo que guarda: manchas de vaca, chorretones de cacao y hojas de fresa
  const shell = (x: number, z: number, y0: number, y1: number, paint: (x: number, y: number, z: number) => number) => {
    for (let y = y0; y <= y1; y++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const d = Math.hypot(dx, dz)
          if (d > 4.5 || d <= 3.4) continue
          const t = paint(x + dx, y, z + dz)
          if (t) set(x + dx, y, z + dz, t)
        }
      }
    }
  }
  silo(96, 58, 19, B.CREAM)
  shell(96, 58, G, 19, (x, y, z) => (get(x, y, z) === B.VAT && hash(x >> 1, y >> 1, z >> 1) < 22 ? B.COAL : 0))
  cyl(96, 58, 3, 20, 20, B.VAT)
  cyl(96, 58, 2, 21, 21, B.VAT)
  set(96, 22, 58, B.GOLD)
  silo(106, 66, 23, B.CHOC_LIGHT)
  shell(106, 66, 18, 23, (x, y, z) => (y >= 23 - (hash(x, 0, z) % 5) ? B.CHOC : 0))
  cyl(106, 66, 3, 24, 24, B.CHOC)
  cyl(106, 66, 2, 25, 25, B.VAT)
  set(106, 26, 66, B.GLOW)
  silo(96, 74, 17, B.PINK)
  shell(96, 74, G, 16, (x, y, z) => (get(x, y, z) === B.VAT && hash(x, y, z) < 9 ? B.GOLD : 0))
  cyl(96, 74, 4, 17, 17, B.RED)
  cyl(96, 74, 3, 18, 18, B.GREEN)
  for (const [dx, dz] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [-3, 3], [3, -3]]) set(96 + dx, 18, 74 + dz, B.GREEN)
  fill(96, 19, 74, 96, 20, 74, B.GREEN)
  set(96, 21, 74, B.TEAL)
  fill(94, 13, 63, 97, 13, 69, B.STEEL_LIGHT)
  fill(98, 13, 65, 101, 13, 67, B.STEEL_LIGHT)
  for (const z of [63, 69]) set(94, 14, z, B.PIPE_BLUE)
  for (let i = 0; i <= 4; i++) fill(89 + i, G, 65, 89 + i, G + i, 67, B.STEEL_DARK)
  door(11, 'vault', 92, G, 57, -1, 0, { frame: B.FRAME_GOLD })
  door(22, 'porthole', 102, 14, 65, -1, 0, { w: 3 })
  // Tubería transitable del silo a la torre
  for (let x = 68; x <= 95; x++) set(x, 19, 62, x % 4 === 2 ? B.PIPE_BLUE : B.PIPE)
  fill(80, G, 61, 80, 18, 61, B.STEEL_LIGHT)
  set(100, 7, 54, B.BOUNCE)
  coin(74, 20, 62)
  coin(84, 20, 62)
  coin(96, 23, 58)
  coin(96, 14, 66)
  coin(106, 27, 66)

  // Tren de juguete: locomotora y dos vagones, cada uno con su puerta
  for (let x = 72; x <= 104; x++) {
    set(x, 7, 97, B.STEEL_LIGHT)
    set(x, 7, 99, B.STEEL_LIGHT)
    set(x, 7, 98, x % 2 ? B.WOOD : B.CHOC)
  }
  // Vagones con chasis, ventanillas, franja dorada y techo que no tapa el medallón de la puerta
  const wagon = (x0: number, x1: number, body: number, roof: number) => {
    fill(x0, G, 97, x1, 12, 99, body)
    fill(x0, G, 97, x1, G, 99, B.COAL)
    for (const z of [97, 99]) fill(x0, 12, z, x1, 12, z, B.GOLD)
    fill(x0, 13, 96, x1, 13, 99, roof)
    fill(x0 + 1, 14, 97, x1 - 1, 14, 98, roof)
    for (const x of [x0 + 1, x1 - 1]) {
      fill(x, 10, 97, x, 11, 97, B.WINDOW)
      fill(x, 10, 99, x, 11, 99, B.WINDOW)
    }
    for (let x = x0 + 2; x <= x1 - 2; x += 2) fill(x, 10, 97, x, 11, 97, B.WINDOW)
    set(x1 + 1, G, 98, B.STEEL_DARK)
  }
  wagon(75, 82, B.PURPLE, B.GOLD)
  set(78, 15, 98, B.GIFT)
  fill(80, 15, 97, 81, 15, 98, B.CREAM)
  set(80, 16, 98, B.RED)
  wagon(84, 91, B.GREEN, B.CREAM)
  // Locomotora: cabina, caldera con anillas, chimenea, faro y quitanieves
  fill(93, G, 97, 96, 13, 99, B.RED)
  fill(93, G, 97, 96, G, 99, B.COAL)
  fill(92, 14, 96, 97, 14, 99, B.COAL)
  fill(93, 15, 97, 96, 15, 98, B.COAL)
  for (const z of [97, 99]) fill(93, 12, z, 96, 12, z, B.GOLD)
  fill(97, G, 97, 101, 11, 99, B.RED)
  fill(97, G, 97, 101, G, 99, B.COAL)
  fill(97, 12, 98, 101, 12, 98, B.RED)
  for (const x of [98, 100]) {
    for (const z of [97, 99]) fill(x, G + 1, z, x, 11, z, B.GOLD)
    set(x, 12, 98, B.GOLD)
  }
  set(98, 13, 98, B.GOLD)
  fill(100, 13, 98, 100, 15, 98, B.COAL)
  set(100, 16, 98, B.GOLD)
  for (const [x, y] of [[100, 18], [101, 20], [102, 22], [103, 23]]) set(x, y, 98, B.SNOW)
  fill(102, G, 97, 102, 11, 99, B.STEEL)
  set(102, 10, 98, B.GLOW)
  fill(103, G, 97, 103, G, 99, B.STEEL_DARK)
  for (const z of [97, 99]) fill(94, 10, z, 95, 11, z, B.WINDOW)
  door(10, 'panel', 78, G, 99, 0, 1, { frame: B.FRAME_GOLD, paint: 0x2456b8 })
  door(20, 'candy', 87, G, 99, 0, 1, { frame: B.FRAME_CANDY })
  door(16, 'porthole', 94, G, 99, 0, 1, { frame: B.FRAME_GOLD, paint: 0x2f3a52 })
  coin(87, 15, 98)
  coin(95, 16, 98)

  // Torre del reloj: mirador a media altura y campanario
  fill(28, G, 38, 34, 27, 44, B.BRICK)
  for (const x of [28, 34]) for (const z of [38, 44]) fill(x, G, z, x, 27, z, B.STONE)
  for (const y of [12, 22, 27]) ring(28, 38, 34, 44, y, B.STONE)
  for (const [x, z, ux, uz] of [[31, 44, 1, 0], [31, 38, 1, 0], [28, 41, 0, 1], [34, 41, 0, 1]]) {
    for (let i = -1; i <= 1; i++) fill(x + ux * i, 24, z + uz * i, x + ux * i, 26, z + uz * i, B.CREAM)
    set(x, 25, z, B.GOLD)
    set(x, 26, z, B.COAL)
    set(x + ux, 25, z + uz, B.COAL)
    // Ventanas altas encendidas en el fuste, salvo donde sale el mirador
    if (x === 34) continue
    fill(x, 15, z, x, 18, z, B.WINDOW)
    set(x, 14, z, B.STONE)
    set(x, 19, z, B.STONE)
  }
  fill(27, 28, 37, 35, 28, 45, B.STONE)
  for (const x of [28, 34]) for (const z of [38, 44]) fill(x, 29, z, x, 31, z, B.STONE)
  fill(31, 30, 41, 31, 31, 41, B.GOLD)
  set(31, 29, 41, B.GLOW)
  pyramid(27, 37, 35, 45, 32, B.ROOF_BLUE)
  set(31, 37, 41, B.GOLD)
  fill(35, 16, 37, 38, 16, 45, B.STONE)
  for (const z of [37, 45]) fill(35, 17, z, 38, 17, z, B.WOOD)
  for (const z of [38, 39, 43, 44]) set(38, 17, z, B.WOOD)
  for (const z of [37, 45]) set(38, 18, z, B.GLOW)
  for (const z of [37, 41, 45]) set(35, 15, z, B.STONE)
  for (let i = 0; i <= 8; i++) {
    fill(47 - i, Math.max(G, G + i - 1), 40, 47 - i, G + i, 42, B.STONE)
    if (i % 3 === 0 && i) fill(47 - i, G, 41, 47 - i, G + i, 41, B.STONE)
  }
  door(23, 'tall', 30, G, 44, 0, 1, { w: 3, frame: B.FRAME_STONE })
  door(18, 'tall', 34, 17, 42, 1, 0, { w: 3, frame: B.FRAME_STONE, paint: 0x2456b8 })
  set(27, G + 3, 46, B.GLOW)
  coin(36, 17, 38)
  coin(31, 38, 41)

  // Castillo del Rey Carbón en lo alto de la colina
  const K = 12
  fill(54, K, 16, 73, 21, 30, B.DARK_STONE)
  fill(55, K, 17, 72, 20, 29, B.AIR)
  for (let x = 54; x <= 73; x += 2) for (const z of [16, 30]) set(x, 22, z, B.DARK_STONE)
  for (let z = 16; z <= 30; z += 2) for (const x of [54, 73]) set(x, 22, z, B.DARK_STONE)
  for (const [x, z, top] of [[54, 16, 24], [73, 16, 27], [54, 30, 24], [73, 30, 24]]) {
    fill(x - 2, K, z - 2, x + 2, top, z + 2, B.DARK_STONE)
    for (const i of [-2, 0, 2]) for (const j of [-2, 0, 2]) if (i || j) set(x + i, top + 1, z + j, B.DARK_STONE)
    pyramid(x - 1, z - 1, x + 1, z + 1, top + 1, z === 30 ? B.ROOF_RED : B.ROOF_BLUE)
    set(x, top + 3, z, B.GOLD)
    for (const y of [16, 20]) set(x, y, z + (z === 30 ? 2 : -2), B.GLOW)
  }
  // Zócalo de carbón, almenas con piedra clara y estandartes junto a la gran puerta
  fill(54, K, 30, 73, K, 30, B.COAL)
  for (let x = 54; x <= 73; x += 2) set(x, 22, 30, B.STONE)
  for (const x of [57, 70]) fill(x, 16, 30, x, 18, 30, B.WINDOW)
  for (const x of [59, 68]) {
    fill(x, 14, 30, x, 20, 30, B.PURPLE)
    set(x, 21, 30, B.GOLD)
    set(x, 17, 30, B.GOLD)
  }
  door(24, 'gate', 62, K, 30, 0, 1, { w: 4, h: 5, badge: 1.6, frame: B.FRAME_GOLD, paint: 0x4a2c5e })
  fill(68, 22, 14, 70, 26, 18, B.AIR)
  door(13, 'tall', 71, 22, 15, -1, 0, { w: 3, frame: B.FRAME_STONE, paint: 0x3d4a66 })
  for (let i = 0; i <= 8; i++) fill(52, K, 27 - i, 53, K + i, 27 - i, B.STONE)
  fill(54, 22, 18, 54, 22, 20, B.AIR)
  // La corona, en la azotea
  fill(63, 22, 22, 65, 22, 24, B.PURPLE)
  ring(63, 22, 65, 24, 23, B.GOLD)
  for (const x of [63, 65]) for (const z of [22, 24]) set(x, 24, z, B.GOLD)
  set(64, 23, 23, B.RED)
  for (const x of [59, 68]) lamp(x, 34, K)
  coin(64, 22, 27)
  coin(54, 28, 30)

  // Abeto gigante con una puerta en el tronco
  fill(90, G, 34, 94, 15, 38, B.WOOD)
  const rings = [9, 8, 8, 7, 7, 6, 5, 5, 4, 3, 3, 2, 1, 1]
  rings.forEach((r, i) => {
    const y = 14 + i
    for (let z = 36 - r; z <= 36 + r; z++) {
      for (let x = 92 - r; x <= 92 + r; x++) {
        const d = Math.hypot(x - 92, z - 36)
        if (d > r + 0.4) continue
        const rim = d > r - 0.8
        const n = hash(x, y, z)
        set(x, y, z, rim && n < 9 ? [B.RED, B.GOLD, B.TEAL][n % 3] : rim && n < 34 ? B.SNOW : B.GREEN)
      }
    }
  })
  set(92, 28, 36, B.GOLD)
  set(92, 29, 36, B.GLOW)
  door(8, 'panel', 91, G, 38, 0, 1, { w: 3, frame: B.FRAME_WOOD, paint: 0x2f8a55 })
  set(89, G, 40, B.GIFT)
  fill(95, G, 40, 96, G, 41, B.CREAM)
  set(95, G + 1, 40, B.RED)
  coin(92, 30, 36)
  coin(88, G, 42)

  // Iglú con túnel de entrada
  dome(108, G, 46, 5, (x, y, z) => (hash(x, y, z) < 30 ? B.SNOW : B.ICE))
  fill(99, G, 44, 103, 11, 48, B.SNOW)
  for (let x = 100; x <= 103; x++) {
    set(x, 11, 44, B.AIR)
    set(x, 11, 48, B.AIR)
    set(x, 12, 46, B.ICE)
  }
  for (const [x, z] of [[108, 42], [108, 50], [112, 46]]) fill(x, 10, z, x, 11, z, B.TEAL)
  door(14, 'panel', 99, G, 45, -1, 0, { w: 3, frame: B.FRAME_STONE, paint: 0x2f6fb8 })
  set(108, 14, 46, B.TEAL)
  coin(108, 15, 46)

  // Invernadero de cristal
  dome(23, G, 88, 6, (x, y, z) =>
    x === 23 || z === 88 || y === G ? B.STEEL_LIGHT : hash(x, y, z) < 12 ? B.GLOW : B.GLASS
  )
  // Vestíbulo con frontón de cristal
  fill(27, G, 85, 31, 13, 91, B.STEEL_LIGHT)
  for (const z of [85, 91]) fill(31, G, z, 31, 13, z, B.STEEL)
  for (let i = 0; 85 + i <= 91 - i; i++) {
    fill(27, 14 + i, 85 + i, 31, 14 + i, 91 - i, B.GLASS)
    for (const z of [85 + i, 91 - i]) fill(27, 14 + i, z, 31, 14 + i, z, B.STEEL_LIGHT)
  }
  door(3, 'tall', 31, G, 89, 1, 0, { w: 3, frame: B.FRAME_STONE, paint: 0x2f8a55 })
  set(23, 15, 88, B.GOLD)
  for (const z of [83, 84, 92, 93]) {
    fill(32, G, z, 34, G, z, B.GREEN)
    set(32 + (z % 3), G + 1, z, [B.RED, B.PINK, B.GOLD][z % 3])
  }

  // Abetos, farolas y muñecos de nieve
  const firs = [[49, 107], [78, 110], [12, 78], [30, 104], [36, 21], [112, 60], [84, 50], [18, 46], [40, 28], [86, 20], [52, 76], [76, 76], [104, 100], [24, 30]]
  firs.forEach(([x, z], k) => fir(x, z, k % 3 === 0))
  for (const [x, z] of [[60, 84], [68, 84], [68, 96], [60, 104], [69, 105], [50, 60], [78, 68], [60, 44], [68, 44], [44, 94], [78, 88], [36, 62], [86, 60], [96, 44], [44, 52]]) {
    if (get(x, G, z) === B.AIR && get(x, G - 1, z)) lamp(x, z)
  }
  for (const [x, z] of [[56, 108], [100, 80], [22, 52]]) {
    if (get(x, G, z) !== B.AIR || get(x, G - 1, z) !== B.SNOW) continue
    fill(x, G, z, x, G + 2, z, B.SNOW)
    set(x, G + 3, z, B.COAL)
    set(x, G + 1, z + 1, B.GOLD)
  }
  for (const [x, z] of [[14, 60], [110, 76], [46, 114], [84, 112], [30, 20], [98, 24]]) {
    if (get(x, G - 1, z) && get(x, G, z) === B.AIR) coin(x, G, z)
  }

  // Aldea nevada: casitas de tejado nevado alrededor del abeto de Navidad
  const ground = (x: number, z: number) => {
    let y = H - 1
    while (y > 0 && !get(x, y - 1, z)) y--
    return y
  }
  // Casita con la puerta en el piñón: zócalo de piedra, vigas, ventanas encendidas, chimenea y tejado a dos aguas
  const cottage = (
    x0: number, z0: number, x1: number, z1: number, facing: 'n' | 's' | 'e' | 'w',
    { wall = B.PLASTER as number, chimney = true, gift = false } = {}
  ) => {
    const alongX = facing === 'n' || facing === 's'
    const w = alongX ? x1 - x0 + 1 : z1 - z0 + 1
    const d = alongX ? z1 - z0 + 1 : x1 - x0 + 1
    // u recorre la fachada y v va de la puerta al fondo
    const put = (u: number, y: number, v: number, t: number) =>
      facing === 's' ? set(x0 + u, y, z1 - v, t)
        : facing === 'n' ? set(x0 + u, y, z0 + v, t)
          : facing === 'e' ? set(x1 - v, y, z0 + u, t)
            : set(x0 + v, y, z0 + u, t)
    const box = (u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, t: number) => {
      for (let y = y0; y <= y1; y++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) put(u, y, v, t)
    }
    let y = 0
    let low = H
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        y = Math.max(y, ground(x, z))
        low = Math.min(low, ground(x, z))
      }
    }
    const top = y + 3
    const c = (w - 1) / 2
    box(0, low, 0, w - 1, y - 1, d - 1, B.STONE)
    box(0, y, 0, w - 1, top, d - 1, wall)
    box(0, y, 0, w - 1, y, d - 1, B.STONE)
    box(0, top, 0, w - 1, top, d - 1, B.TIMBER)
    for (const u of [0, w - 1]) for (const v of [0, d - 1]) box(u, y, v, u, top, v, B.TIMBER)
    box(1, y, 1, w - 2, top, d - 2, B.AIR)
    box(1, y - 1, 1, w - 2, y - 1, d - 2, B.WOOD)
    for (let k = 1; k < Math.max(w, d) - 1; k++) {
      if (k < w - 1 && (k - c) % 2 === 0) {
        if (k !== c) put(k, y + 1, 0, B.WINDOW)
        put(k, y + 1, d - 1, B.WINDOW)
      }
      if (k < d - 1 && k % 2 === 0) {
        put(0, y + 1, k, B.WINDOW)
        put(w - 1, y + 1, k, B.WINDOW)
      }
    }
    // Puerta abierta con corona de acebo y un escalón si la casa queda alta
    box(c, y, 0, c, y + 1, 0, B.AIR)
    put(c, y + 2, 0, B.GREEN)
    for (let s = 1; y - s >= low && y - s >= G; s++) put(c, y - s, -s, B.STONE)
    // Tejado: cada capa entra un bloque, nieve en los faldones y vigas en el borde de los piñones
    for (let i = 0; c - i >= -1; i++) {
      const yy = top + 1 + i
      const ul = i - 1
      const ur = w - i
      for (const u of ul === ur ? [ul] : [ul, ur]) box(u, yy, -1, u, yy, d, B.SNOW)
      for (const v of [-1, d]) {
        put(ul, yy, v, B.TIMBER)
        put(ur, yy, v, B.TIMBER)
      }
      if (ur - ul >= 2) for (const v of [0, d - 1]) box(ul + 1, yy, v, ur - 1, yy, v, wall)
    }
    put(c, top + 2, 0, B.WINDOW)
    // Chimenea encendida al fondo, con el tiro saliendo por la cumbrera
    box(c - 1, y, d - 2, c + 1, y + 2, d - 2, B.BRICK)
    put(c, y, d - 2, B.GLOW)
    if (chimney) {
      box(c, y + 3, d - 2, c, top + c + 3, d - 2, B.BRICK)
      put(c, top + c + 4, d - 2, B.SNOW)
    }
    put(1, y, d - 3, B.WOOD)
    if (gift) put(w - 2, y, 1, B.GIFT)
    // Bombillas bajo los dos aleros
    const point = (u: number, v: number): [number, number] =>
      facing === 's' ? [x0 + u, z1 + 1 - v] : facing === 'n' ? [x0 + u, z0 + v] : facing === 'e' ? [x1 + 1 - v, z0 + u] : [x0 + v, z0 + u]
    for (const u of [-0.5, w + 0.5]) {
      const [ax, az] = point(u, -1)
      const [bx, bz] = point(u, d + 1)
      strand(ax, top + 0.96, az, bx, top + 0.96, bz, 0.3, 2)
    }
  }
  const pine = (x: number, z: number, big = false) => {
    const y = ground(x, z)
    if (get(x, y - 1, z) !== B.SNOW || get(x, y, z)) return
    const tiers = big ? [2.6, 2.1, 1.5, 2.1, 1.6, 1, 1.4, 0.9, 0.4] : [2.1, 1.5, 1, 1.5, 0.9, 0.5]
    fill(x, y, z, x, y + 1, z, B.WOOD)
    tiers.forEach((r, i) => {
      const k = Math.ceil(r)
      for (let dz = -k; dz <= k; dz++) {
        for (let dx = -k; dx <= k; dx++) {
          const d = Math.hypot(dx, dz)
          if (d > r + 0.3) continue
          // Nieve en las puntas de las ramas
          set(x + dx, y + 2 + i, z + dz, d > r - 0.7 && hash(x + dx, i, z + dz) < 45 ? B.SNOW : B.GREEN)
        }
      }
    })
  }

  // Plaza: macetero con luces, abeto con guirnalda en espiral, bolas y estrella
  fill(VX - 3, G, VZ - 3, VX + 3, G, VZ + 3, B.BRICK)
  fill(VX - 2, G, VZ - 2, VX + 2, G, VZ + 2, B.SNOW)
  for (const i of [-3, 0, 3]) for (const j of [-3, 0, 3]) if (i || j) set(VX + i, G, VZ + j, B.GLOW)
  set(VX, G + 1, VZ, B.WOOD)
  const tiers = [4.6, 4, 3.3, 3.8, 3.2, 2.5, 3, 2.4, 1.8, 2.1, 1.5, 0.9, 1.1, 0.5]
  tiers.forEach((r, i) => {
    const y = G + 2 + i
    const k = Math.ceil(r)
    for (let z = VZ - k; z <= VZ + k; z++) {
      for (let x = VX - k; x <= VX + k; x++) {
        const d = Math.hypot(x - VX, z - VZ)
        if (d > r + 0.3) continue
        const turn = Math.atan2(z - VZ, x - VX) / (Math.PI * 2) + i / 9
        const n = hash(x, y, z)
        const rim = d > r - 0.9
        set(x, y, z, !rim ? B.GREEN : turn - Math.floor(turn) < 0.11 ? B.GLOW : n < 14 ? (n % 2 ? B.RED : B.GOLD) : B.GREEN)
      }
    }
  })
  const star = G + 2 + tiers.length
  set(VX, star, VZ, B.GOLD)
  set(VX, star + 1, VZ, B.GLOW)
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(VX + i, star + 1, VZ + j, B.GOLD)
  set(VX, star + 2, VZ, B.GOLD)
  for (const [x, z] of [[VX - 4, VZ + 2], [VX + 4, VZ - 1], [VX + 1, VZ + 4]]) set(x, G, z, B.GIFT)
  for (const [x, z] of [[VX - 6, VZ - 6], [VX + 6, VZ - 6], [VX - 6, VZ + 6], [VX + 6, VZ + 6]]) {
    fill(x, G, z, x, G + 2, z, B.TIMBER)
    set(x, G + 3, z, B.GLOW)
  }

  cottage(111, 70, 117, 76, 's', { gift: true })
  cottage(103, 90, 109, 96, 'n', { wall: B.WOOD })
  cottage(94, 85, 100, 91, 'e', { wall: B.BRICK, chimney: false })
  cottage(118, 80, 124, 86, 'w', { gift: true })
  for (const [x, z, big] of [[120, 74, 1], [123, 92, 0], [116, 96, 1], [113, 92, 0], [121, 68, 0]]) pine(x, z, !!big)
  coin(VX, star + 4, VZ)
  coin(VX + 3, G + 1, VZ + 3)

  // Regalos sorpresa repartidos por la isla
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2
    const r = 14 + rand() * 36
    const x = Math.round(63.5 + Math.cos(angle) * r)
    const z = Math.round(63.5 + Math.sin(angle) * r)
    const ground = get(x, 7, z)
    const walkable = ground === B.FLOOR_A || ground === B.FLOOR_B || ground === B.SNOW
    if (walkable && get(x, G, z) === B.AIR && get(x, G + 3, z) === B.AIR) set(x, G, z, B.GIFT)
  }

  // Habitación secreta subterránea bajo la esquina suroeste de la plaza: el zulo del streamer
  fill(49, 1, 75, 57, 6, 83, B.STEEL_DARK)
  fill(50, 2, 76, 56, 5, 82, B.AIR)
  fill(50, 1, 76, 56, 1, 82, B.DARK_STONE)
  // Alfombra gaming morada en el centro y cama elástica bajo el hueco para poder salir fácil
  fill(51, 1, 77, 55, 1, 81, B.PURPLE)
  set(53, 1, 79, B.BOUNCE)
  // Tragaluz en el suelo de la plaza con marco RGB y pistas en la superficie para invitar a picar
  set(53, 6, 79, B.GLASS)
  set(53, 7, 79, B.GLASS)
  for (const [hx, hz] of [[52, 79], [54, 79], [53, 78], [53, 80]]) set(hx, 7, hz, B.PURPLE)
  for (const [hx, hz] of [[52, 78], [54, 78], [52, 80], [54, 80]]) set(hx, 7, hz, B.TEAL)
  // Pequeño rastro de baldosas moradas desde la plaza hacia el tragaluz + moneda encima
  set(56, 7, 79, B.PURPLE)
  set(58, 7, 79, B.PURPLE)
  coin(53, G, 79)
  // Antena de directo saliendo del subsuelo y pila de tápers dejados junto a la trampilla
  set(55, G, 77, B.COAL)
  set(55, G + 1, 77, B.PIPE)
  set(55, G + 2, 77, B.PIPE)
  set(55, G + 3, 77, B.TEAL)
  set(51, G, 77, B.CREAM)
  set(51, G + 1, 77, B.CREAM)
  set(51, G, 78, B.WOOD)
  // Escritorio de streaming contra la pared norte con doble monitor brillante
  fill(51, 2, 76, 55, 2, 76, B.COAL)
  set(52, 3, 76, B.TEAL)
  set(54, 3, 76, B.TEAL)
  set(53, 3, 76, B.GLASS)
  // Tiras LED y lámparas RGB en las esquinas
  for (const x of [50, 56]) {
    set(x, 4, 76, B.TEAL)
    set(x, 4, 82, B.GLOW)
    set(x, 3, 79, B.PURPLE)
  }
  // Mini nevera y torre de tápers en una esquina
  fill(50, 2, 81, 50, 3, 82, B.STEEL_LIGHT)
  set(50, 3, 81, B.GLASS)
  set(56, 2, 81, B.WOOD)
  set(56, 2, 82, B.CREAM)
  set(56, 3, 82, B.CREAM)
  coin(51, 2, 79)
  coin(55, 2, 79)
  coin(53, 2, 81)

  // Habitación secreta subterránea al sureste (junto a la puerta 20): el cuarto del sur
  fill(84, 1, 101, 92, 6, 109, B.WOOD)
  fill(85, 2, 102, 91, 5, 108, B.AIR)
  fill(85, 1, 102, 91, 1, 108, B.PLASTER)
  // Alfombra verde y blanca en el centro y cama elástica bajo el tragaluz
  fill(86, 1, 103, 90, 1, 107, B.GREEN)
  fill(87, 1, 104, 89, 1, 106, B.CREAM)
  set(88, 1, 105, B.BOUNCE)
  // Tragaluz verde y dorado en la superficie con pistas ambientales
  set(88, 6, 105, B.GLASS)
  set(88, 7, 105, B.GLASS)
  for (const [hx, hz] of [[87, 105], [89, 105], [88, 104], [88, 106]]) set(hx, 7, hz, B.GREEN)
  for (const [hx, hz] of [[87, 104], [89, 104], [87, 106], [89, 106]]) set(hx, 7, hz, B.GLOW)
  set(88, 7, 102, B.GREEN)
  set(88, 7, 103, B.CREAM)
  coin(88, G, 105)
  // Farol de madera cálido y maceta verde junto al tragaluz
  set(90, G, 103, B.WOOD)
  set(90, G + 1, 103, B.WOOD)
  set(90, G + 2, 103, B.GLOW)
  set(86, G, 103, B.BRICK)
  set(86, G + 1, 103, B.GREEN)
  // Escritorio de streaming al norte con monitores y luces cálidas
  fill(86, 2, 102, 90, 2, 102, B.TIMBER)
  set(87, 3, 102, B.TEAL)
  set(89, 3, 102, B.TEAL)
  set(88, 3, 102, B.GLASS)
  for (const x of [85, 91]) {
    set(x, 4, 102, B.GLOW)
    set(x, 4, 108, B.GLOW)
    set(x, 3, 105, B.GREEN)
  }
  // Sofá acogedor y estantería
  fill(91, 2, 104, 91, 2, 107, B.RED)
  fill(85, 2, 107, 85, 3, 108, B.WOOD)
  set(85, 3, 107, B.GREEN)
  coin(86, 2, 105)
  coin(90, 2, 105)
  coin(88, 2, 107)

  // Habitación secreta subterránea al noreste (zona nevada): el búnker del contador
  fill(92, 1, 24, 100, 6, 32, B.DARK_STONE)
  fill(93, 2, 25, 99, 5, 31, B.AIR)
  fill(93, 1, 25, 99, 1, 31, B.COAL)
  // Alfombra roja con borde dorado y cama elástica bajo el tragaluz
  fill(94, 1, 26, 98, 1, 30, B.RED)
  fill(95, 1, 27, 97, 1, 29, B.GOLD)
  set(96, 1, 28, B.BOUNCE)
  // Tragaluz rojo y dorado en la nieve con baliza tipo contador
  set(96, 6, 28, B.GLASS)
  set(96, 7, 28, B.GLASS)
  for (const [hx, hz] of [[95, 28], [97, 28], [96, 27], [96, 29]]) set(hx, 7, hz, B.RED)
  for (const [hx, hz] of [[95, 27], [97, 27], [95, 29], [97, 29]]) set(hx, 7, hz, B.GLOW)
  set(96, 7, 31, B.RED)
  set(96, 7, 33, B.GOLD)
  coin(96, G, 28)
  // Pequeña torre contador roja y dorada saliendo de la nieve junto a la trampilla
  set(98, G, 26, B.COAL)
  set(98, G + 1, 26, B.RED)
  set(98, G + 2, 26, B.GOLD)
  set(98, G + 3, 26, B.GLOW)
  set(94, G, 26, B.COAL)
  set(94, G + 1, 26, B.RED)
  // Escritorio de directo rojo y negro + pedestal con premio dorado en la esquina
  fill(94, 2, 25, 98, 2, 25, B.COAL)
  set(95, 3, 25, B.GLOW)
  set(97, 3, 25, B.GLOW)
  set(96, 3, 25, B.RED)
  for (const x of [93, 99]) {
    set(x, 4, 25, B.GLOW)
    set(x, 4, 31, B.GLOW)
    set(x, 3, 28, B.RED)
  }
  // Trofeo dorado sobre pedestal y sillón de directo
  set(93, 2, 30, B.COAL)
  set(93, 3, 30, B.GOLD)
  set(93, 4, 30, B.GLOW)
  fill(99, 2, 29, 99, 3, 30, B.RED)
  coin(94, 2, 28)
  coin(98, 2, 28)
  coin(96, 2, 30)

  // Islas sueltas: el hueco no se salta ni con cama elástica, así que solo se llega tendiendo un puente.
  // Van al final para no mover los índices de las monedas guardadas
  const islet = (ix: number, iz: number, radius: number, phase: number) => {
    for (let z = iz - 8; z <= iz + 8; z++) {
      for (let x = ix - 8; x <= ix + 8; x++) {
        const dx = x - ix
        const dz = z - iz
        const edge = radius + Math.sin(Math.atan2(dz, dx) * 3 + phase) * 0.7
        const r = Math.hypot(dx, dz)
        if (r > edge) continue
        for (let y = Math.max(0, Math.round(7 - (edge - r) * 1.3)); y < G; y++) {
          set(x, y, z, y === G - 1 ? B.SNOW : y >= 4 ? B.CHOC : B.STEEL_DARK)
        }
      }
    }
  }
  islet(ISLE.x, ISLE.z, ISLE.r, 0.5)
  // Estribos con farol a cada lado del hueco, para que se vea por dónde va el puente
  const abutment = (x: number, z: number) => {
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1]]) {
      if (get(x + dx, G - 1, z + dz) === B.SNOW) set(x + dx, G - 1, z + dz, B.COBBLE)
    }
    for (const s of [-1, 1]) {
      const px = x + s
      const pz = z + s
      if (get(px, G - 1, pz) !== B.COBBLE && get(px, G - 1, pz) !== B.SNOW) continue
      fill(px, G, pz, px, G + 2, pz, B.TIMBER)
      set(px, G + 3, pz, B.GLOW)
    }
    strand(x - 0.5, G + 3.9, z - 0.5, x + 1.5, G + 3.9, z + 1.5, 0.5)
  }
  abutment(23, 102)
  abutment(ISLE.x + 3, ISLE.z - 3)
  for (let i = 1; i <= 2; i++) set(ISLE.x + i, G - 1, ISLE.z - i, B.COBBLE)
  // Faro de bandas rojas y blancas con galería, linterna y tejado
  const lx = ISLE.x - 2
  const lz = ISLE.z + 2
  for (let y = G; y <= G + 9; y++) fill(lx - 1, y, lz - 1, lx + 1, y, lz + 1, (y - G) & 2 ? B.RED : B.CREAM)
  for (let y = G + 1; y <= G + 7; y += 3) set(lx + 1, y, lz - 1, B.WINDOW)
  fill(lx - 2, G + 10, lz - 2, lx + 2, G + 10, lz + 2, B.STONE)
  for (const i of [-2, 2]) for (const j of [-2, 2]) set(lx + i, G + 11, lz + j, B.TIMBER)
  for (const i of [-1, 1]) for (const j of [-1, 1]) fill(lx + i, G + 11, lz + j, lx + i, G + 12, lz + j, B.STEEL_DARK)
  fill(lx, G + 11, lz, lx, G + 12, lz, B.GLOW)
  fill(lx - 1, G + 13, lz - 1, lx + 1, G + 13, lz + 1, B.ROOF_RED)
  set(lx, G + 14, lz, B.ROOF_RED)
  set(lx, G + 15, lz, B.GOLD)
  pine(ISLE.x + 3, ISLE.z + 3)
  for (const [x, z] of [[ISLE.x + 1, ISLE.z - 1], [ISLE.x - 3, ISLE.z - 2], [ISLE.x + 2, ISLE.z + 1]]) set(x, G, z, B.GIFT)
  coin(ISLE.x, G, ISLE.z)
  coin(lx + 2, G + 11, lz)
  coin(ISLE.x + 3, G, ISLE.z - 3)

  // Mundial de Desayunos: cuadro de eliminatorias con la copa encima y la mesa del jurado
  islet(BRUNCH.x, BRUNCH.z, BRUNCH.r, 3.8)
  abutment(104, 23)
  abutment(BRUNCH.x - 3, BRUNCH.z + 3)
  for (let i = 1; i <= 2; i++) set(BRUNCH.x - i, G - 1, BRUNCH.z + i, B.COBBLE)
  const bz = BRUNCH.z - 4
  fill(BRUNCH.x - 5, G + 1, bz, BRUNCH.x + 5, G + 7, bz, B.TIMBER)
  fill(BRUNCH.x - 4, G + 2, bz, BRUNCH.x + 4, G + 6, bz, B.CREAM)
  for (const x of [BRUNCH.x - 4, BRUNCH.x, BRUNCH.x + 4]) set(x, G, bz, B.TIMBER)
  for (const s of [-1, 1]) {
    fill(BRUNCH.x + s * 3, G + 2, bz, BRUNCH.x + s * 3, G + 6, bz, B.COAL)
    fill(BRUNCH.x + Math.min(s, s * 2), G + 4, bz, BRUNCH.x + Math.max(s, s * 2), G + 4, bz, B.COAL)
    for (const y of [G + 2, G + 6]) set(BRUNCH.x + s * 4, y, bz, s < 0 ? (y === G + 2 ? B.GOLD : B.RED) : y === G + 2 ? B.GINGER : B.PINK)
  }
  set(BRUNCH.x, G + 4, bz, B.GLOW)
  fill(BRUNCH.x - 1, G + 8, bz - 1, BRUNCH.x + 1, G + 8, bz + 1, B.FRAME_GOLD)
  fill(BRUNCH.x, G + 9, bz, BRUNCH.x, G + 10, bz, B.FRAME_GOLD)
  fill(BRUNCH.x - 1, G + 11, bz - 1, BRUNCH.x + 1, G + 11, bz + 1, B.FRAME_GOLD)
  ring(BRUNCH.x - 1, bz - 1, BRUNCH.x + 1, bz + 1, G + 12, B.FRAME_GOLD)
  ring(BRUNCH.x - 1, bz - 1, BRUNCH.x + 1, bz + 1, G + 13, B.FRAME_GOLD)
  for (const s of [-1, 1]) fill(BRUNCH.x + s * 2, G + 12, bz, BRUNCH.x + s * 2, G + 13, bz, B.FRAME_GOLD)
  strand(BRUNCH.x - 5, G + 7.9, bz + 1.1, BRUNCH.x + 6, G + 7.9, bz + 1.1, 0.4, 2)
  fill(BRUNCH.x - 2, G, BRUNCH.z, BRUNCH.x + 2, G, BRUNCH.z, B.FRAME_WOOD)
  for (const [x, z] of [[BRUNCH.x + 3, BRUNCH.z + 1], [BRUNCH.x - 4, BRUNCH.z - 1]]) set(x, G, z, B.GIFT)
  coin(BRUNCH.x, G + 12, bz)
  coin(BRUNCH.x + 2, G, BRUNCH.z + 2)

  // Zonas de obras: islas llanas a cuatro celdas de todo lo demás, con puente y un almacén de material sin límite
  const column = new Uint8Array(W * D)
  for (let i = 0; i < blocks.length; i++) if (blocks[i]) column[i & (W * D - 1)] = 1
  const crowded = (x: number, z: number, r: number) => {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const px = x + dx
        const pz = z + dz
        if (dx * dx + dz * dz <= r * r && px >= 0 && pz >= 0 && px < W && pz < D && column[px | (pz << 7)]) return true
      }
    }
    return false
  }
  // Muebles que trae el mundo, por celda y hacia dónde mira quien los usa
  const furniture: number[] = []
  for (const isle of BUILD_ISLES) {
    const land = new Uint8Array(W * D)
    const isLand = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < D && land[x | (z << 7)] === 1
    for (let z = Math.max(2, isle.z - isle.r - 2); z <= Math.min(D - 3, isle.z + isle.r + 2); z++) {
      for (let x = Math.max(2, isle.x - isle.r - 2); x <= Math.min(W - 3, isle.x + isle.r + 2); x++) {
        const a = Math.atan2(z - isle.z, x - isle.x)
        const edge = isle.r + Math.sin(a * 3 + 1) * 1.2 + Math.sin(a * 7) * 0.6
        // Junto al borde del mundo la costa ondula para que no quede recta
        const rim = Math.min(x, z, W - 1 - x, D - 1 - z)
        const wave = Math.max(0, Math.round(Math.sin((x + z) * 0.45) * 1.3 + Math.sin((x - z) * 1.3) * 0.5))
        if (Math.hypot(x - isle.x, z - isle.z) <= edge && rim >= 2 + wave && !crowded(x, z, 4)) land[x | (z << 7)] = 1
      }
    }
    for (let i = 0; i < W * D; i++) {
      if (!land[i]) continue
      const x = i & 127
      const z = i >> 7
      let inner = 6
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -5; dx <= 5; dx++) if (!isLand(x + dx, z + dz)) inner = Math.min(inner, Math.hypot(dx, dz))
      }
      for (let y = Math.max(0, Math.round(7 - (inner - 1) * 1.3)); y < G; y++) {
        set(x, y, z, y === G - 1 ? B.SNOW : y >= 4 ? B.CHOC : B.STEEL_DARK)
      }
    }
    // Puente de tablones de tres de ancho hasta la isla grande, con una guirnalda en cada entrada
    const [dx, dz] = isle.dir
    const [px, pz] = [-dz, dx]
    let [x, z] = isle.bridge
    while (isLand(x, z)) {
      x += dx
      z += dz
    }
    const ex = x - dx
    const ez = z - dz
    for (let steps = 0; steps < 12 && !column[x | (z << 7)]; steps++, x += dx, z += dz) {
      for (let k = -1; k <= 1; k++) set(x + px * k, G - 1, z + pz * k, B.WOOD)
    }
    for (const [gx, gz] of [[ex, ez], [x, z]]) {
      for (const s of [-2, 2]) {
        fill(gx + px * s, G, gz + pz * s, gx + px * s, G + 2, gz + pz * s, B.TIMBER)
        set(gx + px * s, G + 3, gz + pz * s, B.GLOW)
      }
      strand(gx - px * 1.5 + 0.5, G + 3.9, gz - pz * 1.5 + 0.5, gx + px * 2.5 + 0.5, G + 3.9, gz + pz * 2.5 + 0.5, 0.5)
    }
    // Almacén: tres cajones bajo un toldo de caramelo, de cara a quien llega por el puente
    for (let k = 0; k <= 4; k++) {
      for (let s = -1; s <= 1; s++) set(ex - dx * k + px * s, G - 1, ez - dz * k + pz * s, B.COBBLE)
    }
    const cx = ex - dx * 6
    const cz = ez - dz * 6
    const facing = FACING.findIndex(([fx, fz]) => fx === -dx && fz === -dz)
    for (let k = -1; k <= 1; k++) {
      set(cx + px * k, G, cz + pz * k, B.SUPPLY)
      furniture.push(at(cx + px * k, G, cz + pz * k), facing)
    }
    for (let j = -1; j <= 1; j++) {
      for (let k = -2; k <= 2; k++) {
        set(cx + dx * j + px * k, G - 1, cz + dz * j + pz * k, B.COBBLE)
        set(cx + dx * j + px * k, G + 3, cz + dz * j + pz * k, B.FRAME_CANDY)
      }
    }
    for (const s of [-2, 2]) {
      fill(cx + px * s, G, cz + pz * s, cx + px * s, G + 2, cz + pz * s, B.FRAME_WOOD)
      fill(cx - dx + px * s, G, cz - dz + pz * s, cx - dx + px * s, G + 2, cz - dz + pz * s, B.FRAME_WOOD)
      set(cx + dx + px * s, G + 2, cz + dz + pz * s, B.GLOW)
    }
    strand(cx + dx * 1.5 - px * 1.5 + 0.5, G + 2.95, cz + dz * 1.5 - pz * 1.5 + 0.5, cx + dx * 1.5 + px * 2.5 + 0.5, G + 2.95, cz + dz * 1.5 + pz * 2.5 + 0.5, 0.3, 2)
  }

  const spawn = { x: 64.5, y: G, z: 117.5, yaw: 0 }
  fill(64, G, 117, 64, G + 1, 117, B.AIR)
  // Mesa de trabajo junto al camino donde se aparece, para fabricar desde el principio
  set(67, G, 115, B.BENCH)
  furniture.push(at(67, G, 115), 1)
  // Sitios que el motor necesita conocer: secretos y el centro que rodea el avión
  const spots = {
    center: [C, 0, C] as Vec3,
    ibai: [85.5, 17.2, 85.5] as Vec3,
    dragon: [C + 0.5, 9.4, C + 0.5] as Vec3,
    crown: [64.5, 22, 23.5] as Vec3,
    yeti: [110.6, G, 47.5] as Vec3,
    zulo: [53.5, 2, 77.5] as Vec3,
    cuarto: [88.5, 2, 103.5] as Vec3,
    contador: [96.5, 2, 26.5] as Vec3,
    isle: [ISLE.x + 0.5, G, ISLE.z + 0.5] as Vec3,
    brunch: [BRUNCH.x + 0.5, G, BRUNCH.z + 0.5] as Vec3,
    judge: [BRUNCH.x + 0.5, G, BRUNCH.z - 1.5] as Vec3,
    table: [BRUNCH.x - 2, G + 1, BRUNCH.z] as Vec3,
  }

  // Reliquias escondidas: cada una da un punto de nivel
  const relics: Vec3[] = [
    [108.5, 8.7, 46.5],
    [23.5, 8.7, 88.5],
    [29.5, 29.7, 43.5],
    [38.5, 8.7, 84.5],
  ]

  // Guirnaldas: torre, casa de jengibre, casetas, tren, nave, castillo, mirador, arco, avenida y abeto de la plaza
  for (const [ax, az, bx, bz] of [[58.9, 70.12, 70.1, 70.12], [58.9, 58.88, 70.1, 58.88], [58.88, 58.9, 58.88, 70.1], [70.12, 58.9, 70.12, 70.1]]) {
    strand(ax, 13.92, az, bx, 13.92, bz, 0.4, 2)
  }
  for (const x of [35.5, 48.5]) strand(x, 12.96, 81, x, 12.96, 96, 0.3, 3)
  strand(58.1, 13, 97, 58.1, 17, 101.5, 0.05)
  strand(58.1, 17, 101.5, 58.1, 13, 106, 0.05)
  strand(71.9, 13, 86, 71.9, 17, 90.5, 0.05)
  strand(71.9, 17, 90.5, 71.9, 13, 95, 0.05)
  for (const [ax, bx] of [[75, 83], [84, 92], [93, 97]]) strand(ax, 12.96, 100.1, bx, 12.96, 100.1, 0.25, 2)
  for (const z of [55.88, 72.12]) strand(16, 14.95, z, 39, 14.95, z, 0.35, 4)
  strand(39.12, 14.95, 56, 39.12, 14.95, 73, 0.35, 3)
  strand(57, 21.95, 31.12, 71, 21.95, 31.12, 0.5, 2)
  strand(38.5, 18.9, 37.5, 38.5, 18.9, 45.5, 0.5)
  strand(60, 13.9, 108.5, 69, 13.9, 108.5, 0.6)
  strand(60.5, G + 3.6, 84.5, 68.5, G + 3.6, 84.5, 0.9)
  strand(60.5, G + 3.6, 104.5, 69.5, G + 3.6, 105.5, 0.9)
  for (const [x, z] of [[VX - 6, VZ - 6], [VX + 6, VZ - 6], [VX - 6, VZ + 6], [VX + 6, VZ + 6]]) {
    strand(VX + 0.5, star + 0.3, VZ + 0.5, x + 0.5, G + 3.9, z + 0.5, 0.7)
  }

  // Ruedas del tren: x del eje, altura del buje y cara trasera de los vagones
  const wheels: Vec3[] = [76.5, 82.5, 85.5, 91.5, 98.5, 100.5].map((x) => [x, G + 0.42, 97])

  return { blocks, doors, coins, relics, spawn, spots, lights, wheels, furniture }
}

const flat = { jitter: 0 }
const lit = { jitter: 0, glow: true }

// Ibai asomando del regalo; las fases lo reutilizan con disfraz
export function drawIbai(ibai: Voxels) {
  const suit = 0x2456b8
  const skin = 0xf2b98f
  const hair = 0x5a3320
  ibai.box(-0.75, 0, -0.4, 1.5, 1.3, 0.8, suit)
  ibai.box(-0.8, 1.1, -0.45, 1.6, 0.25, 0.9, 0x9c2a2a)
  ibai.box(-0.55, 0.3, 0.4, 1.1, 0.5, 0.06, 0x9cc7ee)
  for (const x of [-1.25, 0.75]) {
    ibai.box(x, 0.5, -0.25, 0.5, 1.1, 0.5, suit)
    ibai.box(x, 1.6, -0.25, 0.5, 0.4, 0.5, skin)
  }
  ibai.box(-0.65, 1.35, -0.6, 1.3, 1.3, 1.2, skin, flat)
  ibai.box(-0.7, 2.4, -0.65, 1.4, 0.35, 1.3, hair)
  ibai.box(-0.7, 1.7, -0.65, 1.4, 0.7, 0.2, hair)
  ibai.box(-0.3, 2.75, -0.2, 0.8, 0.2, 0.7, hair)
  ibai.box(-0.67, 1.33, 0.3, 1.34, 0.5, 0.33, hair)
  for (const x of [-0.68, 0.58]) ibai.box(x, 1.34, -0.2, 0.1, 0.69, 0.815, hair)
  for (const x of [-0.42, 0.12]) {
    ibai.box(x, 2, 0.6, 0.3, 0.25, 0.03, 0xffffff, { glow: true })
    ibai.box(x + 0.09, 2, 0.62, 0.14, 0.2, 0.03, 0x1a1a2a, { glow: true })
    ibai.box(x - 0.03, 2.3, 0.6, 0.36, 0.08, 0.04, hair)
  }
  ibai.box(-0.3, 1.5, 0.63, 0.6, 0.15, 0.03, 0xffffff, { glow: true })
}

export function buildProps() {
  const gift = new Voxels(12)
  gift.box(-0.4, 0, -0.4, 0.8, 0.7, 0.8, 0xffffff, flat)

  const ribbon = new Voxels(13)
  ribbon.box(-0.11, 0, -0.42, 0.22, 0.72, 0.84, 0xffffff, flat)
  ribbon.box(-0.42, 0, -0.11, 0.84, 0.72, 0.22, 0xffffff, flat)
  ribbon.box(-0.22, 0.72, -0.11, 0.44, 0.18, 0.22, 0xffffff, flat)

  const coin = new Voxels(14)
  coin.box(-0.28, -0.28, -0.06, 0.56, 0.56, 0.12, 0xf8b132, flat)
  coin.box(-0.16, -0.16, -0.09, 0.32, 0.32, 0.18, 0xffe08a, { jitter: 0, glow: true })

  const relic = new Voxels(15)
  relic.box(-0.12, -0.5, -0.12, 0.24, 1, 0.24, 0x21c7b0, lit)
  relic.box(-0.24, -0.34, -0.24, 0.48, 0.68, 0.48, 0x8a55e0, flat)
  relic.box(-0.36, -0.14, -0.36, 0.72, 0.28, 0.72, 0x21c7b0, lit)

  const plane = new Voxels(18)
  plane.box(-1.6, -0.4, -0.4, 3.2, 0.8, 0.8, 0x8fd0f5)
  plane.box(1.6, -0.3, -0.3, 0.45, 0.6, 0.6, 0xc9ebff)
  plane.box(-1.2, -0.15, -0.42, 2.4, 0.3, 0.84, 0x4b2a8a)
  plane.box(-0.5, -0.2, -2, 1, 0.15, 4, 0x6fb6e6)
  plane.box(-1.7, 0.4, -0.08, 0.6, 0.75, 0.16, 0x4b2a8a)
  plane.box(-1.75, 0.1, -0.8, 0.5, 0.12, 1.6, 0x6fb6e6)
  for (const z of [-1.3, 0.95]) plane.box(-0.2, -0.52, z, 0.75, 0.35, 0.35, 0x3b6ea8)
  for (let i = 0; i < 5; i++) {
    plane.box(-0.9 + i * 0.45, 0.18, 0.4, 0.2, 0.14, 0.03, 0xf8b132, { glow: true })
    plane.box(-0.9 + i * 0.45, 0.18, -0.43, 0.2, 0.14, 0.03, 0xf8b132, { glow: true })
  }

  const ibai = new Voxels(19)
  drawIbai(ibai)

  const dragon = new Voxels(20)
  dragon.box(-0.6, -1, -0.6, 1.2, 1, 1.2, 0x47238a)
  dragon.box(-0.9, 0, -0.9, 1.8, 1.4, 1.8, 0x5b2fa0)
  dragon.box(-0.6, 0, 0.9, 1.2, 0.8, 0.6, 0x6c3cc0)
  for (const x of [-0.8, 0.5]) {
    dragon.box(x, 1.4, -0.3, 0.3, 0.9, 0.3, 0x21c7b0)
    dragon.box(x + 0.05, 0.75, 0.9, 0.3, 0.35, 0.04, 0xffffff, { glow: true })
    dragon.box(x + 0.14, 0.78, 0.93, 0.13, 0.25, 0.03, 0x10204a, { glow: true })
  }
  for (let i = 0; i < 3; i++) dragon.box(-0.15, 1.4, -0.8 + i * 0.5, 0.3, 0.4, 0.3, 0x8a55e0)

  return {
    gift: gift.build(),
    ribbon: ribbon.build(),
    coin: coin.build(),
    relic: relic.build(),
    plane: plane.build(),
    ibai: ibai.build(),
    dragon: dragon.build(),
  }
}

// El jugador en tercera persona: el Ibai de la portada del calendario, por piezas para animarlo
export function buildSkin() {
  const coat = 0x2456b8
  const red = 0x9c2a2a
  const skin = 0xf2b98f
  const hair = 0x5a3320
  const beard = 0x4a2a1a
  const glow = { glow: true }

  const head = new Voxels(51)
  head.box(-0.27, 0, -0.25, 0.54, 0.5, 0.5, skin, flat)
  head.box(-0.29, 0.42, -0.27, 0.58, 0.12, 0.54, hair)
  head.box(-0.2, 0.52, -0.02, 0.42, 0.07, 0.3, hair)
  head.box(-0.29, 0.1, -0.27, 0.58, 0.33, 0.1, hair)
  for (const x of [-0.285, 0.255]) head.box(x, 0.2, -0.18, 0.03, 0.23, 0.3, beard)
  for (const x of [-0.31, 0.27]) head.box(x, 0.2, -0.02, 0.04, 0.1, 0.08, skin)
  head.box(-0.285, -0.03, 0, 0.57, 0.2, 0.27, beard)
  head.box(-0.15, 0.15, 0.24, 0.3, 0.04, 0.035, beard)
  head.box(-0.035, 0.19, 0.24, 0.07, 0.07, 0.045, 0xe6a67c, flat)
  head.box(-0.1, 0.07, 0.262, 0.2, 0.055, 0.012, 0xffffff, glow)
  for (const x of [-0.18, 0.07]) {
    head.box(x, 0.26, 0.245, 0.11, 0.09, 0.012, 0xffffff, glow)
    head.box(x + 0.035, 0.265, 0.25, 0.05, 0.07, 0.012, 0x1a1a2a, glow)
    head.box(x - 0.01, 0.37, 0.24, 0.13, 0.03, 0.03, hair)
  }

  const torso = new Voxels(52)
  torso.box(-0.28, 0.58, -0.17, 0.56, 0.72, 0.34, coat)
  torso.box(-0.3, 0.52, -0.19, 0.6, 0.16, 0.38, 0x1b3f8f)
  torso.box(-0.29, 0.68, -0.18, 0.58, 0.08, 0.36, 0x3a2418)
  torso.box(-0.06, 0.67, 0.17, 0.12, 0.1, 0.03, 0xf8b132, glow)
  torso.box(-0.11, 0.78, 0.165, 0.22, 0.46, 0.02, 0x9cc7ee)
  for (const x of [-0.21, 0.11]) torso.box(x, 0.9, 0.165, 0.1, 0.4, 0.035, red)
  torso.box(-0.3, 1.24, -0.19, 0.6, 0.08, 0.38, red)

  const arm = new Voxels(53)
  arm.box(-0.11, -0.16, -0.11, 0.22, 0.22, 0.22, coat)
  arm.box(-0.09, -0.42, -0.09, 0.18, 0.26, 0.18, 0xb9bfd6)
  arm.box(-0.105, -0.52, -0.105, 0.21, 0.1, 0.21, 0x7a2f2a)
  arm.box(-0.08, -0.62, -0.08, 0.16, 0.1, 0.16, skin)

  const leg = new Voxels(54)
  leg.box(-0.125, -0.42, -0.13, 0.25, 0.44, 0.26, 0x23386e)
  leg.box(-0.135, -0.6, -0.14, 0.27, 0.18, 0.34, 0x6b3a22)

  return { head: head.build(), torso: torso.build(), arm: arm.build(), leg: leg.build() }
}
