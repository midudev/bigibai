import { CanvasTexture, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { StageCtx } from './actors'
import { RUN_LOOP, type StageDef } from './stages'
import { Voxels, mulberry32 } from './voxels'
import { drawIbai } from './world'

const flat = { jitter: 0 }
const glow = { jitter: 0, glow: true }
const SKIN = 0xf0c39a
const INK = 0x1a1a2a

// Vueltas del pasillo antes de que asome el aula: al bajar de LOOP_MIN se devuelve todo atrás y no se nota
const LAPS = 13
const LOOP_MIN = 91
const AHEAD = 58
const START = 1.2
const PROF_SPEED = 2.2
const DESKS = 30
const BOARDS = 18
const PROFS = 12

type ThingKind = 'desk' | 'board' | 'prof'
// Medio ancho, medio fondo y alto con el que choca cada obstáculo
const BOX: Record<ThingKind, { hx: number; hz: number; top: number }> = {
  desk: { hx: 1.2, hz: 0.45, top: 0.75 },
  board: { hx: 1.3, hz: 0.3, top: 2.7 },
  prof: { hx: 0.6, hz: 0.4, top: 2.4 },
}

const LINES = [
  'Si el examen dura 90 minutos, yo me voy en el 91',
  'Mi examen es una obra de arte',
  'No corráis por los pasillos',
  'Esto entra en el examen',
  'Sacad un folio, que hay examen sorpresa',
]

function buildModels() {
  const desk = new Voxels(91)
  desk.box(-1.2, 0.72, -0.45, 2.4, 0.12, 0.9, 0xc89a5a)
  for (const x of [-1.1, 1]) for (const z of [-0.4, 0.3]) desk.box(x, 0, z, 0.1, 0.72, 0.1, 0x4a5d85, flat)
  desk.box(-1.1, 0.48, -0.4, 2.2, 0.08, 0.8, 0x4a5d85)
  desk.box(-0.8, 0.84, -0.2, 0.6, 0.15, 0.45, 0xc8323c)
  desk.box(-0.75, 0.99, -0.15, 0.5, 0.12, 0.4, 0x3a74c4)
  desk.box(0.2, 0.84, -0.25, 0.55, 0.02, 0.6, 0xffffff, flat)

  // Pizarra con ruedas, llena de fórmulas
  const board = new Voxels(92)
  for (const x of [-1.15, 0.95]) {
    board.box(x, 0, -0.35, 0.2, 0.2, 0.7, 0x24242c)
    board.box(x + 0.05, 0.2, -0.06, 0.1, 0.8, 0.12, 0x8fa3b8, flat)
  }
  board.box(-1.3, 0.9, -0.12, 2.6, 1.8, 0.24, 0x9a6b3a)
  board.box(-1.18, 1.02, 0.12, 2.36, 1.56, 0.04, 0x1f4d3a, flat)
  for (const [x, y, w] of [[-1, 2.3, 0.9], [-1, 2.05, 1.5], [-1, 1.8, 0.6], [-0.2, 1.8, 0.9], [-1, 1.4, 1.9]]) {
    board.box(x, y, 0.16, w, 0.06, 0.02, 0xffffff, glow)
  }

  // Dos profes: uno con moño y folios, otro calvo con barba y carpeta
  const profs = [0, 1].map((variant) => {
    const v = new Voxels(93 + variant)
    const [pants, top, hair] = variant ? [0x2c2f3f, 0x7a2f3a, 0xb8b8c0] : [0x5a4a3a, 0x239150, 0x3a2414]
    for (const x of [-0.45, 0.05]) {
      v.box(x, 0, -0.25, 0.4, 1.1, 0.5, pants)
      v.box(x, 0, 0.25, 0.4, 0.18, 0.15, 0x2a1a12)
    }
    v.box(-0.6, 1.1, -0.35, 1.2, 1.1, 0.7, top)
    v.box(-0.22, 1.95, 0.35, 0.44, 0.25, 0.04, 0xf2f2f2, flat)
    for (const x of [-0.95, 0.6]) {
      v.box(x, 1.2, -0.25, 0.35, 1, 0.5, top)
      v.box(x, 0.92, -0.2, 0.35, 0.28, 0.4, SKIN)
    }
    v.box(-0.45, 2.2, -0.4, 0.9, 0.9, 0.8, SKIN, flat)
    for (const x of [-0.36, 0.06]) {
      v.box(x, 2.6, 0.4, 0.3, 0.2, 0.04, INK, flat)
      v.box(x + 0.05, 2.63, 0.43, 0.2, 0.14, 0.02, 0xdff4ff, glow)
    }
    v.box(-0.06, 2.67, 0.4, 0.12, 0.05, 0.04, INK, flat)
    if (variant) {
      v.box(-0.47, 2.22, 0.36, 0.94, 0.32, 0.08, hair)
      v.box(-0.47, 2.5, -0.42, 0.94, 0.45, 0.2, hair)
      for (const x of [-0.49, 0.43]) v.box(x, 2.45, -0.4, 0.06, 0.4, 0.6, hair)
      v.box(-1.07, 1.4, -0.3, 0.12, 0.7, 0.6, 0x3a74c4)
    } else {
      v.box(-0.15, 2.38, 0.4, 0.3, 0.06, 0.03, 0x7a2a2a, flat)
      v.box(-0.5, 2.85, -0.45, 1, 0.35, 0.9, hair)
      v.box(-0.5, 2.2, -0.45, 1, 0.7, 0.2, hair)
      v.box(-0.25, 3.15, -0.35, 0.5, 0.35, 0.45, hair)
      for (const x of [-0.5, 0.44]) v.box(x, 2.3, -0.4, 0.06, 0.6, 0.7, hair)
      v.box(0.55, 0.9, 0.2, 0.5, 0.65, 0.06, 0xffffff, flat)
    }
    return v.build()
  })

  // El ojo de halcón: amarillo, con ceja de plumas y alguna vena de tanto revisar
  const eye = new Voxels(95)
  eye.box(-1.3, -1.1, -1, 2.6, 2.2, 2, 0xf2f6ff)
  eye.box(-0.75, -0.75, 1, 1.5, 1.5, 0.08, 0xf8b132, glow)
  eye.box(-0.38, -0.38, 1.06, 0.76, 0.76, 0.06, 0x111118, glow)
  eye.box(-0.25, 0.1, 1.1, 0.2, 0.2, 0.03, 0xffffff, glow)
  eye.box(-1.45, 0.75, -1.1, 2.9, 0.55, 2.3, 0x6b3620)
  eye.box(-1.45, 1.1, -1.1, 0.9, 0.35, 2.3, 0x8a5a30)
  for (const [x, y] of [[-1.15, -0.5], [0.85, 0.3], [0.8, -0.8]]) eye.box(x, y, 1, 0.3, 0.06, 0.03, 0xc8323c, flat)

  const strip = new Voxels(96)
  strip.box(-0.5, 0, -0.5, 1, 0.06, 1, 0xffffff, glow)

  // El profe de Selectividad, disfrazado de Ibai: birrete, gafas y el montón de exámenes
  const ibai = new Voxels(19)
  drawIbai(ibai)
  ibai.box(-0.55, 2.78, -0.55, 1.1, 0.22, 1.1, INK)
  ibai.box(-0.85, 3, -0.85, 1.7, 0.1, 1.7, INK)
  ibai.box(0.75, 2.6, 0.75, 0.08, 0.42, 0.08, 0xf8b132, glow)
  for (const x of [-0.47, 0.07]) {
    ibai.box(x, 1.95, 0.66, 0.4, 0.05, 0.03, INK, flat)
    ibai.box(x, 2.27, 0.66, 0.4, 0.05, 0.03, INK, flat)
    ibai.box(x, 1.95, 0.66, 0.05, 0.37, 0.03, INK, flat)
    ibai.box(x + 0.35, 1.95, 0.66, 0.05, 0.37, 0.03, INK, flat)
  }
  ibai.box(-0.07, 2.12, 0.66, 0.14, 0.05, 0.03, INK, flat)
  ibai.box(0.62, 1.9, -0.2, 0.75, 0.35, 0.6, 0xffffff, flat)
  ibai.box(0.66, 2.25, -0.16, 0.6, 0.03, 0.4, 0xc8323c, flat)

  return { desk: desk.build(), board: board.build(), profs, eye: eye.build(), strip: strip.build(), ibai: ibai.build() }
}

function signTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')!
  g.fillStyle = '#9a6b3a'
  g.fillRect(0, 0, 512, 96)
  g.fillStyle = '#1f4d3a'
  g.fillRect(8, 8, 496, 80)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#ffffff'
  let size = 56
  g.font = `${size}px Pixel, monospace`
  while (size > 20 && g.measureText('SELECTIVIDAD').width > 460) g.font = `${--size}px Pixel, monospace`
  g.fillText('SELECTIVIDAD', 256, 50)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// Fase de correr: el motor empuja al jugador hacia -z a `pace` y le cambia de carril; aquí va todo lo demás
export function createRunner(ctx: StageCtx, def: StageDef) {
  const { pos } = ctx.player
  const lane = def.lane!
  const floor = lane.y + 1
  const width = (lane.x1 - lane.x0 + 1) / 3
  const laneX = (i: number) => lane.x0 + width * (i + 0.5)
  const laneOf = (x: number) => Math.max(0, Math.min(2, Math.floor((x - lane.x0) / width)))
  const finishZ = lane.z1 + 4.5
  const course = def.spawn.z - finishZ + LAPS * RUN_LOOP
  let laps = LAPS
  const left = () => pos.z - finishZ + laps * RUN_LOOP

  // El recorrido sale siempre igual: filas de obstáculos con hueco para el ojo de halcón y tres chocolatinas
  const rand = mulberry32(def.day * 4241)
  const varSpots = [0.34, 0.6, 0.83].map((k) => k * course)
  const goldSpots = [0.2, 0.47, 0.72].map((k) => k * course)
  const rows: { at: number; items: [ThingKind, number][]; gold: number }[] = []
  for (let at = 32, gi = 0; at < course - 34; ) {
    const k = at / course
    if (varSpots.some((v) => at > v - 10 && at < v + 36)) {
      at += 4
      continue
    }
    const order = [0, 1, 2]
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    const [a, b, c] = order
    if (gi < goldSpots.length && at >= goldSpots[gi]) {
      rows.push({ at, items: [['desk', a]], gold: a })
      gi++
    } else {
      const pool = k < 0.18 ? [0, 0, 4] : k < 0.45 ? [0, 1, 1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]
      const pattern = pool[Math.floor(rand() * pool.length)]
      const items: [ThingKind, number][] =
        pattern === 0 ? [['desk', a]]
        : pattern === 1 ? [['desk', a], ['desk', b]]
        : pattern === 2 ? [['desk', a], ['desk', b], ['desk', c]]
        : pattern === 3 ? [['board', a], ['desk', b]]
        : pattern === 4 ? [['prof', a]]
        : pattern === 5 ? [['prof', a], ['prof', b]]
        : [['board', a], ['board', b]]
      rows.push({ at, items, gold: -1 })
    }
    at += 11 + rand() * 5 - k * 2.5
  }

  const geos = buildModels()
  const meshes: Mesh[] = []
  const add = <T extends Mesh>(mesh: T) => {
    mesh.frustumCulled = false
    mesh.layers.enable(1)
    ctx.scene.add(mesh)
    meshes.push(mesh)
    return mesh
  }
  const m4 = new Matrix4()
  const q = new Quaternion()
  const p = new Vector3()
  const s = new Vector3()
  const up = new Vector3(0, 1, 0)
  const tilt = new Vector3(0, 0, 1)
  const color = new Color()
  const desks = add(new InstancedMesh(geos.desk, ctx.mat, DESKS))
  const boards = add(new InstancedMesh(geos.board, ctx.mat, BOARDS))
  const profs = geos.profs.map((geo) => add(new InstancedMesh(geo, ctx.mat, PROFS)))
  const gold = add(new InstancedMesh(ctx.coinGeo, ctx.mat, goldSpots.length))
  const strips = add(new InstancedMesh(geos.strip, ctx.mat, 3))
  for (const mesh of [desks, boards, ...profs, gold, strips]) mesh.count = 0
  for (let i = 0; i < 3; i++) strips.setColorAt(i, color.set(0xff3b4a))
  const eye = add(new Mesh(geos.eye, ctx.mat))
  eye.visible = false
  const ibai = add(new Mesh(geos.ibai, ctx.mat))
  ibai.position.set(48.5, floor, lane.z1 + 1.3)
  ibai.scale.setScalar(1.4)
  const signTex = signTexture()
  const sign = add(new Mesh(new PlaneGeometry(6.4, 1.2), new MeshBasicMaterial({ map: signTex })))
  sign.position.set(48.5, floor + 5.2, lane.z1 + 0.03)

  let time = 0
  let ended = false
  let started = false
  let cooldown = 0
  let talk = 4
  let line = 0
  let shown = -1
  let greeted = false
  let goldTaken = 0
  let next = 0
  const things: { kind: ThingKind; look: number; x: number; z: number; hit: boolean; said: boolean; step: number }[] = []
  const golds: { x: number; y: number; z: number }[] = []
  const pace = () => (ended || time < START ? 0 : 8.6 + 3 * (1 - left() / course))

  const spawn = () => {
    const done = course - left()
    while (next < rows.length && rows[next].at - done < AHEAD) {
      const row = rows[next++]
      const z = pos.z - (row.at - done)
      // Los profes vienen de frente: salen más lejos para cruzarse contigo justo en su fila
      const lead = (PROF_SPEED * (row.at - done)) / Math.max(pace(), 8.6)
      for (const [kind, i] of row.items) {
        things.push({ kind, look: Math.random() < 0.5 ? 0 : 1, x: laneX(i), z: kind === 'prof' ? z - lead : z, hit: false, said: false, step: Math.random() * 6 })
      }
      if (row.gold >= 0) golds.push({ x: laneX(row.gold), y: floor + 2.3, z })
    }
  }

  const updateThings = (dt: number) => {
    let nd = 0
    let nb = 0
    const np = [0, 0]
    for (let i = things.length - 1; i >= 0; i--) {
      const t = things[i]
      if (t.z > pos.z + 8) {
        things.splice(i, 1)
        continue
      }
      if (t.kind === 'prof') {
        t.z += PROF_SPEED * dt
        t.step += dt * 7
        if (!t.said && talk <= 0 && t.z < pos.z && pos.z - t.z < 18) {
          t.said = true
          talk = 4
          ctx.say(`«${LINES[line++ % LINES.length]}»`)
        }
      }
      const box = BOX[t.kind]
      if (!t.hit && !ended && Math.abs(pos.x - t.x) < box.hx + 0.3 && Math.abs(pos.z - t.z) < box.hz + 0.3 && pos.y < floor + box.top) {
        t.hit = true
        ctx.hurt(0, 0)
        ctx.sound('clang')
        ctx.shake(0.3)
        ctx.burst(t.x - 0.5, floor + 0.4, t.z - 0.5, t.kind === 'desk' ? 0xc89a5a : t.kind === 'board' ? 0x1f4d3a : 0xf2e6c9, 10)
        if (t.kind === 'prof') ctx.say('«¡A jefatura de estudios!»')
      }
      if (t.kind === 'desk' && nd < DESKS) {
        // Un pupitre arrollado se queda volcado
        q.setFromAxisAngle(tilt, t.hit ? 1.2 : 0)
        desks.setMatrixAt(nd++, m4.compose(p.set(t.x, floor + (t.hit ? 0.5 : 0), t.z), q, s.set(1, 1, 1)))
      } else if (t.kind === 'board' && nb < BOARDS) {
        boards.setMatrixAt(nb++, m4.makeTranslation(t.x, floor, t.z))
      } else if (t.kind === 'prof' && np[t.look] < PROFS) {
        q.setFromAxisAngle(up, Math.sin(t.step) * 0.08)
        profs[t.look].setMatrixAt(np[t.look]++, m4.compose(p.set(t.x, floor + Math.abs(Math.sin(t.step)) * 0.12, t.z), q, s.setScalar(0.8)))
      }
      ctx.blob(t.x, floor, t.z, t.kind === 'prof' ? 0.6 : 1.2)
    }
    desks.count = nd
    boards.count = nb
    profs.forEach((mesh, i) => (mesh.count = np[i]))
    for (const mesh of [desks, boards, ...profs]) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
  }

  const updateGold = () => {
    q.setFromAxisAngle(up, -time * 3)
    let n = 0
    for (let i = golds.length - 1; i >= 0; i--) {
      const g = golds[i]
      const dx = g.x - pos.x
      const dy = g.y - pos.y - 0.9
      const dz = g.z - pos.z
      if (dx * dx + dy * dy + dz * dz < 1.69) {
        golds.splice(i, 1)
        goldTaken++
        ctx.sound('coin')
        ctx.burst(g.x - 0.5, g.y - 0.5, g.z - 0.5, 0xffe08a, 16)
        ctx.hud({ bonus: [goldTaken, goldSpots.length] })
        ctx.say(goldTaken < goldSpots.length ? 'Chocolatina dorada' : '¡Todas las chocolatinas doradas!')
        continue
      }
      if (g.z > pos.z + 8) {
        golds.splice(i, 1)
        continue
      }
      gold.setMatrixAt(n++, m4.compose(p.set(g.x, g.y + Math.sin(time * 3 + i) * 0.15, g.z), q, s.set(2, 2, 2)))
    }
    gold.count = n
    if (n) gold.instanceMatrix.needsUpdate = true
  }

  // El ojo de halcón pinta de rojo uno o dos carriles y al rato lo revisa: hay que estar en otro
  const WARN = 1.6
  const ZAP = 0.35
  const OUT = 0.6
  const watch = { i: 0, t: -1, zapped: false, lanes: [] as number[] }
  const updateEye = (dt: number) => {
    if (watch.t < 0) {
      eye.visible = false
      strips.count = 0
      if (ended || watch.i >= varSpots.length || course - left() < varSpots[watch.i]) return
      const mine = laneOf(pos.x)
      watch.lanes = watch.i === 0 ? [mine] : [mine, (mine + 1 + Math.floor(Math.random() * 2)) % 3]
      watch.t = 0
      watch.zapped = false
      ctx.say(watch.i++ === 0 ? '¡El ojo de halcón vigila la clase! Sal del carril rojo' : '¡Revisión del VAR!')
      ctx.sound('roar')
    }
    watch.t += dt
    if (!watch.zapped && watch.t >= WARN) {
      watch.zapped = true
      ctx.shake(0.4)
      ctx.sound('slam')
      for (const i of watch.lanes) for (let k = 0; k < 5; k++) ctx.burst(laneX(i) - 0.5, floor, pos.z - 2 - k * 4 - 0.5, 0xff3b4a, 4)
      if (!ended && watch.lanes.includes(laneOf(pos.x))) {
        ctx.hurt(0, 0)
        ctx.say('«¡Lo ha visto el VAR!»')
      }
    }
    const appear = Math.min(1, watch.t / 0.4, Math.max(0, (WARN + ZAP + OUT - watch.t) / 0.4))
    const target = watch.lanes.reduce((sum, i) => sum + laneX(i), 0) / watch.lanes.length
    eye.visible = appear > 0.01
    eye.position.set(48.5 + (target - 48.5) * 0.5, floor + 3.6 + Math.sin(time * 2) * 0.2, pos.z - 12)
    eye.rotation.set(0.3, Math.atan2(target - eye.position.x, 6), 0, 'YXZ')
    eye.scale.setScalar(1.1 * appear)
    // El rojo late cada vez más deprisa hasta el destello
    const zap = watch.t >= WARN && watch.t < WARN + ZAP
    const beat = 0.6 + 0.4 * Math.sin(watch.t * (8 + watch.t * 10))
    strips.count = watch.t < WARN + ZAP ? watch.lanes.length : 0
    if (strips.count > 0) {
      for (let n = 0; n < watch.lanes.length; n++) {
        const i = watch.lanes[n]
        strips.setMatrixAt(n, m4.compose(p.set(laneX(i), floor + 0.02, pos.z - 6), q.identity(), s.set(width - 0.3, 1, 30)))
        strips.setColorAt(n, zap ? color.set(0xffffff) : color.setRGB(beat, 0.23 * beat, 0.29 * beat))
      }
      strips.instanceMatrix.needsUpdate = true
      strips.instanceColor!.needsUpdate = true
    }
    if (watch.t >= WARN + ZAP + OUT) watch.t = -1
  }

  // Una estrella por llegar, otra por perder un corazón como mucho y otra por las tres chocolatinas
  const finish = () => {
    ended = true
    const lost = def.hearts - ctx.hearts()
    ctx.say('¡Has llegado a tiempo al examen!')
    ctx.win(1 + (lost <= def.bite ? 1 : 0) + (goldTaken === goldSpots.length ? 1 : 0))
  }

  const showLeft = () => {
    const meters = Math.max(0, Math.ceil(left()))
    if (meters === shown) return
    shown = meters
    ctx.hud({ boss: { name: def.title, hp: meters, max: Math.ceil(course) } })
  }

  ctx.hud({ coins: null, time: null, bonus: [0, goldSpots.length] })
  ctx.liquid(null)
  ctx.foeFlash.value = 0
  showLeft()

  return {
    // Velocidad a la que el motor hace avanzar al jugador
    get pace() {
      return pace()
    },
    update(dt: number) {
      time += dt
      if (ended) {
        ibai.position.y = floor + Math.abs(Math.sin(time * 4)) * 0.2
        ctx.blob(ibai.position.x, floor, ibai.position.z, 1.4)
        return
      }
      cooldown -= dt
      talk -= dt
      if (!started && time >= START) {
        started = true
        ctx.say('¡Corre, que empieza la Selectividad!')
      }
      if (laps > 0 && pos.z < LOOP_MIN) {
        laps--
        pos.z += RUN_LOOP
        for (const t of things) t.z += RUN_LOOP
        for (const g of golds) g.z += RUN_LOOP
      }
      spawn()
      updateThings(dt)
      updateGold()
      updateEye(dt)
      if (!greeted && laps === 0 && pos.z - finishZ < 60) {
        greeted = true
        talk = Infinity
        ctx.say('«Ya estoy aquí, ya he llegado, ya voy a salvar vuestros exámenes»')
      }
      ibai.position.y = floor + (greeted ? Math.abs(Math.sin(time * 4)) * 0.2 : 0)
      ctx.blob(ibai.position.x, floor, ibai.position.z, 1.4)
      if (!ended && laps === 0 && pos.z <= finishZ) finish()
      showLeft()
    },
    // Estado para las pruebas automáticas
    peek() {
      return {
        left: left(),
        laps,
        pace: pace(),
        lane: laneOf(pos.x),
        gold: goldTaken,
        watched: watch.t >= 0 ? watch.lanes : null,
        golds: golds.map((g) => ({ x: g.x, z: g.z })),
        things: things.map((t) => ({ kind: t.kind, x: t.x, z: t.z })),
      }
    },
    attack() {
      if (cooldown > 0 || ended) return false
      cooldown = 0.36
      ctx.sound('swing')
      return true
    },
    special() {
      return false
    },
    dispose() {
      for (const mesh of meshes) {
        ctx.scene.remove(mesh)
        if (mesh instanceof InstancedMesh) mesh.dispose()
      }
      for (const geo of [geos.desk, geos.board, ...geos.profs, geos.eye, geos.strip, geos.ibai, sign.geometry]) geo.dispose()
      sign.material.dispose()
      signTex.dispose()
    },
  }
}
