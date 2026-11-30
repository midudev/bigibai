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

// Papá Noel: espera junto a la próxima puerta en abrirse y avisa de cuánto falta
export function buildSanta() {
  const v = new Voxels(403)
  const red = 0xc8323c
  const white = 0xf5f7ff
  const belt = 0x1e202c
  const gold = 0xf8b132
  const skin = 0xf0c39a
  // Botas negras y piernas
  for (const x of [-0.26, 0.06]) {
    v.box(x, 0, -0.14, 0.2, 0.22, 0.32, belt)
    v.box(x, 0.22, -0.12, 0.2, 0.16, 0.24, red)
  }
  // Abrigo rojo con barriguita y ribete blanco
  v.box(-0.34, 0.36, -0.24, 0.68, 0.1, 0.5, white)
  v.box(-0.32, 0.46, -0.22, 0.64, 0.56, 0.46, red)
  v.box(-0.07, 0.46, 0.24, 0.14, 0.56, 0.03, white, flat)
  // Cinturón negro y hebilla dorada
  v.box(-0.34, 0.56, -0.24, 0.68, 0.12, 0.5, belt)
  v.box(-0.1, 0.54, 0.24, 0.2, 0.16, 0.04, gold, glow)
  // Brazos con puños blancos y manoplas
  for (const side of [-1, 1]) {
    const x = side < 0 ? -0.52 : 0.32
    v.box(x, 0.56, -0.12, 0.2, 0.42, 0.24, red)
    v.box(x - 0.01, 0.48, -0.13, 0.22, 0.1, 0.26, white)
    v.box(x + 0.02, 0.38, -0.09, 0.16, 0.12, 0.18, belt)
  }
  // Cabeza y cara sonrosada
  v.box(-0.24, 1.02, -0.22, 0.48, 0.44, 0.44, skin)
  // Barba blanca mullida y bigote
  v.box(-0.26, 0.88, 0.16, 0.52, 0.24, 0.14, white)
  v.box(-0.18, 0.78, 0.18, 0.36, 0.12, 0.12, white)
  v.box(-0.22, 1.08, 0.22, 0.44, 0.08, 0.08, white)
  // Ojos, mejillas y nariz roja
  for (const x of [-0.14, 0.06]) {
    v.box(x, 1.24, 0.22, 0.08, 0.09, 0.02, INK, glow)
    v.box(x + 0.015, 1.3, 0.235, 0.025, 0.025, 0.01, 0xffffff, glow)
  }
  for (const x of [-0.21, 0.15]) v.box(x, 1.16, 0.22, 0.06, 0.05, 0.015, 0xf08bb4, flat)
  v.box(-0.045, 1.15, 0.23, 0.09, 0.07, 0.07, 0xe04848, flat)
  // Gorro de Papá Noel con borde blanco y pompón caído hacia un lado
  v.box(-0.28, 1.42, -0.26, 0.56, 0.12, 0.52, white)
  v.box(-0.22, 1.54, -0.2, 0.44, 0.16, 0.4, red)
  v.box(-0.14, 1.7, -0.14, 0.32, 0.14, 0.28, red)
  v.box(0.08, 1.76, -0.1, 0.2, 0.12, 0.2, red)
  v.box(0.22, 1.68, -0.08, 0.14, 0.14, 0.14, white)
  return v.build()
}

