import { Voxels, mulberry32 } from './voxels'
import { B, D, H, W, at } from './world'

export type StageKind = 'parkour' | 'climb' | 'maze' | 'hunt' | 'horde' | 'rain' | 'balloon' | 'ramp' | 'freeze' | 'run' | 'boss' | 'ships'
export type BossId =
  | 'pig' | 'golem' | 'glove' | 'tree' | 'top' | 'dragon' | 'snowman'
  | 'train' | 'ghost' | 'pinata' | 'robot' | 'disco' | 'clock' | 'keeper' | 'king'
export type CritterId = 'hamster' | 'ginger' | 'mimic'
export type CritterMode = 'wander' | 'chase' | 'mimic'
export type Cookie = 'plain' | 'choc' | 'hot' | 'jumper' | 'big' | 'crumb'
export type Weapon = 'sword' | 'snow' | 'ship'
type Vec3 = [number, number, number]

// Campo de las fases de naves: centro y medio ancho y alto
export const FIELD = { x: 48, y: 20, z: 48, hx: 9.5, hz: 15 }

// El pasillo de la fase de correr se repite cada tantos bloques
export const RUN_LOOP = 32

export interface MovingPlatform {
  x: number
  y: number
  z: number
  ax: number
  ay: number
  az: number
  hx: number
  hz: number
  speed: number
  phase: number
  // Si tiene switchId, aparece al golpear el interruptor correspondiente con la espada
  switchId?: number
}

export interface CrumbleTile {
  x: number
  y: number
  z: number
  hx: number
  hz: number
}

export interface BreakCrate {
  x: number
  y: number
  z: number
  kind: 'turbo' | 'heal' | 'switch'
  switchId?: number
  say?: string
}

export interface StageDef {
  day: number
  kind: StageKind
  boss: BossId | null
  // Nivel de las fases de naves, 0 en las demás
  ships: number
  // Especie de los bichos de la fase
  critter: { model: CritterId; mode: CritterMode; hex: number } | null
  // 0-3: sube con los días
  tier: number
  // 0-1: dificultad de la casilla, pensada para el nivel con el que se llega a ella
  level: number
  // Corazones que quita cada golpe enemigo
  bite: number
  critterHp: number
  title: string
  intro: string
  weapon: Weapon
  hearts: number
  blocks: Uint8Array<ArrayBuffer>
  spawn: { x: number; y: number; z: number; yaw: number }
  checkpoints: Vec3[]
  // Sitios donde se pisa, en orden, en las fases de plataformas
  route: Vec3[]
  // Chocolatinas doradas opcionales: cogerlas todas da la tercera estrella
  bonus: Vec3[]
  // Pipas gigantes del laberinto: hacen crecer por encima de los setos
  seeds: Vec3[]
  hedges: { x0: number; z0: number; x1: number; z1: number; floor: number; top: number } | null
  goal: Vec3 | null
  // Trampas del parkour: sopletes en los huecos y prensas sobre las plataformas
  traps: { kind: 'jet' | 'press'; x: number; y: number; z: number; w: number; d: number; h: number; phase: number; switchId?: number }[]
  // Plataformas móviles, galletas que se rompen al pisarlas y cajas/interruptores para golpear con la espada
  platforms: MovingPlatform[]
  crumbles: CrumbleTile[]
  crates: BreakCrate[]
  coins: Vec3[]
  critters: { x: number; y: number; z: number; range: number; delay?: number; cookie?: Cookie; wave?: number }[]
  // Salida de cada horno de la rebelión de las galletas
  ovens: [number, number][]
  arena: { x: number; y: number; z: number; r: number } | null
  rise: { from: number; speed: number } | null
  // Pasillo recto hacia -z: escalera de canicas o pista del directo
  lane: { x0: number; x1: number; z0: number; z1: number; y: number; step: number } | null
  time: number
  // Hora fija del cielo de la fase
  hour: number
  // Caja delimitadora de los bloques no vacíos (null si el escenario está vacío, p. ej. naves)
  bounds: [number, number, number, number, number, number] | null
  // Reintento del guante tras llegar al combate de boxeo: empieza en el ring
  ring?: boolean
  // Reintento desde el estanque: conserva las chocolatinas del recorrido.
  pond?: { collected: boolean[]; lost: number }
  // Al reintentar el directo se conserva lo conseguido durante las oleadas.
  mic?: { kills: number; power: number; wings: number; bombs: number; lost: number; elapsed: number }
}

interface Plan {
  kind: StageKind
  title: string
  intro: string
  weapon: Weapon
  hearts: number
  hour: number
  boss?: BossId
  ships?: number
  critter?: StageDef['critter']
  // Suelo A, suelo B y muro
  look?: [number, number, number]
}

