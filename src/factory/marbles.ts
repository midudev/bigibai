import { Color, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import type { Models, StageCtx } from './actors'
import { laneTop, type StageDef } from './stages'
import { Voxels } from './voxels'

const RADIUS = 0.8
const WARNING = 0.8
const MIN_DISTANCE = 24
const SPEED = 10
const INTERVAL = 1.4
const COLORS = [0xff478f, 0x22dbcb, 0xffb226]
const PURPLE = 0xac65ff

// Tres bocas de la máquina sobre la meta. El regalo queda visible por debajo.
export function buildMarbleGate() {
  const v = new Voxels(57)
  const glow = { glow: true }
  for (const x of [-5, 5]) {
    v.box(x - 0.45, 0, -1.5, 0.9, 6.4, 2, 0xb51b3a)
    for (const y of [1, 3.2, 5.8]) v.box(x - 0.5, y, -1.55, 1, 0.4, 2.1, 0xffcc53)
    v.box(x - 0.3, 6.4, -0.8, 0.6, 0.6, 0.6, 0xffe18a, glow)
  }
  v.box(-4.6, 3.2, -1.6, 9.2, 3, 1.1, 0xb51b3a)
  v.box(-4.6, 3.2, -0.5, 9.2, 0.4, 0.95, 0xffb226)
  for (const [i, hex] of COLORS.entries()) {
    const x = (i - 1) * 3
    v.box(x - 1.3, 3.6, -0.5, 2.6, 2.4, 0.6, 0xffcf62)
    v.box(x - 1.1, 3.6, 0.1, 2.2, 2.1, 0.04, 0x20172e)
    v.box(x - 0.9, 5.76, 0.1, 1.8, 0.2, 0.05, hex, glow)
  }
  return v.build()
}

export function createMarbles(ctx: StageCtx, lane: NonNullable<StageDef['lane']>, models: Models, add: <T extends Mesh>(mesh: T) => T) {
  const { pos } = ctx.player
  const center = (lane.x0 + lane.x1 + 1) / 2
  const start = lane.z1 - 2
  const floor = laneTop(lane, start) + 1
  const gate = add(new Mesh(models.marbleGate, ctx.mat))
  gate.position.set(center, floor, start - 1)

  // A la misma velocidad las tandas nunca se alcanzan, ni siquiera en la base.
  const lifetime = (lane.z0 + 1 - start) / SPEED
  const capacity = 2 * Math.ceil((WARNING + lifetime) / INTERVAL)
  const mesh = add(new InstancedMesh(models.marble, ctx.mat, capacity))
  mesh.count = 0
  const balls = Array.from({ length: capacity }, () => ({
    active: false, age: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, hex: 0,
  }))
  const matrix = new Matrix4()
  const rotation = new Quaternion()
  const axis = new Vector3(1, 0, 0)
  const point = new Vector3()
  const scale = new Vector3()
  const color = new Color()
  let next = 0
  let wave = 0
  let wait = 0

  function load(track: number, vx = 0) {
    const ball = balls[next]
    next = (next + 1) % capacity
    ball.active = true
    ball.age = -WARNING
    ball.x = center + (track - 1) * 3
    ball.y = floor + 3.6 + RADIUS
    ball.z = start
    ball.vx = vx
    ball.vy = 0
    ball.hex = vx ? PURPLE : COLORS[track]
  }

  function update(dt: number) {
    // Incluso esprintando se ven cargar desde lejos. Al coronar solo quedan las que ya bajaban.
    wait -= dt
    if (wait <= 0 && pos.z - start >= MIN_DISTANCE) {
      const track = Math.floor(Math.random() * 3)
      if (wave % 3 === 2) {
        // En parejas siempre queda un carril entero libre.
        load((track + 1) % 3)
        load((track + 2) % 3)
      } else if (wave % 3 === 1) {
        const left = Math.random() < 0.5
        load(left ? 0 : 2, left ? 3 : -3)
      } else load(track)
      wave++
      wait = INTERVAL
    }

    let n = 0
    for (const b of balls) {
      if (!b.active) continue
      b.age += dt
      if (b.age >= lifetime) {
        b.active = false
        continue
      }
      const travel = Math.max(0, b.age) * SPEED
      if (b.age >= 0) {
        b.z = start + travel
        const step = Math.min(dt, b.age)
        b.x += b.vx * step
        const wall = b.vx < 0 ? lane.x0 + RADIUS : lane.x1 + 1 - RADIUS
        if ((b.x - wall) * b.vx > 0) {
          b.x = 2 * wall - b.x
          b.vx *= -1
        }
        const ground = laneTop(lane, b.z) + 1
        b.vy -= 48 * step
        b.y += b.vy * step
        if (b.y <= ground + RADIUS) {
          b.y = ground + RADIUS
          b.vy = 0
        }
        ctx.blob(b.x, ground, b.z, RADIUS)
        if (Math.hypot(pos.x - b.x, pos.y + 0.9 - b.y, pos.z - b.z) < 1.35) ctx.hurt(pos.x - b.x, 1)
      }
      const size = Math.min(1, (WARNING + b.age) / 0.25)
      rotation.setFromAxisAngle(axis, travel / RADIUS)
      mesh.setColorAt(n, color.set(b.hex))
      mesh.setMatrixAt(n++, matrix.compose(point.set(b.x, b.y, b.z), rotation, scale.setScalar(size)))
    }
    mesh.count = n
    if (n) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  function smash() {
    let hit = false
    for (const b of balls) {
      if (!b.active || b.age < 0 || Math.hypot(pos.x - b.x, pos.y + 0.9 - b.y, pos.z - b.z) > 4.8) continue
      b.active = false
      ctx.burst(b.x - 0.5, b.y, b.z - 0.5, b.hex, 16)
      hit = true
    }
    if (hit) ctx.sound('clang')
  }

  return { update, smash }
}