// El streamer del zulo subterráneo: gafas, barba poblada, cascos gaming y sudadera negra
export function buildZuloStreamer() {
  const v = new Voxels(404)
  const hoodie = 0x1d202b
  const hoodieShade = 0x141620
  const pants = 0x262c3d
  const shoe = 0xe8ecf5
  const skin = 0xefc097
  const hair = 0x2a1d17
  const beard = 0x241813
  const frame = 0x12141c
  const lens = 0x8be9fd
  const rgb = 0x9b5de5

  // Zapatillas y piernas
  for (const x of [-0.22, 0.04]) {
    v.box(x, 0, -0.11, 0.18, 0.12, 0.28, shoe)
    v.box(x, 0.12, -0.1, 0.18, 0.42, 0.2, pants)
  }
  // Sudadera negra con bolsillo delantero y cordones
  v.box(-0.28, 0.54, -0.16, 0.56, 0.62, 0.32, hoodie)
  v.box(-0.2, 0.58, 0.16, 0.4, 0.18, 0.03, hoodieShade)
  for (const x of [-0.08, 0.05]) v.box(x, 0.94, 0.16, 0.03, 0.18, 0.02, 0xd8deeb, flat)
  // Capucha caída por detrás
  v.box(-0.22, 1.02, -0.22, 0.44, 0.16, 0.08, hoodieShade)
  // Brazos gesticulando (uno un poco más levantado explicando algo con intensidad)
  v.box(-0.46, 0.68, -0.1, 0.18, 0.44, 0.2, hoodie)
  v.box(-0.44, 0.58, -0.06, 0.14, 0.12, 0.14, skin, flat)
  v.box(0.28, 0.76, -0.06, 0.18, 0.4, 0.22, hoodie)
  v.box(0.3, 0.74, 0.14, 0.14, 0.14, 0.14, skin, flat)

  // Cabeza: frente despejada con entradas marcadas y pelo corto oscuro en los lados y detrás
  v.box(-0.22, 1.16, -0.2, 0.44, 0.48, 0.4, skin, flat)
  // Pelo atrás y laterales altos (frente despejada)
  v.box(-0.23, 1.32, -0.22, 0.46, 0.32, 0.1, hair)
  v.box(-0.14, 1.62, -0.2, 0.28, 0.05, 0.24, hair)
  for (const x of [-0.24, 0.19]) v.box(x, 1.34, -0.18, 0.05, 0.22, 0.26, hair)
  // Barba oscura espesa y bigote
  v.box(-0.23, 1.13, -0.02, 0.46, 0.19, 0.24, beard)
  for (const x of [-0.235, 0.195]) v.box(x, 1.24, -0.1, 0.04, 0.18, 0.24, beard)
  v.box(-0.14, 1.28, 0.2, 0.28, 0.045, 0.035, beard)
  // Boca abierta hablando
  v.box(-0.07, 1.21, 0.215, 0.14, 0.05, 0.02, 0xf8f9fc, glow)
  // Nariz y cejas marcadas
  v.box(-0.03, 1.33, 0.2, 0.06, 0.07, 0.04, 0xe2ae84, flat)
  for (const x of [-0.16, 0.04]) v.box(x, 1.46, 0.2, 0.12, 0.035, 0.025, hair)

  // Gafas rectangulares negras con reflejo cian de los monitores
  v.box(-0.2, 1.37, 0.21, 0.17, 0.1, 0.03, frame, flat)
  v.box(0.03, 1.37, 0.21, 0.17, 0.1, 0.03, frame, flat)
  v.box(-0.03, 1.41, 0.21, 0.06, 0.03, 0.03, frame, flat)
  v.box(-0.17, 1.39, 0.235, 0.11, 0.06, 0.012, lens, glow)
  v.box(0.06, 1.39, 0.235, 0.11, 0.06, 0.012, lens, glow)
  // Patillas de las gafas
  for (const x of [-0.23, 0.2]) v.box(x, 1.41, -0.06, 0.03, 0.03, 0.27, frame, flat)

  // Cascos gaming negros con luz RGB morada y micrófono de brazo
  v.box(-0.26, 1.64, -0.05, 0.52, 0.06, 0.1, frame)
  for (const x of [-0.29, 0.22]) {
    v.box(x, 1.32, -0.09, 0.07, 0.26, 0.18, frame)
    v.box(x + (x < 0 ? -0.01 : 0.06), 1.37, -0.05, 0.02, 0.16, 0.1, rgb, glow)
  }
  // Brazo del micrófono hacia la boca
  v.box(-0.26, 1.24, 0.06, 0.03, 0.03, 0.18, frame, flat)
  v.box(-0.23, 1.24, 0.22, 0.14, 0.03, 0.03, frame, flat)
  v.box(-0.11, 1.22, 0.23, 0.05, 0.06, 0.05, 0x2c3040, flat)

  return v.build()
}

// El streamer del cuarto del sur: camiseta verde y blanca, pelo rizado oscuro, barbita, cascos y saludo relajado
export function buildSouthStreamer() {
  const v = new Voxels(405)
  const shirt = 0x1f7a4c
  const shirtTrim = 0xf2f4f8
  const pants = 0x222836
  const shoe = 0xf0f2f7
  const skin = 0xf1c29b
  const hair = 0x241914
  const beard = 0x2d1f18
  const frame = 0x161922
  const accent = 0x3ad67d

  // Zapatillas y piernas
  for (const x of [-0.22, 0.04]) {
    v.box(x, 0, -0.11, 0.18, 0.12, 0.28, shoe)
    v.box(x, 0.12, -0.1, 0.18, 0.42, 0.2, pants)
  }
  // Camiseta verde Málaga con franja blanca en el pecho
  v.box(-0.28, 0.54, -0.16, 0.56, 0.62, 0.32, shirt)
  v.box(-0.22, 0.78, 0.16, 0.44, 0.12, 0.025, shirtTrim, flat)
  // Brazos: uno relajado y otro saludando
  v.box(-0.46, 0.66, -0.1, 0.18, 0.46, 0.2, shirt)
  v.box(-0.44, 0.56, -0.06, 0.14, 0.12, 0.14, skin, flat)
  v.box(0.28, 0.86, -0.08, 0.18, 0.38, 0.2, shirt)
  v.box(0.3, 1.22, -0.04, 0.14, 0.14, 0.14, skin, flat)

  // Cabeza ligeramente más alta y expresiva con pelo rizado oscuro
  v.box(-0.23, 1.16, -0.2, 0.46, 0.54, 0.4, skin, flat)
  // Pelo rizado con volumen arriba y a los lados
  v.box(-0.25, 1.56, -0.22, 0.5, 0.18, 0.44, hair)
  v.box(-0.2, 1.72, -0.18, 0.4, 0.08, 0.36, hair)
  v.box(-0.25, 1.34, -0.23, 0.5, 0.24, 0.1, hair)
  for (const x of [-0.255, 0.205]) v.box(x, 1.38, -0.16, 0.05, 0.2, 0.24, hair)
  // Barbita recortada y sonrisa amplia
  v.box(-0.235, 1.14, -0.02, 0.47, 0.14, 0.23, beard)
  v.box(-0.14, 1.27, 0.2, 0.28, 0.035, 0.03, beard)
  v.box(-0.1, 1.2, 0.21, 0.2, 0.055, 0.02, 0xffffff, glow)
  // Ojos expresivos, nariz y cejas
  v.box(-0.035, 1.34, 0.2, 0.07, 0.08, 0.04, 0xe2ae84, flat)
  for (const x of [-0.15, 0.05]) {
    v.box(x, 1.43, 0.205, 0.09, 0.07, 0.02, 0xffffff, flat)
    v.box(x + 0.025, 1.44, 0.22, 0.045, 0.05, 0.015, 0x1a1514, flat)
    v.box(x - 0.01, 1.52, 0.205, 0.11, 0.035, 0.025, hair)
  }
  // Cascos negros con detalle verde
  v.box(-0.27, 1.78, -0.05, 0.54, 0.05, 0.1, frame)
  for (const x of [-0.3, 0.23]) {
    v.box(x, 1.34, -0.09, 0.07, 0.24, 0.18, frame)
    v.box(x + (x < 0 ? -0.01 : 0.06), 1.39, -0.05, 0.02, 0.14, 0.1, accent, glow)
  }

  return v.build()
}