// Una fase distinta detrás de cada puerta: ningún enemigo se repite
const PLAN: Plan[] = [
  {
    kind: 'parkour', title: 'Parkour de la fábrica', weapon: 'sword', hearts: 4, hour: 13,
    intro: 'Cruza la línea de montaje hasta el regalo gigante. Rompe cajas sorpresa y pulsa interruptores con la espada, aprovecha cintas y camas elásticas y esquiva sopletes y prensas.',
  },
  {
    kind: 'boss', boss: 'pig', title: 'El Porcino de la Hucha', weapon: 'snow', hearts: 5, hour: 12,
    intro: 'Dispárale bolas de nieve y salta sus ondas. Haz que se estrelle contra el muro para marearlo: conforme pierde vida, aprende nuevos trucos.',
    look: [B.SNOW, B.FLOOR_B, B.WOOD],
  },
  {
    kind: 'maze', title: 'El laberinto de los hámsters', weapon: 'sword', hearts: 4, hour: 22,
    intro: 'Recoge todas las monedas antes de que se acabe el tiempo. Los hámsters muerden y no paran de multiplicarse: cómete una pipa gigante, crece por encima de los setos y aplástalos a pisotones.',
    critter: { model: 'hamster', mode: 'wander', hex: 0xc98a4b },
    look: [B.SNOW, B.SNOW, B.GREEN],
  },
  {
    kind: 'run', title: 'Camino a la Selectividad', weapon: 'sword', hearts: 4, hour: 8.5,
    intro: 'Corres solo hasta el examen: cambia de carril a los lados y salta los pupitres. Esquiva a los profes y sal del carril que marque el ojo de halcón.',
  },
  {
    kind: 'climb', title: '¡Que sube el chocolate!', weapon: 'sword', hearts: 3, hour: 18.1,
    intro: 'Sube a lo más alto antes de que te alcance el chocolate caliente.',
  },
  {
    kind: 'boss', boss: 'glove', title: 'El Guante de la Velada', weapon: 'sword', hearts: 5, hour: 21,
    intro: 'Esquiva el puñetazo y contraataca con la espada mientras esté clavado en la lona.',
    look: [B.CREAM, B.VAT, B.RED],
  },
  {
    kind: 'horde', title: 'La rebelión de las galletas', weapon: 'sword', hearts: 6, hour: 16,
    intro: 'Dos hornadas de galletas rebeldes y luego el Galletón. Que no quede ni una.',
    critter: { model: 'ginger', mode: 'chase', hex: 0xb5733a },
    look: [B.CREAM, B.CHOC_LIGHT, B.WOOD],
  },
  {
    kind: 'ships', ships: 1, title: 'Escuadrón Polar', weapon: 'ship', hearts: 5, hour: 12,
    intro: 'Pilota la nave con el ratón, el dedo o WASD: dispara sola. Recoge las mejoras y guarda las bombas (clic derecho, Espacio o su botón) para los apuros.',
  },
  {
    kind: 'balloon', title: 'El Mundial de Globos', weapon: 'sword', hearts: 4, hour: 10,
    intro: 'Que el globo no toque el suelo: mira hacia arriba y dale 15 toques con la espada.',
    look: [B.CREAM, B.VAT, B.STEEL_LIGHT],
  },
  {
    kind: 'boss', boss: 'top', title: 'La Peonza Loca', weapon: 'sword', hearts: 5, hour: 15,
    intro: 'Rebota por toda la sala. Espera a que pierda fuelle y dale con la espada.',
    look: [B.WOOD, B.CREAM, B.RED],
  },
  {
    kind: 'rain', title: 'El Nubarrón de Carbón', weapon: 'sword', hearts: 4, hour: 19,
    intro: 'El nubarrón te persigue soltando carbón. Recoge todas las monedas sin quedarte debajo.',
    look: [B.SNOW, B.FLOOR_B, B.STEEL],
  },
  {
    kind: 'boss', boss: 'dragon', title: 'El Dragón Koi', weapon: 'snow', hearts: 5, hour: 17.8,
    intro: 'Derriba a los guardianes a bolazos para activar los puentes. Cruza los dos portales y vence al dragón.',
    look: [B.FLOOR_A, B.PURPLE, B.STEEL],
  },
  {
    kind: 'ramp', title: 'La carrera de canicas', weapon: 'sword', hearts: 4, hour: 8,
    intro: 'Sube por el carril libre. Las moradas rebotan en los bordes. ¡Rompe las canicas con el giro especial!',
  },
  {
    kind: 'ships', ships: 2, title: 'Lluvia de carbón', weapon: 'ship', hearts: 5, hour: 12,
    intro: 'Rompe el carbón y cruza las ondas por el hueco verde. Corta el grito del micro de Ibai con una bomba (Espacio o botón Bomba).',
  },
  {
    kind: 'freeze', title: '¡Estamos en directo!', weapon: 'sword', hearts: 4, hour: 17,
    intro: 'Cruza el plató hasta el regalo. Cuando la cámara se ponga en rojo, ni pestañees.',
  },
  {
    kind: 'boss', boss: 'train', title: 'El Tren del Hype', weapon: 'snow', hearts: 5, hour: 14,
    intro: 'Dispárale mientras da vueltas. Cuando pite, sal de su vía: si descarrila, duele el doble.',
    look: [B.FLOOR_B, B.STEEL_LIGHT, B.STEEL_DARK],
  },
  {
    kind: 'boss', boss: 'keeper', title: 'Penalti presidente', weapon: 'snow', hearts: 5, hour: 21.5,
    intro: 'Métele 7 goles al portero. Chuta a donde no esté y salta los balones que te devuelve.',
    look: [B.CREAM, B.CREAM, B.STEEL_DARK],
  },
  {
    kind: 'ships', ships: 3, title: 'La flota fantasma', weapon: 'ship', hearts: 5, hour: 12,
    intro: 'Las naves fantasma solo reciben daño cuando se dejan ver. Si ves una línea roja, apártate: detrás viene el láser.',
  },
  {
    kind: 'hunt', title: 'El almacén de regalos', weapon: 'sword', hearts: 5, hour: 23.5,
    intro: 'Algunos regalos tienen dientes. Búscalos por el almacén y ábrelos a espadazos antes de que te muerdan.',
    critter: { model: 'mimic', mode: 'mimic', hex: 0xc8323c },
    look: [B.WOOD, B.CREAM, B.PURPLE],
  },
  {
    kind: 'boss', boss: 'pinata', title: 'La Piñata', weapon: 'snow', hearts: 5, hour: 11,
    intro: 'Se columpia soltando caramelos. No te quedes debajo y dispárale cuando baje.',
    look: [B.CREAM, B.RED, B.TEAL],
  },
  {
    kind: 'boss', boss: 'robot', title: 'El Robot Empaquetador', weapon: 'sword', hearts: 5, hour: 6.5,
    intro: 'Su imán te arrastra: corre hacia fuera, salta la onda y dale cuando se recaliente.',
    look: [B.STEEL, B.STEEL_LIGHT, B.STEEL_DARK],
  },
  {
    kind: 'ships', ships: 4, title: 'La Nodriza Carbonera', weapon: 'ship', hearts: 5, hour: 12,
    intro: 'La nave insignia del Rey Carbón. Ábrete paso entre su escolta, vuela sus dos cañones y dispara al núcleo.',
  },
  {
    kind: 'boss', boss: 'clock', title: 'El Reloj de las Campanadas', weapon: 'sword', hearts: 5, hour: 23.9,
    intro: 'No se le puede pegar: cómete las 12 uvas saltando las agujas. Cada uva es una campanada.',
    look: [B.CREAM, B.WOOD, B.GOLD],
  },
  {
    kind: 'boss', boss: 'king', title: 'El Rey Carbón', weapon: 'snow', hearts: 6, hour: 4,
    intro: 'El jefe final. Cada tercio de vida aprende trucos nuevos: dispara sin parar y no dejes de moverte.',
    look: [B.STEEL_DARK, B.FLOOR_A, B.RED],
  },
]

