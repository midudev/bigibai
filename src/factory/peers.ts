import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  NearestFilter,
  Quaternion,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import { EMOTES, PEER_COLORS, type EmoteId, type RemotePeer } from './multiplayer'

interface SkinGeometries {
  head: BufferGeometry
  torso: BufferGeometry
  arm: BufferGeometry
  leg: BufferGeometry
}

interface PeerVisual {
  id: number
  labelSprite: Sprite
  labelTex: CanvasTexture | null
  labelMat: SpriteMaterial
  labelH: number
  emoteSprite: Sprite
  emoteTex: CanvasTexture | null
  emoteMat: SpriteMaterial
  name: string
  color: number
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  gait: number
  stride: number
  emote: EmoteId | null
  emoteTimer: number
}

const EMOTE_DURATION = 2.6
const MAX_PEERS = 32
const LABEL_DIST_SQ = 36 * 36
// Con la cámara dentro de otro jugador se ve el interior de su cabeza: mejor no pintarlo
const INSIDE_SQ = 0.6 * 0.6
// Press Start 2P a 24 px: cada píxel de la fuente mide 3 px de canvas, igual que PX
const PX = 3
const PLATE_FONT = '24px "Pixel", monospace'
const WORLD_PER_PX = 0.0055
const NAME_BOTTOM = 2.04
const EMOTE_GAP = 0.05

interface Plate {
  tex: CanvasTexture
  w: number
  h: number
}

function shortestAngle(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2)
  if (diff < 0) diff += Math.PI * 2
  return diff - Math.PI
}

// Rectángulo con las esquinas recortadas un bloque: el redondeo pixel-art
function pixelRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, clear = false) {
  const paint = clear ? ctx.clearRect.bind(ctx) : ctx.fillRect.bind(ctx)
  paint(x + PX, y, w - PX * 2, h)
  paint(x, y + PX, w, h - PX * 2)
}

function makePlate(opts: {
  text: string
  fill: string
  ink: string
  shadow: string | null
  highlight: string
  base: string
  chip?: string
  notch?: boolean
}): Plate {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = PLATE_FONT
  const ref = ctx.measureText('Hgy')
  const asc = Math.ceil(ref.actualBoundingBoxAscent || 21)
  const desc = Math.ceil(ref.actualBoundingBoxDescent || 3)
  const textW = Math.ceil(ctx.measureText(opts.text).width)
  const chipW = opts.chip ? PX * 6 : 0
  const snap = (n: number) => Math.ceil(n / PX) * PX

  const w = snap(PX * 4 + chipW + textW + PX * 4)
  const plateH = snap(PX + PX * 2 + asc + desc + PX * 2 + PX)
  const notchH = opts.notch ? PX * 2 : 0
  canvas.width = w
  canvas.height = plateH + notchH
  ctx.font = PLATE_FONT

  ctx.fillStyle = '#000000'
  pixelRect(ctx, 0, 0, w, plateH)
  pixelRect(ctx, PX, PX, w - PX * 2, plateH - PX * 2, true)
  ctx.fillStyle = opts.fill
  pixelRect(ctx, PX, PX, w - PX * 2, plateH - PX * 2)
  ctx.fillStyle = opts.highlight
  ctx.fillRect(PX * 2, PX, w - PX * 4, PX)
  ctx.fillStyle = opts.base
  ctx.fillRect(PX * 2, plateH - PX * 2, w - PX * 4, PX)

  if (opts.notch) {
    const c = Math.floor(w / PX / 2) * PX
    ctx.fillStyle = opts.base
    ctx.fillRect(c - PX, plateH - PX, PX * 3, PX)
    ctx.fillRect(c, plateH, PX, PX)
    ctx.fillStyle = '#000000'
    ctx.fillRect(c - PX, plateH, PX, PX)
    ctx.fillRect(c + PX, plateH, PX, PX)
    ctx.fillRect(c, plateH + PX, PX, PX)
  }

  const textX = PX * 4 + chipW
  const baseline = Math.round((plateH - (asc + desc)) / 2 / PX) * PX + asc
  if (opts.chip) {
    const top = Math.round((baseline - asc + (asc - PX * 4) / 2) / PX) * PX
    ctx.fillStyle = '#000000'
    ctx.fillRect(PX * 4, top, PX * 4, PX * 4)
    ctx.fillStyle = opts.chip
    ctx.fillRect(PX * 4, top, PX * 3, PX * 3)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fillRect(PX * 4, top, PX, PX)
  }
  ctx.textBaseline = 'alphabetic'
  if (opts.shadow) {
    ctx.fillStyle = opts.shadow
    ctx.fillText(opts.text, textX + PX, baseline + PX)
  }
  ctx.fillStyle = opts.ink
  ctx.fillText(opts.text, textX, baseline)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.magFilter = NearestFilter
  tex.minFilter = NearestFilter
  tex.generateMipmaps = false
  return { tex, w: canvas.width * WORLD_PER_PX, h: canvas.height * WORLD_PER_PX }
}

