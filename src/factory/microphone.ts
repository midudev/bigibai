import { Color, InstancedMesh, Matrix4, Mesh, type BufferGeometry } from 'three'
import type { StageCtx } from './actors'
import { FIELD } from './stages'
import { DAMAGE } from './stats'
import { Voxels } from './voxels'

const glow = { glow: true }
const GOLD = 0xffac29
const MINT = 0x54ffd0
const PINK = 0xff4679
const INK = 0x180f30
const { x: X, y: Y, z: Z, hz: HZ } = FIELD

// Micro de sobremesa visto desde la cámara cenital. La boca se abre al gritar.
function buildMicrophone() {
  const v = new Voxels(14)
  const pair = (x: number, y: number, z: number, w: number, h: number, d: number, hex: number) => {
    v.box(x, y, z, w, h, d, hex, glow)
    v.box(-x - w, y, z, w, h, d, hex, glow)
  }

  // Peana, horquilla y cascos
  v.box(-0.38, 0, 1.8, 0.76, 0.5, 1.25, 0x9a6bff)
  v.box(-1.35, 0, 2.85, 2.7, 0.6, 0.48, INK, glow)
  v.box(-1.15, 0.6, 2.88, 2.3, 0.06, 0.18, MINT, glow)
  v.box(-2.15, 0, 1.95, 4.3, 0.5, 0.4, GOLD, glow)
  pair(1.95, 0, 0, 0.4, 0.5, 2.12, GOLD)
  pair(2.15, 0, -2.05, 0.42, 0.5, 1.6, 0x9156ff)
  pair(1.75, 0, -2.5, 0.62, 0.5, 0.5, 0xb47aff)
  v.box(-1.8, 0, -2.93, 3.6, 0.5, 0.46, 0xdcabff, glow)
  pair(1.85, 0.2, -1.26, 0.94, 0.8, 2.12, INK)
  pair(2.34, 1, -1.08, 0.65, 0.3, 1.76, 0x9445ff)
  pair(2.83, 1.3, -0.75, 0.3, 0.12, 1.1, MINT)
  pair(2.51, 1.3, -0.54, 0.14, 0.1, 0.68, 0xe9ceff)

  // Rejilla dorada, remaches y piloto de directo
  v.box(-1.74, 0.2, -1.75, 3.48, 0.7, 3.22, 0xf58624)
  v.box(-1.39, 0.2, -2.16, 2.78, 0.7, 3.99, GOLD, glow)
  v.box(-1.51, 0.9, -1.57, 3.02, 0.12, 2.86, INK, glow)
  for (let i = 0; i < 3; i++) {
    v.box(-1.24, 1.02, -1.98 + i * 0.24, 2.48, 0.08, 0.13, INK, glow)
    v.box(-1.25, 1.1, -1.84 + i * 0.24, 2.5, 0.06, 0.11, 0xffdf71, glow)
  }
  pair(1.6, 0.9, -0.56, 0.4, 0.16, 0.68, 0xffdf71)
  v.box(-0.49, 0.9, 1.32, 0.98, 0.1, 0.36, INK, glow)
  v.box(-0.32, 1, 1.38, 0.64, 0.08, 0.22, 0xff264e, glow)
  // Ojos y cejas fruncidas
  pair(0.31, 1.04, -0.74, 0.84, 0.14, 0.7, 0xfff9df)
  pair(0.41, 1.18, -0.59, 0.35, 0.1, 0.55, INK)
  pair(0.44, 1.28, -0.56, 0.13, 0.05, 0.16, 0xffffff)
  for (let i = 0; i < 3; i++) pair(0.2 + i * 0.34, 1.29, -0.7 - 0.15 * i, 0.36, 0.12, 0.24, GOLD)
  pair(1, 1.02, 0.1, 0.34, 0.1, 0.2, PINK)

  const mouth = new Voxels()
  mouth.box(-0.72, 1.05, -0.5, 1.44, 0.16, 1, 0x700d3d, glow)
  mouth.box(-0.55, 1.21, -0.5, 1.1, 0.07, 0.22, 0xfffeed, glow)
  mouth.box(-0.45, 1.21, 0.15, 0.9, 0.07, 0.35, PINK, glow)

  const mute = new Voxels()
  for (let i = -2; i <= 2; i++) {
    for (const sign of [-1, 1]) mute.box(i * 0.22 - 0.12, 1.08, sign * i * 0.17 + 0.51, 0.24, 0.18, 0.2, MINT, glow)
  }
  return { body: v.build(), mouth: mouth.build(), mute: mute.build() }
}

interface Effects {
  fan: (x: number, z: number, angle: number, count: number, gap: number, speed: number, color: number) => void
  beam: (x: number, z: number, width: number, live: boolean) => void
  boom: (x: number, z: number, size: number, color: number) => void
  clearBullets: () => void
  hitPlayer: () => void
  finish: () => void
}