export const stagePlan = (day: number) => PLAN[day - 1]

const glow = { glow: true }
export const heldModels = {
  sword: () => {
    const sword = new Voxels(41)
    sword.box(-0.04, 0, -0.02, 0.08, 0.7, 0.04, 0xdfe8ff, glow)
    sword.box(-0.02, 0.7, -0.02, 0.04, 0.06, 0.04, 0xdfe8ff, glow)
    sword.box(-0.14, -0.05, -0.04, 0.28, 0.06, 0.08, 0xf8b132)
    sword.box(-0.035, -0.26, -0.03, 0.07, 0.21, 0.06, 0x5a3320)
    return sword.build()
  },
  snow: () => {
    const blaster = new Voxels(42)
    blaster.box(-0.07, -0.07, -0.42, 0.14, 0.14, 0.42, 0x3a74c4)
    blaster.box(-0.09, -0.09, -0.5, 0.18, 0.18, 0.1, 0xe8f1ff)
    blaster.box(-0.05, -0.24, -0.1, 0.1, 0.18, 0.1, 0x14306b)
    blaster.box(-0.06, 0.07, -0.3, 0.12, 0.08, 0.16, 0x21c7b0, glow)
    return blaster.build()
  },
}

// Bloque superior de cada peldaño, compartido por la pista y las canicas.
export function laneTop(lane: NonNullable<StageDef['lane']>, z: number) {
  if (!lane.step) return lane.y
  const distance = lane.z0 - 2 - Math.max(lane.z1, Math.floor(z))
  return lane.y + Math.max(0, Math.floor(distance / lane.step))
}

