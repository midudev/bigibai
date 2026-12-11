import { Color, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three'
import type { Models, StageCtx } from './actors'
import type { BossKit, Target } from './bosses'
import { DAMAGE } from './stats'
import { Voxels } from './voxels'

// Máscara de oni con cuernos, colmillos y ojos encendidos. Mira hacia +Z.
export function buildOni() {
  const v = new Voxels(12)
  const glow = { glow: true }
  v.box(-0.88, -0.55, -0.55, 1.76, 1.28, 1.1, 0xc92244)
  v.box(-0.6, -0.82, -0.4, 1.2, 0.4, 0.94, 0x96183b)
  v.box(-0.54, -0.62, 0.54, 1.08, 0.32, 0.1, 0x261533)
  v.box(-0.18, -0.26, 0.54, 0.36, 0.34, 0.27, 0xff6135)
  for (const sign of [-1, 1]) {
    const x = sign * 0.49
    v.box(x - 0.16, 0.72, -0.12, 0.32, 0.38, 0.34, 0xffa524)
    v.box(x * 1.22 - 0.09, 1.09, -0.06, 0.18, 0.24, 0.22, 0xffe69b, glow)
    v.box(x - 0.32, 0.01, 0.55, 0.64, 0.36, 0.12, 0x261533)
    v.box(x - 0.21, 0.08, 0.68, 0.42, 0.18, 0.04, 0xffdf42, glow)
    v.box(x * 1.38 - 0.15, 0.35, 0.55, 0.3, 0.16, 0.14, 0x261533)
    v.box(x * 0.76 - 0.09, -0.65, 0.64, 0.18, 0.37, 0.14, 0xfff5dc)
    v.box(sign * 0.94 - 0.08, -0.35, -0.1, 0.16, 0.76, 0.2, 0xffb32a)
    v.box(sign * 0.94 - 0.09, -0.87, -0.1, 0.18, 0.46, 0.2, 0x28ffe6, glow)
  }
  return v.build()
}

interface TrailKit {
  ctx: StageCtx
  models: Models
  add: BossKit['add']
  fire: BossKit['fire']
  targets: Target[]
  switched: Set<number>
  pop: (x: number, y: number, z: number, amount: number, big: boolean) => void
}

export function createKoiTrail({ ctx, models, add, fire, targets, switched, pop }: TrailKit) {
  const { pos, vel } = ctx.player
  const aim = new Vector3()
  // El último sello enciende un remolino de brasas bajo el torii.
  const portal = add(new InstancedMesh(models.ember, ctx.mat, 64))
  const matrix = new Matrix4()
  const color = new Color()
  portal.visible = false
  for (let i = 0; i < portal.count; i++) portal.setColorAt(i, color.set(i % 3 ? 0x38ffdf : 0xffde68))
  let checkpoint = 0
  let wave = 0
  const guards = [
    { x: 47, y: 13.6, z: 111, seal: 1, delay: 4.8 },
    { x: 47, y: 12.6, z: 81, seal: 2, delay: 2 },
    { x: 53, y: 13.3, z: 81, seal: 2, delay: 3.6 },
  ].map((site) => {
    const mesh = add(new Mesh(models.oni, ctx.mat))
    const max = (site.seal === 1 ? 4 : 3) * DAMAGE
    const guard = { ...site, mesh, hp: max, max, flash: 0, cooldown: site.delay }
    const target: Target = {
      x: site.x, y: site.y, z: site.z, r: 1.1,
      hit(_, power = 1) {
        const amount = ctx.strike(power)
        guard.hp = Math.max(0, guard.hp - amount)
        guard.flash = 0.16
        pop(target.x, target.y + 1, target.z, amount, power > 1)
        ctx.burst(target.x - 0.5, target.y, target.z - 0.5, guard.hp ? 0xff9533 : 0x30ffe1, guard.hp ? 6 : 24)
        ctx.sound(guard.hp ? 'hit' : 'boom')
        if (!guard.hp) {
          mesh.visible = false
          targets.splice(targets.indexOf(target), 1)
        }
        if (showHealth() === 0) {
          switched.add(site.seal)
          ctx.sound('checkpoint')
          ctx.say('¡Sello roto! Salta al puente móvil')
          ctx.hud({ boss: null })
        }
      },
    }
    return { guard, target }
  })
  function showHealth() {
    let hp = 0, max = 0
    for (const { guard } of guards) if (guard.seal === wave) {
      hp += guard.hp
      max += guard.max
    }
    ctx.hud({ boss: { name: wave === 1 ? 'El centinela' : 'Los gemelos', hp, max } })
    return hp
  }

  return (dt: number, time: number) => {
    if (wave === 0 || (wave === 1 && pos.z < 96 && switched.has(1))) {
      wave++
      for (const { guard, target } of guards) if (guard.seal === wave) targets.push(target)
      showHealth()
    }
    for (const { guard: g, target } of guards) {
      if (!g.hp) continue
      target.x = g.x + Math.sin(time * 1.4 + g.x) * 1.2
      target.y = g.y + Math.sin(time * 2.4 + g.x) * 0.35
      g.mesh.position.set(target.x, target.y, target.z)
      g.mesh.rotation.y = Math.atan2(pos.x - target.x, pos.z - target.z)
      g.flash = Math.max(0, g.flash - dt)
      const active = wave === g.seal && pos.y >= 11 && (wave === 1 || pos.z < 87)
      if (active) g.cooldown -= dt
      const charging = active && g.cooldown < 0.75
      g.mesh.scale.setScalar(1 + g.flash + (charging ? 0.15 + Math.sin(time * 22) * 0.07 : 0))
      if (active && g.cooldown <= 0) {
        aim.copy(pos).sub(g.mesh.position)
        aim.y += 0.9
        aim.normalize().multiplyScalar(7)
        fire(target.x, target.y, target.z, aim.x, aim.y, aim.z, true, 0, 0xff5726, 1.65)
        ctx.sound('shoot')
        g.cooldown = ctx.mobile ? 4.6 : 3.6
      }
    }

    // Activa todo el ancho de cada isla, solo al aterrizar.
    if (checkpoint === 0 && pos.z >= 97 && pos.z < 103 && Math.abs(pos.y - 12) < 0.1 && !vel.y) {
      checkpoint++
      ctx.checkpoint(48, 12, 101)
      ctx.sound('checkpoint')
      ctx.say('Punto de control · ¡Las galletas se hunden!')
    }
    if (checkpoint < 2 && pos.z >= 80 && pos.z < 86 && Math.abs(pos.y - 11) < 0.1 && !vel.y) {
      checkpoint = 2
      ctx.checkpoint(50, 11, 85)
      ctx.sound('checkpoint')
      ctx.say('Punto de control · ¡Acaba con los gemelos!')
    }
    if (!switched.has(2)) return false
    portal.visible = true
    for (let i = 0; i < portal.count; i++) {
      const t = (time * 0.5 + i / portal.count) % 1
      const angle = i * 2.4 + time * 2.6
      const r = 2.1 * (1 - t * t)
      const size = 0.09 + 0.12 * (1 - t)
      matrix.makeScale(size, size, size).setPosition(48 + Math.cos(angle) * r, 13 + Math.sin(angle) * r, 69 + t)
      portal.setMatrixAt(i, matrix)
    }
    portal.instanceMatrix.needsUpdate = true
    if (pos.z > 70 || pos.y < 10.9) return false
    portal.visible = false
    return true
  }
}