// El streamer del búnker nevado: sudadera roja y negra, tupé voluminoso, cascos dorados y puño en alto
export function buildCounterStreamer() {
  const v = new Voxels(406)
  const red = 0xd92638
  const dark = 0x181a24
  const gold = 0xf8b132
  const shoe = 0xf0f2f7
  const skin = 0xf0be95
  const hair = 0x3b261a
  const stubble = 0x4f3626

  // Zapatillas con detalle rojo y pantalones deportivos oscuros
  for (const x of [-0.22, 0.04]) {
    v.box(x, 0, -0.11, 0.18, 0.12, 0.28, shoe)
    v.box(x, 0.04, 0.16, 0.18, 0.05, 0.02, red, flat)
    v.box(x, 0.12, -0.1, 0.18, 0.42, 0.2, dark)
  }
  // Sudadera roja gaming con franjas negras y emblema dorado en el pecho
  v.box(-0.28, 0.54, -0.16, 0.56, 0.62, 0.32, red)
  v.box(-0.28, 0.54, -0.165, 0.56, 0.14, 0.33, dark)
  v.box(-0.08, 0.84, 0.165, 0.16, 0.16, 0.025, gold, glow)
  // Brazos: izquierdo en jarras y derecho en alto celebrando el contador
  v.box(-0.46, 0.66, -0.1, 0.18, 0.44, 0.2, red)
  v.box(-0.44, 0.56, -0.06, 0.14, 0.12, 0.14, skin, flat)
  v.box(0.28, 0.92, -0.08, 0.18, 0.44, 0.2, red)
  v.box(0.29, 1.36, -0.07, 0.16, 0.16, 0.16, skin, flat)

  // Cabeza con barba muy corta y sonrisa intensa
  v.box(-0.22, 1.16, -0.2, 0.44, 0.48, 0.4, skin, flat)
  v.box(-0.225, 1.15, 0.02, 0.45, 0.1, 0.19, stubble)
  v.box(-0.09, 1.22, 0.205, 0.18, 0.055, 0.02, 0xffffff, glow)
  // Tupé / pelo castaño oscuro con volumen hacia arriba
  v.box(-0.23, 1.54, -0.21, 0.46, 0.14, 0.44, hair)
  v.box(-0.18, 1.66, -0.12, 0.36, 0.1, 0.36, hair)
  v.box(-0.14, 1.74, -0.02, 0.28, 0.06, 0.26, hair)
  v.box(-0.23, 1.32, -0.22, 0.46, 0.24, 0.08, hair)
  // Ojos, nariz y cejas marcadas
  v.box(-0.03, 1.33, 0.2, 0.06, 0.07, 0.04, 0xdfa77e, flat)
  for (const x of [-0.15, 0.05]) {
    v.box(x, 1.41, 0.205, 0.09, 0.065, 0.02, 0xffffff, flat)
    v.box(x + 0.025, 1.42, 0.22, 0.045, 0.045, 0.015, 0x1a1514, flat)
    v.box(x - 0.01, 1.49, 0.205, 0.11, 0.035, 0.025, hair)
  }
  // Cascos gaming negros con aros dorados brillantes
  v.box(-0.26, 1.68, -0.16, 0.52, 0.05, 0.08, dark)
  for (const x of [-0.29, 0.22]) {
    v.box(x, 1.32, -0.09, 0.07, 0.24, 0.18, dark)
    v.box(x + (x < 0 ? -0.01 : 0.06), 1.37, -0.05, 0.02, 0.14, 0.1, gold, glow)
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