export function buildStage(day: number): StageDef {
  const plan = PLAN[day - 1]
  const { kind } = plan
  const tier = Math.floor((day - 1) / 6)
  const level = (day - 1) / (PLAN.length - 1)
  const bite = day >= 17 ? 2 : 1
  const rand = mulberry32(day * 7919)
  const blocks = new Uint8Array(W * H * D)
  let minX = W, minY = H, minZ = D
  let maxX = -1, maxY = -1, maxZ = -1
  const set = (x: number, y: number, z: number, t: number) => {
    if (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D) {
      blocks[at(x, y, z)] = t
      if (t !== B.AIR) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
        if (z < minZ) minZ = z
        if (z > maxZ) maxZ = z
      }
    }
  }
  const fill = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, t)
  }
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]

  const def: StageDef = {
    day,
    kind,
    boss: plan.boss ?? null,
    ships: plan.ships ?? 0,
    critter: plan.critter ?? null,
    tier,
    level,
    bite,
    critterHp: day >= 13 ? 2 : 1,
    title: plan.title,
    intro: bite > 1 ? `${plan.intro} Aquí cada golpe quita ${bite} corazones.` : plan.intro,
    weapon: plan.weapon,
    hearts: plan.hearts,
    blocks,
    spawn: { x: 48.5, y: 8, z: 48.5, yaw: 0 },
    checkpoints: [],
    route: [],
    bonus: [],
    seeds: [],
    hedges: null,
    goal: null,
    traps: [],
    platforms: [],
    crumbles: [],
    crates: [],
    coins: [],
    critters: [],
    ovens: [],
    arena: null,
    rise: null,
    lane: null,
    time: 0,
    hour: plan.hour,
    bounds: null,
  }

  if (kind === 'ships') def.spawn = { x: FIELD.x, y: FIELD.y, z: FIELD.z + FIELD.hz - 4, yaw: 0 }

  if (kind === 'parkour') {
    // Recorrido artesanal en tres actos por la línea de montaje de la fábrica:
    // 1) Línea de montaje (cinta turbo, desvío elástico y plataforma móvil)
    // 2) Taller de chocolate y prensas (cama elástica, interruptor con espada y ascensor vertical)
    // 3) Torre del regalo gigante (cadena doble de trampolines con bonus en el aire, galletas quebradizas, sprint final y podio)

    // --- ACTO 1: LA LÍNEA DE MONTAJE (+X a lo largo de z = 24, y = 12) ---
    // Plataforma inicial con lazo rojo y arco de bastones de caramelo
    fill(14, 12, 22, 18, 12, 26, B.CREAM)
    fill(16, 12, 22, 16, 12, 26, B.RED)
    fill(14, 12, 24, 18, 12, 24, B.RED)
    for (const az of [22, 26]) {
      fill(18, 13, az, 18, 16, az, B.CANDY)
      set(18, 17, az, B.GLOW)
    }
    fill(18, 17, 23, 18, 17, 25, B.RED)
    def.spawn = { x: 16.5, y: 13, z: 24.5, yaw: -Math.PI / 2 }
    def.checkpoints.push([16.5, 13, 24.5])

    // Plataforma 1: salto de calentamiento + caja sorpresa turbo para estrenar la espada
    fill(21, 12, 23, 24, 12, 25, B.FLOOR_B)
    for (const z of [23, 25]) fill(21, 12, z, 24, 12, z, B.STEEL_LIGHT)
    def.crates.push({ x: 23.0, y: 13, z: 24.5, kind: 'turbo', say: '¡Turbo de chocolate! Más velocidad' })
    def.route.push([22.5, 13, 24.5])

    // Plataforma 2: cinta transportadora a favor (+X) bajo un arco de tuberías de la fábrica
    fill(27, 12, 23, 33, 12, 25, B.STEEL_LIGHT)
    fill(27, 12, 24, 33, 12, 24, B.BELT_XP)
    for (const pz of [21, 27]) {
      fill(30, 10, pz, 30, 17, pz, B.PIPE)
      set(30, 14, pz, B.PIPE_BLUE)
    }
    fill(30, 18, 21, 30, 18, 27, B.PIPE)
    set(30, 18, 24, B.GLOW)
    def.route.push([30.5, 13, 24.5])

    // Soplete en el hueco tras la cinta turbo
    def.traps.push({ kind: 'jet', x: 35.5, y: 12.5, z: 24.5, w: 0.7, d: 3, h: 5, phase: 0.4 })

    // Plataforma 3: aterrizaje amplio con cama elástica lateral hacia el Bonus #1
    fill(37, 12, 22, 41, 12, 26, B.FLOOR_B)
    fill(38, 12, 23, 40, 12, 25, B.STEEL_LIGHT)
    set(39, 12, 22, B.BOUNCE)
    // Balcón dorado lateral para la primera chocolatina dorada
    fill(38, 16, 16, 40, 16, 18, B.CHOC_LIGHT)
    set(39, 16, 17, B.GOLD)
    set(38, 17, 16, B.GLOW)
    set(40, 17, 16, B.GLOW)
    def.bonus.push([39.5, 18.2, 17.5])
    def.route.push([39.5, 13, 24.5])

    // Hueco 4: plataforma móvil horizontal con balizas luminosas debajo
    for (const bx of [43, 50]) {
      fill(bx, 9, 24, bx, 10, 24, B.STEEL_DARK)
      set(bx, 11, 24, B.TEAL)
    }
    def.platforms.push({ x: 46.5, y: 12, z: 24.5, ax: 2.6, ay: 0, az: 0, hx: 1.6, hz: 1.6, speed: 1.55, phase: 0 })
    def.route.push([46.5, 13, 24.5])

    // Punto de control 1: Plaza Dorada + caja corazón + cama elástica hacia el Acto 2
    fill(52, 12, 22, 56, 12, 26, B.GOLD)
    set(54, 12, 24, B.GLOW)
    for (const cx of [52, 56]) {
      set(cx, 13, 22, B.CANDY)
      set(cx, 14, 22, B.GLOW)
    }
    set(54, 12, 26, B.BOUNCE)
    def.checkpoints.push([54.5, 13, 24.5])
    def.crates.push({ x: 55.4, y: 13, z: 23.0, kind: 'heal' })
    def.route.push([54.5, 13, 24.5], [54.5, 13, 26.5])

    // --- ACTO 2: EL TALLER DE CHOCOLATE Y PRENSAS (+Z a lo largo de x = 54, y = 17..21) ---
    // Plataforma 5: cubierta de chocolate tras el salto elástico (+5 de altura)
    fill(52, 17, 30, 56, 17, 34, B.CHOC)
    fill(53, 17, 31, 55, 17, 33, B.CHOC_LIGHT)
    for (const cx of [52, 56]) for (const cz of [30, 34]) set(cx, 17, cz, B.PINK)
    def.route.push([54.5, 18, 32.5])

    // Plataforma 6: pasarela de chocolate con prensas e interruptor para la espada
    fill(53, 17, 37, 55, 17, 40, B.CHOC_LIGHT)
    fill(53, 17, 41, 55, 17, 44, B.CHOC)
    fill(54, 17, 41, 54, 17, 44, B.CHOC_LIGHT)
    fill(53, 17, 45, 55, 17, 47, B.CHOC)
    // Saliente lateral con el interruptor que apaga la prensa 2 y activa el puente hacia el Bonus #2
    set(52, 17, 41, B.STEEL_LIGHT)
    def.crates.push({
      x: 52.5, y: 18, z: 41.5, kind: 'switch', switchId: 1,
      say: '¡Interruptor activado! Prensa apagada y puente al bonus',
    })
    def.traps.push({ kind: 'press', x: 54.5, y: 18, z: 38.5, w: 3, d: 3, h: 0, phase: 0.2 })
    def.traps.push({ kind: 'press', x: 54.5, y: 18, z: 46.0, w: 3, d: 3, h: 0, phase: 1.8, switchId: 1 })
    // Plataforma puente que se materializa al golpear el interruptor 1 + balcón del Bonus #2
    def.platforms.push({ x: 57.5, y: 17, z: 46.0, ax: 0, ay: 0, az: 0, hx: 1.3, hz: 1.3, speed: 0, phase: 0, switchId: 1 })
    fill(59, 17, 45, 61, 17, 47, B.GOLD)
    set(60, 17, 46, B.GLOW)
    def.bonus.push([60.5, 19.2, 46.5])
    def.route.push([54.5, 18, 38.5], [54.5, 18, 43.0], [54.5, 18, 46.5])

    // Hueco 7: ascensor vertical hacia el mirador
    def.platforms.push({ x: 54.5, y: 19, z: 50.5, ax: 0, ay: 1.5, az: 0, hx: 1.6, hz: 1.6, speed: 1.6, phase: 1.2 })
    def.route.push([54.5, 20, 50.5])

    // Punto de control 2: Mirador de Caramelo (gira hacia -X por z = 56)
    fill(52, 21, 54, 56, 21, 58, B.GOLD)
    set(54, 21, 56, B.GLOW)
    for (const cz of [54, 58]) {
      set(56, 22, cz, B.CANDY)
      set(56, 23, cz, B.GLOW)
    }
    set(52, 21, 56, B.BOUNCE)
    def.checkpoints.push([54.5, 22, 56.5])
    def.route.push([54.5, 22, 56.5], [52.5, 22, 56.5])

    // --- ACTO 3: LA TORRE DEL REGALO GIGANTE (-X a lo largo de z = 56, y = 25..28) ---
    // Cadena doble de camas elásticas con Bonus #3 flotando en el punto más alto del segundo salto
    fill(44, 25, 55, 48, 25, 57, B.CREAM)
    fill(45, 25, 55, 47, 25, 57, B.RED)
    set(44, 25, 56, B.BOUNCE)
    def.route.push([46.5, 26, 56.5], [44.5, 26, 56.5])

    def.bonus.push([42.2, 30.6, 56.5])

    // Plataforma aérea B + caja turbo final + par de galletas quebradizas
    fill(35, 28, 54, 40, 28, 58, B.CHOC)
    fill(36, 28, 55, 39, 28, 57, B.GOLD)
    def.crates.push({ x: 36.0, y: 29, z: 56.5, kind: 'turbo', say: '¡Turbo final hacia el regalo!' })
    def.route.push([38.0, 29, 56.5])

    for (const cx of [32.5, 29.5]) {
      def.crumbles.push({ x: cx, y: 28, z: 56.5, hx: 1.2, hz: 1.2 })
      def.route.push([cx, 29, 56.5])
    }

    // Recta final: cinta turbo hacia -X con faroles festivos
    fill(22, 28, 55, 26, 28, 57, B.STEEL_LIGHT)
    fill(22, 28, 56, 26, 28, 56, B.BELT_XN)
    for (const px of [26, 22]) {
      for (const pz of [54, 58]) {
        fill(px, 28, pz, px, 30, pz, B.CANDY)
        set(px, 31, pz, B.GLOW)
      }
    }
    def.route.push([24.5, 29, 56.5])

    // Podio del Regalo Gigante
    fill(14, 28, 53, 18, 28, 59, B.CREAM)
    fill(16, 28, 53, 16, 28, 59, B.RED)
    fill(14, 28, 56, 18, 28, 56, B.RED)
    for (const px of [14, 18]) {
      for (const pz of [53, 59]) {
        fill(px, 29, pz, px, 32, pz, B.CANDY)
        set(px, 33, pz, B.GLOW)
      }
    }
    def.goal = [16.5, 30.2, 56.5]
    def.route.push([16.5, 29, 56.5])
  }

  if (kind === 'climb') {
    fill(38, 2, 38, 58, 3, 58, B.STEEL_DARK)
    let angle = 0
    let y = 4
    const steps: [number, number, number, number][] = []
    def.spawn = { x: 48.5, y: 4, z: 53.5, yaw: 0 }
    while (y < 33) {
      angle += 0.55 + rand() * 0.25
      // Los últimos escalones se arriman a la columna para que el salto final sea limpio
      const r = Math.min(3.6 + rand() * 1.8, 2.6 + Math.max(0, 32 - y) * 0.7)
      const bouncy = y > 6 && y < 26 && rand() < 0.16
      const belt = !bouncy && tier > 1 && rand() < 0.2
      const block = bouncy ? B.BOUNCE : belt ? pick([B.BELT_XP, B.BELT_ZN]) : y % 2 ? B.VAT : B.STEEL_LIGHT
      steps.push([Math.round(48 + Math.cos(angle) * r), y, Math.round(48 + Math.sin(angle) * r), block])
      y += bouncy ? 5 : 1
    }
    // La columna termina donde acaba la escalera: la meta está en su cima
    fill(47, 4, 47, 49, y - 1, 49, B.CHOC)
    for (let band = 6; band < y - 1; band += 4) fill(47, band, 47, 49, band, 49, B.CHOC_LIGHT)
    // Se empieza justo delante del primer escalón, por el lado de fuera
    const [sx, , sz] = steps[0]
    const out = Math.hypot(sx + 1 - 48.5, sz + 1 - 48.5)
    def.spawn = {
      x: sx + 1 + ((sx + 1 - 48.5) / out) * 2.6,
      y: 4,
      z: sz + 1 + ((sz + 1 - 48.5) / out) * 2.6,
      yaw: Math.atan2(sx + 1 - 48.5, sz + 1 - 48.5),
    }
    for (const [px, py, pz, block] of steps) {
      fill(px, py, pz, px + 1, py, pz + 1, block)
      def.route.push([px + 1, py + 1, pz + 1])
    }
    def.route.push([48.5, y + 1, 48.5])
    // Tres chocolatinas doradas repartidas por la subida, nunca sobre una cama elástica
    for (const part of [0.25, 0.5, 0.75]) {
      const step = steps.slice(Math.round(steps.length * part)).find((item) => item[3] !== B.BOUNCE)
      if (step) def.bonus.push([step[0] + 1, step[1] + 3.7, step[2] + 1])
    }
    fill(47, y, 47, 49, y, 49, B.CREAM)
    fill(48, y, 47, 48, y, 49, B.RED)
    fill(47, y, 48, 49, y, 48, B.RED)
    def.goal = [48.5, y + 2.4, 48.5]
    def.rise = { from: 2.5, speed: 0.34 * (1 + level * 0.5) }
  }

  if (kind === 'maze' || kind === 'hunt') {
    const n = kind === 'hunt' ? 8 : 7
    const size = n * 4 + 1
    const o = 48 - Math.floor(size / 2)
    const [, ground, hedge] = plan.look!
    fill(o - 1, 6, o - 1, o + size, 7, o + size, ground)
    fill(o, 8, o, o + size - 1, 10, o + size - 1, hedge)
    const seen = new Uint8Array(n * n)
    const carve = (cx: number, cz: number) => fill(o + cx * 4 + 1, 8, o + cz * 4 + 1, o + cx * 4 + 3, 10, o + cz * 4 + 3, B.AIR)
    const open = (cx: number, cz: number, ox: number, oz: number) => {
      const x = o + cx * 4 + 2 + ox * 2
      const z = o + cz * 4 + 2 + oz * 2
      fill(x - (ox ? 0 : 1), 8, z - (oz ? 0 : 1), x + (ox ? 0 : 1), 10, z + (oz ? 0 : 1), B.AIR)
    }
    const stack: [number, number][] = [[0, 0]]
    seen[0] = 1
    carve(0, 0)
    while (stack.length) {
      const [cx, cz] = stack[stack.length - 1]
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(
        ([ox, oz]) => cx + ox >= 0 && cz + oz >= 0 && cx + ox < n && cz + oz < n && !seen[cx + ox + (cz + oz) * n]
      )
      if (!next.length) {
        stack.pop()
        continue
      }
      const [ox, oz] = pick(next)
      open(cx, cz, ox, oz)
      carve(cx + ox, cz + oz)
      seen[cx + ox + (cz + oz) * n] = 1
      stack.push([cx + ox, cz + oz])
    }
    // Algunos atajos para que no haya un único camino
    for (let i = 0; i < n * 2; i++) open(Math.floor(rand() * (n - 1)), Math.floor(rand() * (n - 1)), rand() < 0.5 ? 1 : 0, 0)
    for (let i = 0; i < n; i++) open(Math.floor(rand() * (n - 1)), Math.floor(rand() * (n - 1)), 0, 1)
    const cells = Array.from({ length: n * n - 1 }, (_, i) => i + 1).sort(() => rand() - 0.5)
    const center = (cell: number): Vec3 => [o + (cell % n) * 4 + 2.5, 8.6, o + Math.floor(cell / n) * 4 + 2.5]
    const coinCells = kind === 'maze' ? cells.slice(0, 8) : []
    for (const cell of coinCells) def.coins.push(center(cell))
    // Los hámsters empiezan lejos de la salida
    const nests = kind === 'maze' ? cells.filter((cell) => (cell % n) + Math.floor(cell / n) > 3) : cells
    for (const cell of nests.slice(-(kind === 'hunt' ? 10 : 4) - Math.round(level * 4))) {
      const [x, , z] = center(cell)
      def.critters.push({ x, y: 8, z, range: 0 })
    }
    for (let i = 0; i < n; i += 2) set(o + i * 4 + 2, 11, o, B.GLOW), set(o + i * 4 + 2, 11, o + size - 1, B.GLOW)
    def.spawn = { x: o + 2.5, y: 8, z: o + 2.5, yaw: Math.PI }
    if (kind === 'maze') {
      def.time = 100
      for (let i = 0; i < 8; i++) def.critters.push({ x: 0, y: 8, z: 0, range: 0, delay: Infinity })
      // Una pipa por cuadrante lejano, mejor al fondo de un callejón sin salida
      const exits = (cell: number) => {
        const x = o + (cell % n) * 4 + 2
        const z = o + Math.floor(cell / n) * 4 + 2
        return [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dz]) => blocks[at(x + dx, 8, z + dz)] === B.AIR).length
      }
      for (const [qx, qz] of [[1, 0], [0, 1], [1, 1]]) {
        const pool = cells.filter((cell) => !coinCells.includes(cell) && +(cell % n > n / 2) === qx && +(Math.floor(cell / n) > n / 2) === qz)
        const cell = pool.find((item) => exits(item) === 1) ?? pool[0]
        if (cell !== undefined) def.seeds.push([center(cell)[0], 8.9, center(cell)[2]])
      }
      def.hedges = { x0: o, z0: o, x1: o + size, z1: o + size, floor: 8, top: 11 }
    }
  }

  if (kind === 'ramp' || kind === 'freeze') {
    // Un pasillo largo: se empieza en z alto y la meta está al fondo
    const stairs = kind === 'ramp'
    const lane = { x0: stairs ? 44 : 43, x1: stairs ? 52 : 53, z0: 82, z1: 16, y: 7, step: stairs ? 3 : 0 }
    const top = (z: number) => laneTop(lane, z)
    for (let z = lane.z1 - 6; z <= lane.z0 + 2; z++) {
      const y = top(z)
      const band = stairs ? Math.floor((80 - z) / 3) % 2 : (z >> 2) % 2
      fill(lane.x0, y - 1, z, lane.x1, y, z, stairs ? (band ? B.WOOD : B.CREAM) : band ? B.FLOOR_A : B.FLOOR_B)
      for (const x of [lane.x0 - 1, lane.x1 + 1]) fill(x, y - 1, z, x, y + 1, z, stairs ? B.RED : B.STEEL_DARK)
      if (z % 8 === 0) for (const x of [lane.x0 - 1, lane.x1 + 1]) set(x, y + 2, z, B.GLOW)
    }
    if (!stairs) {
      // Cintas que te mueven aunque te quedes quieto
      for (const z0 of [58, 36]) fill(lane.x0, lane.y, z0, lane.x1, lane.y, z0 + 3, B.BELT_ZP)
    }
    const end = top(lane.z1)
    fill(lane.x0, end, lane.z1 - 4, lane.x1, end, lane.z1 - 4, B.RED)
    def.lane = lane
    def.spawn = { x: 48.5, y: lane.y + 1, z: 80.5, yaw: 0 }
    def.goal = [48.5, end + 2.2, lane.z1 - 3.5]
    for (const part of [0.25, 0.5, 0.75]) {
      const z = Math.round(80 - (80 - lane.z1) * part)
      // Las doradas de la escalera invitan a cruzar de un lado al otro.
      const x = stairs
        ? (part === 0.5 ? lane.x1 - 1 : lane.x0 + 1)
        : lane.x0 + 1 + Math.floor(rand() * (lane.x1 - lane.x0 - 1))
      def.bonus.push([x + 0.5, top(z) + 2.6, z + 0.5])
      if (stairs) {
        fill(lane.x0, top(z), z, lane.x1, top(z), z, B.GOLD)
        def.checkpoints.push([48.5, top(z) + 1, z + 0.5])
      }
    }
    if (stairs) def.checkpoints.unshift([def.spawn.x, def.spawn.y, def.spawn.z])
  }

  if (kind === 'run') {
    // Pasillo del instituto con tres carriles y el aula del examen al fondo
    const lane = { x0: 44, x1: 52, z0: D - 1, z1: 8, y: 7, step: 0 }
    const floor = lane.y + 1
    const left = lane.x0 - 1
    const right = lane.x1 + 1
    for (let z = lane.z1; z < D; z++) {
      const k = z % RUN_LOOP
      for (let x = lane.x0; x <= lane.x1; x++) {
        const tile = (Math.floor((x - lane.x0) / 3) + (z >> 1)) % 2
        fill(x, lane.y - 1, z, x, lane.y, z, tile ? B.PLASTER : B.STONE)
      }
      for (const x of [left, right]) {
        fill(x, lane.y - 1, z, x, floor + 1, z, B.GREEN)
        fill(x, floor + 2, z, x, floor + 5, z, B.PLASTER)
        set(x, floor + 6, z, B.TIMBER)
        if (k % 8 === 4) set(x, floor + 5, z, B.GLOW)
      }
      if (k % 16 === 0) fill(left, floor + 6, z, right, floor + 6, z, B.TIMBER)
      // Izquierda: puertas de las aulas y un tablón de anuncios
      for (const door of [1, 21]) {
        if (k === door || k === door + 4) fill(left, floor, z, left, floor + 3, z, B.TIMBER)
        else if (k > door && k < door + 4) {
          fill(left, floor, z, left, floor + 2, z, B.WOOD)
          set(left, floor + 3, z, B.TIMBER)
          if (k === door + 2) set(left, floor + 2, z, B.GLASS)
        }
      }
      if (k >= 9 && k <= 16) {
        fill(left, floor + 2, z, left, floor + 3, z, k === 9 || k === 16 ? B.TIMBER : B.WOOD)
        if (k === 11 || k === 14) set(left, floor + 3, z, B.CREAM)
        if (k === 12) set(left, floor + 2, z, B.PINK)
      }
      // Derecha: taquillas y ventanas
      if ((k >= 4 && k <= 11) || (k >= 20 && k <= 27)) {
        fill(right, floor, z, right, floor + 2, z, z % 2 ? B.STEEL_LIGHT : B.STEEL)
      }
      if (k >= 13 && k <= 17) fill(right, floor + 2, z, right, floor + 4, z, B.GLASS)
    }
    // El aula del examen cierra el pasillo
    fill(left, lane.y - 1, lane.z1 - 4, right, floor + 6, lane.z1 - 1, B.PLASTER)
    fill(46, floor, lane.z1 - 1, 50, floor + 4, lane.z1 - 1, B.WOOD)
    fill(47, floor, lane.z1 - 1, 49, floor + 3, lane.z1 - 1, B.WINDOW)
    fill(left, floor + 6, lane.z1 - 1, right, floor + 6, lane.z1 - 1, B.GOLD)
    def.lane = lane
    def.spawn = { x: 48.5, y: floor, z: 118.5, yaw: 0 }
  }

  if (kind === 'boss' || kind === 'horde' || kind === 'rain' || kind === 'balloon') {
    const boss = plan.boss
    const r = boss === 'pig' ? 17 : 15
    const square = boss === 'glove'
    const [floorA, floorB, wall] = plan.look!
    for (let z = 48 - r - 2; z <= 48 + r + 2; z++) {
      for (let x = 48 - r - 2; x <= 48 + r + 2; x++) {
        const d = square ? Math.max(Math.abs(x - 47.5), Math.abs(z - 47.5)) : Math.hypot(x - 47.5, z - 47.5)
        if (d > r + 1.5) continue
        const rim = d > r
        // Cada sala tiene su dibujo en el suelo: damero, anillos o gajos
        const tile =
          boss === 'top' || boss === 'disco' || boss === 'clock'
            ? Math.floor(d / 3) % 2
            : boss === 'train' || boss === 'pinata' || kind === 'rain' || kind === 'balloon'
              ? Math.floor((Math.atan2(z - 47.5, x - 47.5) / Math.PI + 1) * 6) % 2
              : boss === 'keeper'
                ? (z >> 2) % 2
                : ((x >> 2) + (z >> 2)) % 2
        fill(x, 5, z, x, 7, z, rim ? wall : boss === 'keeper' && z % 8 ? B.GREEN : tile ? floorA : floorB)
        if (rim) fill(x, 8, z, x, square ? 8 : 10, z, wall)
        if (rim && (x + z) % 6 === 0) set(x, square ? 9 : 11, z, wall === B.TEAL || boss === 'dragon' ? B.TEAL : B.GLOW)
      }
    }
    if (square) {
      // Cuerdas del ring
      for (const c of [48 - r - 1, 48 + r]) {
        for (const e of [48 - r - 1, 48 + r]) fill(c, 8, e, c, 11, e, B.STEEL_LIGHT)
      }
      for (let i = 48 - r; i < 48 + r; i += 2) {
        for (const c of [48 - r - 1, 48 + r]) set(i, 10, c, B.RED), set(c, 10, i, B.RED)
      }
    }
    if (boss === 'keeper') {
      // La portería, al fondo
      for (const x of [42, 54]) fill(x, 8, 35, x, 12, 35, B.CREAM)
      fill(42, 12, 35, 54, 12, 35, B.CREAM)
      fill(42, 12, 33, 54, 12, 34, B.STEEL_LIGHT)
      fill(43, 7, 35, 53, 7, 35, B.CREAM)
    }
    def.arena = { x: 48, y: 8, z: 48, r: r - 0.5 }
    def.spawn = { x: 48, y: 8, z: 48 + r - 4, yaw: 0 }
    if (boss === 'dragon') {
      // Camino de los dos sellos. Los huecos se pueden saltar andando, sin esprintar.
      def.spawn = { x: 48, y: 12, z: 122, yaw: 0 }
      const island = (x: number, y: number, z: number, w: number, d: number) => {
        fill(x - w, y - 2, z - d, x + w - 1, y - 2, z + d - 1, B.DARK_STONE)
        fill(x - w, y - 1, z - d, x + w - 1, y - 1, z + d - 1, B.GOLD)
        fill(x - w + 1, y - 1, z - d + 1, x + w - 2, y - 1, z + d - 2, B.ROOF_RED)
        fill(x - 1, y - 1, z - d, x, y - 1, z + d - 1, B.CREAM)
        for (const i of [x - w, x + w - 1]) {
          set(i, y - 1, z - d, B.TEAL)
          set(i, y - 1, z + d - 1, B.TEAL)
        }
      }
      const torii = (y: number, z: number) => {
        for (const i of [44, 51]) {
          fill(i, y, z, i, y + 5, z, B.RED)
          set(i, y, z, B.DARK_STONE)
          set(i, y + 3, z + 1, B.GLOW)
        }
        fill(43, y + 4, z, 52, y + 4, z, B.RED)
        fill(42, y + 6, z, 53, y + 6, z, B.GOLD)
        fill(42, y + 7, z, 53, y + 7, z, B.DARK_STONE)
        for (const i of [41, 54]) set(i, y + 8, z, B.DARK_STONE)
        fill(47, y + 5, z, 48, y + 5, z, B.TEAL)
      }
      island(48, 12, 121, 4, 5)
      island(46, 12, 113, 3, 2)
      island(48, 12, 100, 5, 3)
      torii(12, 100)
      island(50, 11, 83, 4, 3)
      island(48, 11, 69, 5, 3)
      torii(11, 69)
      for (const [switchId, x, y, z] of [[1, 47, 11, 107], [2, 49, 10, 76]]) {
        def.platforms.push({ x, y, z, hx: 2.75, hz: 2.75, ax: 2, ay: 0, az: 0, speed: 1.2, phase: 0, switchId })
      }
      def.crumbles.push(
        { x: 46, y: 11, z: 93.5, hx: 2.5, hz: 2 },
        { x: 49, y: 10, z: 88.75, hx: 2.5, hz: 1.75 }
      )
      def.bonus.push([44, 13, 113], [45, 13, 93.5], [53, 12, 83])

      // Pagodas escalonadas con aleros de nieve y faroles a ambos lados del valle.
      for (const [x, z, floors] of [[29, 98, 3], [65, 110, 2], [68, 78, 4], [32, 66, 2], [26, 33, 4], [70, 32, 3]]) {
        fill(x - 3, 0, z - 3, x + 3, 6, z + 3, B.DARK_STONE)
        for (let i = 0; i < floors; i++) {
          const y = 7 + i * 6
          const r = 5 - i
          fill(x - r + 1, y, z - r + 1, x + r - 1, y + 3, z + r - 1, B.RED)
          for (const side of [-1, 1]) {
            fill(x - 1, y + 1, z + side * (r - 1), x + 1, y + 2, z + side * (r - 1), B.GLOW)
            fill(x + side * (r - 1), y + 1, z - 1, x + side * (r - 1), y + 2, z + 1, B.GLOW)
            for (const end of [-1, 1]) {
              set(x + side * r, y + 3, z + end * r, B.GLOW)
              set(x + side * (r + 1), y + 5, z + end * (r + 1), B.SNOW)
            }
          }
          fill(x - r - 1, y + 4, z - r - 1, x + r + 1, y + 4, z + r + 1, B.ROOF_BLUE)
          fill(x - r, y + 5, z - r, x + r, y + 5, z + r, B.SNOW)
        }
        fill(x, 7 + floors * 6, z, x, 9 + floors * 6, z, B.GOLD)
        set(x, 10 + floors * 6, z, B.TEAL)
      }
      torii(8, 35)
      for (const x of [40, 54]) for (const z of [40, 54]) {
        fill(x, 8, z, x + 1, 12, z + 1, B.RED)
        fill(x, 11, z, x + 1, 11, z + 1, B.GLOW)
        fill(x - 1, 13, z - 1, x + 2, 13, z + 2, B.ROOF_BLUE)
        fill(x, 14, z, x + 1, 14, z + 1, B.SNOW)
      }
    }
    const spot = (min: number, max: number): [number, number] => {
      const a = rand() * Math.PI * 2
      const d = min + rand() * (max - min)
      return [48 + Math.cos(a) * d, 48 + Math.sin(a) * d]
    }
    if (kind === 'horde') {
      // Un horno encastrado en el muro de cada punto cardinal
      for (const [ux, uz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
        const cell = (k: number, t: number): [number, number] => [47.5 + ux * (k + 0.5) - uz * (t + 0.5), 47.5 + uz * (k + 0.5) + ux * (t + 0.5)]
        for (let k = r; k <= r + 3; k++) {
          for (let t = -3; t <= 2; t++) {
            const [x, z] = cell(k, t)
            fill(x, 8, z, x, 12, z, B.BRICK)
            set(x, 13, z, k === r ? B.GOLD : B.DARK_STONE)
          }
        }
        for (let t = -2; t <= 1; t++) {
          const [x, z] = cell(r, t)
          fill(x, 8, z, x, 9, z, B.AIR)
          const [gx, gz] = cell(r + 1, t)
          fill(gx, 8, gz, gx, 9, gz, B.COAL)
        }
        const [cx, cz] = cell(r + 2, 1)
        fill(cx, 14, cz, cx, 16, cz, B.STEEL_DARK)
        def.ovens.push([48 + ux * (r - 2.5), 48 + uz * (r - 2.5)])
      }
      // Dos hornadas (normales; luego de chocolate, picantes y saltarinas) y el Galletón que se parte en migas
      const extra = Math.round(level * 4)
      const waves: [Cookie, number][][] = [
        [['plain', 5 + extra]],
        [['plain', 2 + extra], ['choc', 2], ['hot', 2], ['jumper', 2]],
        [['big', 1], ['hot', 1], ['jumper', extra], ['crumb', 6]],
      ]
      waves.forEach((list, wave) => {
        let n = 0
        for (const [cookie, count] of list) {
          for (let i = 0; i < count; i++, n++) {
            // La primera hornada no sale por el horno de detrás
            const [ox, oz] = def.ovens[wave === 0 ? n % 3 : cookie === 'big' ? 0 : n % 4]
            const jitter = (rand() - 0.5) * 2
            def.critters.push({ x: ox + jitter, y: 8, z: oz + jitter, range: 0, delay: cookie === 'big' ? 1.2 : 0.4 + n * 0.55, cookie, wave })
          }
        }
      })
    }
    if (kind === 'rain') {
      for (let i = 0; i < 14; i++) {
        const [x, z] = spot(3, r - 3)
        def.coins.push([x, 8.6, z])
      }
      def.time = 80
    }
  }

  def.bounds = maxX >= 0 ? [minX, minY, minZ, maxX, maxY, maxZ] : null
  return def
}