function makeLabelPlate(name: string, colorIndex: number): Plate {
  const palette = PEER_COLORS[colorIndex % PEER_COLORS.length]
  return makePlate({
    text: name.slice(0, 16),
    fill: 'rgba(8, 20, 54, 0.88)',
    ink: '#ffffff',
    shadow: '#000000',
    highlight: 'rgba(255, 255, 255, 0.14)',
    base: palette.hex,
    chip: palette.badge,
  })
}

function makeEmotePlate(emote: EmoteId): Plate {
  const meta = EMOTES.find((e) => e.id === emote)
  const gold = emote === 'gg'
  return makePlate({
    text: meta?.badge ?? '!',
    fill: gold ? '#f8b132' : '#fff7e6',
    ink: '#10204a',
    shadow: null,
    highlight: gold ? '#ffd77a' : '#ffffff',
    base: gold ? '#c9791a' : '#e3d3b4',
    notch: true,
  })
}

export function createPeersRenderer(opts: {
  skin: SkinGeometries
  matProp: Material
  castShadow: <T extends Object3D>(obj: T) => T
  reducedMotion: boolean
}) {
  const group = new Group()
  const visuals = new Map<number, PeerVisual>()
  let latestPeers = new Map<number, RemotePeer>()

  // Pequeña bufanda / insignia de color en el torso para distinguir rápido a cada jugador.
  // Todas las extremidades y bufandas se dibujan con InstancedMesh (5 draw calls totales en vez de 7 por jugador)
  const scarfGeo = new BoxGeometry(0.62, 0.14, 0.42)
  const scarfMat = new MeshBasicMaterial({ color: 0xffffff })
  const makeInst = (geo: BufferGeometry, mat: Material, cap: number) => {
    const mesh = opts.castShadow(new InstancedMesh(geo, mat, cap))
    mesh.frustumCulled = false
    mesh.count = 0
    group.add(mesh)
    return mesh
  }
  const torsoInst = makeInst(opts.skin.torso, opts.matProp, MAX_PEERS)
  const headInst = makeInst(opts.skin.head, opts.matProp, MAX_PEERS)
  const armInst = makeInst(opts.skin.arm, opts.matProp, MAX_PEERS * 2)
  const legInst = makeInst(opts.skin.leg, opts.matProp, MAX_PEERS * 2)
  const scarfInst = makeInst(scarfGeo, scarfMat, MAX_PEERS)

  const emoteCache = new Map<EmoteId, Plate>()
  const rootM = new Matrix4()
  const localM = new Matrix4()
  const outM = new Matrix4()
  const rootPos = new Vector3()
  const localPos = new Vector3()
  const one = new Vector3(1, 1, 1)
  const up = new Vector3(0, 1, 0)
  const rootQ = new Quaternion()
  const localQ = new Quaternion()
  const localEuler = new Euler()
  const tmpColor = new Color()
  const colorCache = PEER_COLORS.map((p) => new Color(p.hex))

  const getEmotePlate = (emote: EmoteId) => {
    let plate = emoteCache.get(emote)
    if (!plate) {
      plate = makeEmotePlate(emote)
      emoteCache.set(emote, plate)
    }
    return plate
  }

  const createVisual = (peer: RemotePeer): PeerVisual => {
    // La textura del nombre se crea bajo demanda la primera vez que el jugador está cerca (< 36 m)
    const labelMat = new SpriteMaterial({ transparent: true, depthTest: true, fog: false })
    const labelSprite = new Sprite(labelMat)
    labelSprite.center.set(0.5, 0)
    labelSprite.visible = false
    group.add(labelSprite)

    const emoteMat = new SpriteMaterial({ transparent: true, depthTest: true, fog: false })
    const emoteSprite = new Sprite(emoteMat)
    emoteSprite.center.set(0.5, 0)
    emoteSprite.visible = false
    group.add(emoteSprite)

    return {
      id: peer.id,
      labelSprite,
      labelTex: null,
      labelMat,
      labelH: 0,
      emoteSprite,
      emoteTex: null,
      emoteMat,
      name: peer.name,
      color: peer.color,
      x: peer.x,
      y: peer.y,
      z: peer.z,
      yaw: peer.yaw,
      pitch: peer.pitch,
      gait: 0,
      stride: Math.random() * 10,
      emote: null,
      emoteTimer: 0,
    }
  }

  const resetLabel = (visual: PeerVisual) => {
    if (!visual.labelTex) return
    visual.labelTex.dispose()
    visual.labelTex = null
    visual.labelMat.map = null
  }

  const destroyVisual = (visual: PeerVisual) => {
    group.remove(visual.labelSprite)
    group.remove(visual.emoteSprite)
    visual.labelTex?.dispose()
    visual.labelMat.dispose()
    visual.emoteMat.dispose()
  }

  const syncPeers = (peers: Map<number, RemotePeer>) => {
    latestPeers = peers
    for (const [id, visual] of visuals) {
      if (!peers.has(id)) {
        destroyVisual(visual)
        visuals.delete(id)
      }
    }
    for (const [id, peer] of peers) {
      const existing = visuals.get(id)
      if (!existing) {
        visuals.set(id, createVisual(peer))
        continue
      }
      if (existing.name !== peer.name || existing.color !== peer.color) {
        existing.name = peer.name
        existing.color = peer.color
        resetLabel(existing)
      }
    }
  }

  const occupied = (x: number, y: number, z: number, r: number) => {
    for (const peer of latestPeers.values()) {
      if (!peer.inStage && Math.abs(peer.y - y) < 2 && (peer.x - x) ** 2 + (peer.z - z) ** 2 < r * r) return true
    }
    return false
  }

  const applyEmote = (visual: PeerVisual, emote: EmoteId) => {
    const plate = getEmotePlate(emote)
    const hadMap = visual.emoteMat.map !== null
    visual.emoteTex = plate.tex
    visual.emoteMat.map = plate.tex
    visual.emoteSprite.scale.set(plate.w, plate.h, 1)
    if (!hadMap) visual.emoteMat.needsUpdate = true
  }

  // Si la fuente pixel llega después de pintar alguna etiqueta, se repintan con ella
  let disposed = false
  if (typeof document !== 'undefined' && document.fonts && !document.fonts.check(PLATE_FONT)) {
    document.fonts.load(PLATE_FONT).then(
      () => {
        if (disposed) return
        for (const plate of emoteCache.values()) plate.tex.dispose()
        emoteCache.clear()
        for (const visual of visuals.values()) {
          resetLabel(visual)
          if (visual.emote) applyEmote(visual, visual.emote)
        }
      },
      () => {}
    )
  }

  const triggerEmote = (id: number, emote: EmoteId) => {
    const visual = visuals.get(id)
    if (!visual) return
    visual.emote = emote
    visual.emoteTimer = EMOTE_DURATION
    applyEmote(visual, emote)
  }

  const writeLimb = (
    inst: InstancedMesh,
    index: number,
    lx: number,
    ly: number,
    rx: number,
    rz: number
  ) => {
    localPos.set(lx, ly, 0)
    localEuler.set(rx, 0, rz)
    localQ.setFromEuler(localEuler)
    localM.compose(localPos, localQ, one)
    outM.multiplyMatrices(rootM, localM)
    inst.setMatrixAt(index, outM)
  }

  const update = (
    dt: number,
    time: number,
    addBlob: (x: number, y: number, z: number, r: number) => void,
    camPos?: Vector3
  ) => {
    if (!group.visible) return
    const lerp = Math.min(1, dt * 7.5)
    const motion = opts.reducedMotion ? 0 : 1
    let count = 0

    for (const [id, visual] of visuals) {
      const target = latestPeers.get(id)
      if (!target || target.inStage || count >= MAX_PEERS) {
        visual.labelSprite.visible = false
        visual.emoteSprite.visible = false
        continue
      }

      // Si se teletransportó muy lejos (por ejemplo a una puerta), saltar directo sin arrastrarlo por el mapa
      const dx = target.x - visual.x
      const dy = target.y - visual.y
      const dz = target.z - visual.z
      const distSq = dx * dx + dy * dy + dz * dz
      if (distSq > 64) {
        visual.x = target.x
        visual.y = target.y
        visual.z = target.z
        visual.yaw = target.yaw
        visual.pitch = target.pitch
      } else {
        visual.x += dx * lerp
        visual.y += dy * lerp
        visual.z += dz * lerp
        visual.yaw += shortestAngle(visual.yaw, target.yaw) * lerp
        visual.pitch += (target.pitch - visual.pitch) * lerp
      }

      const horizMove = Math.hypot(dx, dz)
      const speed = Math.max(target.speed, horizMove * 4)
      const goalGait = target.onGround ? Math.min(1, speed / 4.8) : target.inLiquid ? 0.5 : 0.35
      visual.gait += (goalGait - visual.gait) * Math.min(1, dt * 10)
      if (target.onGround && speed > 0.15) visual.stride += Math.min(speed, 8) * dt * 1.6

      const cycle = target.onGround ? visual.stride * 0.95 : time * (target.inLiquid ? 5 : 0)
      const walk = (target.onGround || target.inLiquid ? Math.sin(cycle) : 1) * visual.gait * motion

      let extraY = Math.abs(Math.sin(cycle)) * visual.gait * 0.04
      let extraYaw = 0

      const headRx = -visual.pitch * 0.6
      const legLRx = walk * 0.75
      const legRRx = -walk * 0.75
      let armLRx = -walk * 0.75
      let armRRx = walk * 0.75
      let armLRz = -0.06
      let armRRz = 0.06
      let emoteBob = 0

      if (visual.emoteTimer > 0 && visual.emote) {
        visual.emoteTimer = Math.max(0, visual.emoteTimer - dt)
        const t = EMOTE_DURATION - visual.emoteTimer
        if (visual.emote === 'wave') {
          armRRx = -2.5
          armRRz = 0.35 + Math.sin(t * 14) * 0.45 * motion
        } else if (visual.emote === 'dance') {
          extraYaw = Math.sin(t * 7) * 0.55 * motion
          extraY += Math.abs(Math.sin(t * 10)) * 0.22 * motion
          armLRx = -1.6 + Math.sin(t * 10) * 0.7 * motion
          armRRx = -1.6 - Math.sin(t * 10) * 0.7 * motion
          armLRz = -0.45
          armRRz = 0.45
        } else if (visual.emote === 'celebrate') {
          extraY += Math.abs(Math.sin(t * 8)) * 0.45 * motion
          armLRx = -2.7
          armRRx = -2.7
          armLRz = -0.28
          armRRz = 0.28
        } else if (visual.emote === 'gg') {
          armRRx = -2.15
          armRRz = -0.15
        }
        emoteBob = Math.sin(t * 6) * 0.06 * motion
        if (visual.emoteTimer <= 0) visual.emote = null
      }

      if (
        camPos &&
        camPos.y > visual.y - 0.3 &&
        camPos.y < visual.y + 2.1 &&
        (visual.x - camPos.x) ** 2 + (visual.z - camPos.z) ** 2 < INSIDE_SQ
      ) {
        visual.labelSprite.visible = false
        visual.emoteSprite.visible = false
        continue
      }

      const wy = visual.y + extraY
      rootPos.set(visual.x, wy, visual.z)
      rootQ.setFromAxisAngle(up, visual.yaw + Math.PI + extraYaw)
      rootM.compose(rootPos, rootQ, one)

      torsoInst.setMatrixAt(count, rootM)
      writeLimb(headInst, count, 0, 1.3, headRx, 0)
      writeLimb(armInst, count * 2, -0.39, 1.24, armLRx, armLRz)
      writeLimb(armInst, count * 2 + 1, 0.39, 1.24, armRRx, armRRz)
      writeLimb(legInst, count * 2, -0.14, 0.6, legLRx, 0)
      writeLimb(legInst, count * 2 + 1, 0.14, 0.6, legRRx, 0)
      writeLimb(scarfInst, count, 0, 1.24, 0, 0)
      scarfInst.setColorAt(count, colorCache[visual.color % colorCache.length] ?? tmpColor.set(0xffffff))

      const near =
        !camPos ||
        (visual.x - camPos.x) * (visual.x - camPos.x) + (visual.z - camPos.z) * (visual.z - camPos.z) < LABEL_DIST_SQ
      if (near && !visual.labelTex) {
        const plate = makeLabelPlate(visual.name, visual.color)
        visual.labelTex = plate.tex
        visual.labelH = plate.h
        visual.labelSprite.scale.set(plate.w, plate.h, 1)
        visual.labelMat.map = plate.tex
        visual.labelMat.needsUpdate = true
      }
      visual.labelSprite.visible = near
      if (near) {
        visual.labelSprite.position.set(visual.x, wy + NAME_BOTTOM, visual.z)
        addBlob(visual.x, visual.y, visual.z, 0.42)
      }
      const showEmote = near && visual.emoteTimer > 0 && visual.emote !== null
      visual.emoteSprite.visible = showEmote
      if (showEmote)
        visual.emoteSprite.position.set(visual.x, wy + NAME_BOTTOM + visual.labelH + EMOTE_GAP + emoteBob, visual.z)
      count++
    }

    torsoInst.count = count
    headInst.count = count
    armInst.count = count * 2
    legInst.count = count * 2
    scarfInst.count = count
    if (count > 0) {
      torsoInst.instanceMatrix.needsUpdate = true
      headInst.instanceMatrix.needsUpdate = true
      armInst.instanceMatrix.needsUpdate = true
      legInst.instanceMatrix.needsUpdate = true
      scarfInst.instanceMatrix.needsUpdate = true
      if (scarfInst.instanceColor) scarfInst.instanceColor.needsUpdate = true
    }
  }

  const dispose = () => {
    disposed = true
    for (const visual of visuals.values()) destroyVisual(visual)
    visuals.clear()
    for (const plate of emoteCache.values()) plate.tex.dispose()
    emoteCache.clear()
    torsoInst.dispose()
    headInst.dispose()
    armInst.dispose()
    legInst.dispose()
    scarfInst.dispose()
    scarfGeo.dispose()
    scarfMat.dispose()
  }

  return {
    group,
    syncPeers,
    occupied,
    triggerEmote,
    update,
    dispose,
  }
}