export function createBroadcast(ctx: StageCtx, bit: BufferGeometry, fx: Effects) {
  const geo = buildMicrophone()
  const body = new Mesh(geo.body, ctx.matFoe)
  const mouth = new Mesh(geo.mouth, ctx.mat)
  const mute = new Mesh(geo.mute, ctx.mat)
  body.add(mouth, mute)
  body.visible = false
  mouth.position.z = 0.62
  // Hasta tres ondas de 43 piezas y dos medidores de 24 luces, en una sola llamada.
  const bars = new InstancedMesh(bit, ctx.mat, 3 * 43 + 2 * 24)
  bars.frustumCulled = false
  bars.count = 0
  ctx.scene.add(body, bars)
  const matrix = new Matrix4()
  const color = new Color()
  const bar = (x: number, z: number, width: number, length: number, hex: number) => {
    const i = bars.count++
    bars.setMatrixAt(i, matrix.makeScale(width * 2, 0.3, length * 2).setPosition(X + x, Y + 0.25, Z + z))
    bars.setColorAt(i, color.set(hex))
  }

  // Las pruebas de sonido y el jefe comparten el mismo hueco y la misma colisión.
  const waves: { gap: number; z: number; speed: number; passed: boolean }[] = []
  const wave = (gap: number, z = -HZ, speed = 8) => {
    waves.push({ gap, z, speed, passed: false })
    ctx.sound('thud')
  }
  const clearWaves = () => {
    waves.length = bars.count = 0
  }
  const updateWaves = (dt: number, px: number, pz: number) => {
    bars.count = 0
    const radius = ctx.mobile ? 2.65 : 2.3
    for (let i = waves.length - 1; i >= 0; i--) {
      const row = waves[i]
      row.z += dt * row.speed
      if (row.z > HZ + 1) {
        waves.splice(i, 1)
        continue
      }
      const { gap, z } = row
      if (!row.passed && Math.abs(pz - z) < 0.55) {
        row.passed = true
        if (Math.abs(px - gap) > radius) fx.hitPlayer()
        else {
          ctx.sound('coin')
          for (const side of [-1, 1]) ctx.burst(X + gap + side * radius - 0.5, Y, Z + z - 0.5, MINT, 4)
        }
      }
      for (let k = -18; k <= 18; k++) {
        const x = k / 2
        if (Math.abs(x - gap) < radius + 0.2) continue
        const height = 0.4 + Math.abs(Math.sin(k * 1.8 + z)) * 0.85
        bar(x, z, 0.38, height, height > 1 ? PINK : GOLD)
      }
      for (const side of [-1, 1]) {
        const edge = gap + side * radius
        bar(edge, z, 0.19, 1.4, MINT)
        for (const offset of [-0.62, 0.62]) bar(edge - side * 0.24, z + offset, 0.5, 0.16, MINT)
      }
    }
    // Vúmetros fuera de los límites jugables. Se saturan durante el grito.
    if (mic.active && !mic.muted) {
      const level = Math.floor(volume * 24)
      for (let k = 0; k < level; k++) {
        const hex = k < 14 ? 0x16bca9 : k < 20 ? GOLD : PINK
        for (const side of [-1, 1]) bar(side * 10.96, 7.5 - k * 0.66, 0.48, 0.45, hex)
      }
    }
    if (bars.count) {
      bars.instanceMatrix.needsUpdate = true
      bars.instanceColor!.needsUpdate = true
    }
  }

  const max = 420 * DAMAGE
  const mic = { x: 0, z: -HZ - 4, hp: max, active: false, muted: false, rage: false }
  let elapsed = 0
  let beat = -2
  let cycle = 0
  let flash = 0
  let dying = 0
  let volume = 0
  let shouting = false
  let caption = ''
  let lastHp = max
  const show = (name: string) => {
    caption = name
    lastHp = mic.hp
    ctx.hud({ boss: { name, hp: mic.hp, max } })
  }
  const start = () => {
    body.visible = true
    ctx.sound('lights')
    show('El micro de Ibai · «¿Se me oye?»')
  }
  const hit = (damage: number) => {
    if (!mic.active) return
    mic.hp = Math.max(0, mic.hp - damage * (mic.muted ? 2 : 1))
    flash = 0.09
    if (mic.hp > 0) return
    mic.active = false
    dying = 1.9
    clearWaves()
    fx.clearBullets()
    ctx.sound('bossdown')
    ctx.shake(0.45)
    show('«Chat, ¿llevo todo el directo muteado?»')
  }
  const bomb = (damage: number) => {
    clearWaves()
    if (shouting && mic.active) {
      shouting = false
      mic.muted = true
      ctx.sound('squeak')
      show('¡Le has cortado el micro! Daño doble')
    }
    hit(damage)
  }
  const updateMic = (dt: number, px: number, pz: number) => {
    elapsed += dt
    flash -= dt
    ctx.foeFlash.value = Math.max(0, flash) * 3
    if (dying > 0) {
      dying -= dt
      body.rotation.y += dt * 5
      body.scale.setScalar(Math.max(0, dying / 1.9))
      if (Math.floor(dying * 6) !== Math.floor((dying + dt) * 6)) {
        fx.boom(mic.x + Math.cos(dying * 13) * dying, mic.z + Math.sin(dying * 13) * dying, 2, GOLD)
      }
      if (dying <= 0) {
        body.visible = false
        fx.finish()
      }
      return
    }

    // El micro se desplaza entre frases. Antes del grito fija el tiro y deja tiempo para salir.
    const nextCycle = beat >= 10.8
    if (nextCycle) {
      cycle++
      beat -= 10.8
    }
    const prev = beat
    beat += dt
    const at = (t: number) => prev < t && beat >= t
    if (beat < 0) {
      mic.z = -6.5 - 12.5 * (beat / 2) ** 2
    } else {
      if (!mic.active || nextCycle) {
        mic.active = true
        mic.rage = mic.hp <= max / 2
        ctx.sound('bell')
        show(mic.rage ? '«¡LA VELADA A TODO VOLUMEN!»' : '«¡Un saludo al chat!»')
      }
      const { rage } = mic
      const side = cycle % 2 ? -1 : 1
      mic.z = -6.5 + Math.sin(elapsed * 2) * 0.35
      if (beat < 3.35) {
        const target = beat < 2.4 ? side * 4.8 * Math.sin(beat * 1.8) : Math.max(-6, Math.min(6, px))
        mic.x += (target - mic.x) * Math.min(1, dt * 3)
      }
      const { x, z } = mic
      if (Math.abs(px - x) < 2.25 && Math.abs(pz - z) < 2.25) fx.hitPlayer()
      if (at(0.15) || at(1.45)) {
        wave((beat < 1 ? side : -side) * 3, z + 2.6, rage ? 9 : 8)
        mouth.scale.z = 1.2
      }
      if (at(2.55)) {
        shouting = true
        show('¡Grito! Esquiva o usa una bomba')
        ctx.sound('fuse')
      }
      const fire = rage ? 4.1 : 4.4
      const width = rage ? 3.9 : 3.2
      if (shouting && beat < fire) {
        for (const offset of [-width / 2, 0, width / 2]) fx.beam(x + offset, z + 2.6, 0.14, false)
        mouth.scale.z = 0.35 + (beat - 2.55) * 0.5
      } else if (shouting && beat < fire + 0.85) {
        if (at(fire)) {
          ctx.sound('roar')
          ctx.shake(0.3)
          show('«¡¡¡BUENÍSIMAAAA!!!»')
        }
        fx.beam(x, z + 2.6, width, true)
        mouth.scale.z = 1.2
      } else if (shouting) {
        shouting = false
        mic.muted = true
        ctx.sound('squeak')
        show('¡Muteado! Daño doble')
      }
      if (at(7.5)) {
        mic.muted = false
        show('«¡Era el cable!»')
        ctx.sound('lights')
      }
      if (at(7.7) || at(8.65) || (rage && at(9.4))) {
        const angle = Math.atan2(px - x, pz - z - 2.5)
        fx.fan(x, z + 2.5, angle, rage ? 7 : 5, 0.23, rage ? 9 : 7.5, PINK)
        mouth.scale.z = 1.15
        ctx.sound('thud')
      }
    }
    const loudness = shouting ? Math.min(1, (beat - 2.5) * 0.7) : 0.25 + 0.1 * Math.sin(elapsed * 8)
    volume = Math.max(loudness, mouth.scale.z * 0.66)
    body.position.set(X + mic.x, Y, Z + mic.z)
    body.rotation.y = Math.sin(elapsed * 4) * (mic.muted ? 0.16 : 0.05)
    mouth.scale.z = Math.max(0.35, mouth.scale.z - dt * 1.7)
    mouth.visible = !mic.muted
    mute.visible = mic.muted
  }

  return {
    wave, clearWaves, start, hit, bomb, mic, waves,
    update(dt: number, px: number, pz: number) {
      if (body.visible) updateMic(dt, px, pz)
      if (lastHp !== mic.hp) show(caption)
      updateWaves(dt, px, pz)
    },
    dispose() {
      ctx.scene.remove(body, bars)
      bars.dispose()
      for (const part of Object.values(geo)) part.dispose()
    },
  }
}
