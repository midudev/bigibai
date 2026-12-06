import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three'
import type { StageCtx } from './actors'
import type { StageDef } from './stages'
import { DAMAGE } from './stats'
import { Voxels, mulberry32 } from './voxels'

export interface RingView {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  roll: number
  // Foco cenital del ring y luz del estadio, de 0 a 1
  sun: number
  sky: number
}

export interface Ring {
  view: RingView
  input: (side: number, forward: number, guard: boolean, pitch: number) => void
}

interface Kit {
  ctx: StageCtx
  def: StageDef
  pop: (x: number, y: number, z: number, amount: number, big: boolean) => void
  clear: () => void
  bell: () => void
  finish: () => void
  retry: boolean
}

type Kind = 'jab' | 'hook' | 'smash'
type Phase = 'wait' | 'dark' | 'spot' | 'banks' | 'intro' | 'fight' | 'end'
type FoeState = 'idle' | 'guard' | 'tell' | 'strike' | 'recover' | 'open' | 'down' | 'rise' | 'out'

const CX = 48
const CZ = 48
const FLOOR = 8
const GROUND = FLOOR - 1.25
const GAP = 2.7
const ME_Z = CZ + GAP / 2
const FOE_Z = CZ - GAP / 2
const EYE = 1.62
const NECK = FLOOR + 1.5
const TAU = Math.PI * 2
const RED = 0xc8323c
const BLUE = 0x2f6fe0
const GOLD = 0xf8b132
const SKIN = 0xe0a37c
const SKIN_REF = 0xc68a62
const WHITE = 0xf2f2f2
const INK = 0x1a1a2a
const NAME = 'El Guante · La Velada'
const flat = { jitter: 0 }
const glow = { jitter: 0, glow: true }

const TELL: Record<Kind, number> = { jab: 0.72, hook: 0.92, smash: 1.25 }
const STRIKE: Record<Kind, number> = { jab: 0.12, hook: 0.2, smash: 0.17 }
const OPEN: Record<Kind, number> = { jab: 1.5, hook: 1.7, smash: 2.3 }
// Probabilidad de directo y de gancho con cada nivel de rabia; el resto, golpe de la Velada
const MIX = [[0.6, 0.3], [0.48, 0.34], [0.4, 0.35]]
const DODGE = 0.55
const SHIRTS = [0xc8323c, 0xf8b132, 0xf2f2f2, 0x1d1d24, 0x2f6fe0, 0x21c7b0, 0xe0489a, 0x8a55e0, 0x3a7d44, 0xff8a2a]
const HAIR = [0x2a1d14, 0x3b2a1e, 0x14110f, 0xd9b26a, 0x6b4a2e, 0xe0a37c]
const LED = [0xff3b4a, 0xf8b132, 0x21c7b0, 0xffffff, 0x8a55e0]
const BEAMS = [0xff3b4a, 0x3fa9f5, 0xf8b132, 0xff6ad5, 0x21c7b0, 0xffffff]
const SPARKS = [0xff3b4a, 0xf8b132, 0x6fe8ff, 0xff6ad5, 0xffffff, 0x9be04a]

// Estadio sin luz propia: el color de cada cara ya lleva su sombreado y la luz llega por uniforms
class Shell {
  private pos: number[] = []
  private col: number[] = []
  private info: number[] = []
  private idx: number[] = []
  private c = new Color()
  private n = new Vector3()
  private e1 = new Vector3()
  private e2 = new Vector3()

  quad(p: number[], fx: number, fy: number, fz: number, hex: number, shade: number, seed = 0, lamp = 0, bank = 0) {
    this.e1.set(p[3] - p[0], p[4] - p[1], p[5] - p[2])
    this.e2.set(p[6] - p[0], p[7] - p[1], p[8] - p[2])
    this.n.crossVectors(this.e1, this.e2)
    const flip = this.n.x * fx + this.n.y * fy + this.n.z * fz < 0
    const base = this.pos.length / 3
    this.c.set(hex)
    const k = lamp ? 1 : shade
    for (let i = 0; i < 4; i++) {
      const j = flip ? 3 - i : i
      this.pos.push(p[j * 3], p[j * 3 + 1], p[j * 3 + 2])
      this.col.push(this.c.r * k, this.c.g * k, this.c.b * k)
      this.info.push(seed, lamp, bank)
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  // Apoyada en y y girada para que su frente mire en la dirección a; sin cara de abajo
  box(cx: number, y: number, cz: number, w: number, h: number, d: number, a: number, hex: number, top = hex, seed = 0, lamp = 0, bank = 0) {
    const fx = Math.sin(a)
    const fz = Math.cos(a)
    const hw = w / 2
    const hd = d / 2
    const P = (sx: number, sy: number, sz: number) => [cx + fz * sx * hw + fx * sz * hd, y + sy * h, cz - fx * sx * hw + fz * sz * hd]
    const face = (q0: number[], q1: number[], q2: number[], q3: number[], nx: number, ny: number, nz: number, color: number, shade: number) =>
      this.quad([...q0, ...q1, ...q2, ...q3], nx, ny, nz, color, shade, seed, lamp, bank)
    face(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), fx, 0, fz, hex, 0.82)
    face(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), 0, 1, 0, top, 1)
    face(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), fz, 0, -fx, hex, 0.64)
    face(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), -fz, 0, fx, hex, 0.64)
    face(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), -fx, 0, -fz, hex, 0.5)
  }

  build() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    geo.setAttribute('aColor', new BufferAttribute(new Float32Array(this.col), 3))
    geo.setAttribute('aInfo', new BufferAttribute(new Float32Array(this.info), 3))
    const count = this.pos.length / 3
    geo.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1))
    geo.computeBoundingSphere()
    return geo
  }
}

const shellMaterial = () =>
  new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: 0 }, uHype: { value: 0 }, uBanks: { value: -1 } }]),
    vertexShader: `
      attribute vec3 aColor;
      attribute vec3 aInfo;
      uniform float uTime;
      uniform float uLight;
      uniform float uHype;
      uniform float uBanks;
      varying vec3 vColor;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        if (aInfo.x > 0.0) {
          float j = max(0.0, sin(uTime * (7.0 + aInfo.x * 5.0) + aInfo.x * 60.0));
          p.y += j * j * uHype * 0.42;
        }
        vColor = aInfo.y > 0.5 ? aColor * (aInfo.z <= uBanks ? 1.7 : 0.025) : aColor * uLight;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 vColor;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(vColor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
  })

function buildStadium(sparse: boolean, phones: number[]) {
  const rand = mulberry32(4242)
  const s = new Shell()
  const A = 34
  const B = 44
  const N = 72
  const at = (th: number, d: number): [number, number] => [CX + (A + d) * Math.cos(th), CZ + (B + d) * Math.sin(th)]
  const band = (t0: number, t1: number, d0: number, d1: number, y: number, hex: number, shade = 1, lamp = 0, bank = 0, down = false) => {
    const [ax, az] = at(t0, d0)
    const [bx, bz] = at(t1, d0)
    const [cx, cz] = at(t1, d1)
    const [dx, dz] = at(t0, d1)
    s.quad([ax, y, az, bx, y, bz, cx, y, cz, dx, y, dz], 0, down ? -1 : 1, 0, hex, shade, 0, lamp, bank)
  }
  const wall = (t0: number, t1: number, d: number, y0: number, y1: number, hex: number, shade = 0.8, lamp = 0, bank = 0) => {
    const [ax, az] = at(t0, d)
    const [bx, bz] = at(t1, d)
    s.quad([ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az], CX - (ax + bx) / 2, 0, CZ - (az + bz) / 2, hex, shade, 0, lamp, bank)
  }
  const spacing = sparse ? 2 : 1.3
  const phoneRate = sparse ? 0.12 : 0.09
  const person = (x: number, y: number, z: number, h: number, head: boolean) => {
    const a = Math.atan2(CX - x, CZ - z)
    const seed = 0.05 + rand() * 0.95
    const hair = HAIR[Math.floor(rand() * HAIR.length)]
    const shirt = SHIRTS[Math.floor(rand() * SHIRTS.length)]
    s.box(x, y, z, 0.52, h, 0.4, a, shirt, head ? shirt : hair, seed)
    if (head) s.box(x, y + h, z, 0.3, 0.3, 0.3, a, SKIN, hair, seed)
    if (rand() < phoneRate) phones.push(x, y + h + (head ? 0.5 : 0.25), z)
  }
  const row = (t0: number, t1: number, d: number, y: number) => {
    const [ax, az] = at(t0, d)
    const [bx, bz] = at(t1, d)
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / spacing))
    for (let i = 0; i < n; i++) {
      if (rand() > 0.88) continue
      const [x, z] = at(t0 + ((i + 0.3 + rand() * 0.4) / n) * (t1 - t0), d + (rand() - 0.5) * 0.3)
      person(x, y, z, 0.9, false)
    }
  }

  // Césped a franjas y pista de atletismo
  for (let i = -9; i < 9; i++) {
    const z0 = CZ + i * 6
    s.quad([CX - 46, GROUND, z0, CX + 46, GROUND, z0, CX + 46, GROUND, z0 + 6, CX - 46, GROUND, z0 + 6], 0, 1, 0, i % 2 ? 0x2f7a3a : 0x276a32, 1)
  }

  const LOW = 8
  const HIGH = 10
  const base = GROUND + 1.2
  const lastLow = base + (LOW - 1) * 1.15
  const palco = lastLow + 1.15
  const upper = palco + 3.2
  const lowEnd = LOW * 1.8
  const upStart = lowEnd + 2
  const top = upper + (HIGH - 1) * 1.6
  const back = upStart + HIGH * 1.9
  const roofY = GROUND + 37
  for (let k = 0; k < N; k++) {
    const t0 = (k / N) * TAU
    const t1 = ((k + 1) / N) * TAU
    const tm = (t0 + t1) / 2
    band(t0, t1, -9, 0, GROUND + 0.02, 0x9c3f2c)
    for (const d of [-6, -3]) band(t0, t1, d - 0.06, d + 0.06, GROUND + 0.03, 0xd9d9d9)
    // Valla de anuncios LED
    wall(t0, t1, 0, GROUND, base, 0x10121c)
    wall(t0, t1, -0.02, GROUND + 0.3, base - 0.15, LED[Math.floor(k / 3) % LED.length], 1, 1, 1)
    for (let j = 0; j < LOW; j++) {
      const y = base + j * 1.15
      if (j) wall(t0, t1, j * 1.8, y - 1.15, y, 0x2d3142)
      band(t0, t1, j * 1.8, (j + 1) * 1.8, y, 0x454b5e)
      row(t0, t1, j * 1.8 + 1.05, y)
    }
    // Palcos con cristalera
    wall(t0, t1, lowEnd, lastLow, palco, 0x2d3142)
    band(t0, t1, lowEnd, upStart, palco, 0x3a3f52)
    wall(t0, t1, upStart, palco, upper, 0x252836)
    wall(t0, t1, upStart - 0.02, palco + 0.8, palco + 2.4, 0xffd9a0, 1, 1, 2)
    for (let j = 0; j < HIGH; j++) {
      const y = upper + j * 1.6
      const d = upStart + j * 1.9
      if (j) wall(t0, t1, d, y - 1.6, y, 0x2d3142)
      band(t0, t1, d, d + 1.9, y, 0x454b5e)
      row(t0, t1, d + 1.1, y)
    }
    wall(t0, t1, back, top, top + 4, 0x23262f)
    band(t0, t1, back, back + 1, top + 4, 0x2d3142)
    // Cubierta de las tribunas largas, con focos en el borde
    if (Math.abs(Math.cos(tm)) > 0.62) {
      band(t0, t1, 6, back + 1, roofY, 0x9aa1b3)
      band(t0, t1, 6, back + 1, roofY - 0.6, 0x3a3f52, 0.7, 0, 0, true)
      wall(t0, t1, 6, roofY - 0.6, roofY, 0x6b7184)
      const [x, z] = at(tm, 7)
      s.box(x, roofY - 1.5, z, 2.4, 0.8, 0.5, Math.atan2(CX - x, CZ - z), 0xfff6e0, 0xfff6e0, 0, 1, 3)
      if (k % 6 === 0) {
        const [px, pz] = at(tm, back + 0.5)
        s.box(px, top + 4, pz, 0.8, roofY - top - 4.5, 0.8, 0, 0x6b7184)
      }
    }
  }

  // Torres de focos en los fondos
  for (const th of [Math.PI / 2 - 0.5, Math.PI / 2 + 0.5, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5]) {
    const [x, z] = at(th, back + 3)
    const a = Math.atan2(CX - x, CZ - z)
    s.box(x, GROUND, z, 1, 46, 1, a, 0x4a5063)
    s.box(x, GROUND + 45, z, 7, 4.6, 0.6, a, 0x23262f)
    const fx = Math.sin(a)
    const fz = Math.cos(a)
    for (let i = -2; i <= 2; i++) {
      for (let j = 0; j < 3; j++) {
        s.box(x + fz * i * 1.3 + fx * 0.4, GROUND + 45.5 + j * 1.3, z - fx * i * 1.3 + fz * 0.4, 1, 0.9, 0.2, a, 0xfff6e0, 0xfff6e0, 0, 1, 3)
      }
    }
  }

  for (const side of [-1, 1]) for (const ox of [-9, 9]) s.box(CX + ox, top + 4, CZ + side * 79, 0.8, 5, 0.8, 0, 0x4a5063)

  // Público en el césped, de cara al ring, con un pasillo de entrada iluminado
  const step = sparse ? 1.7 : 1.2
  for (let gz = -24; gz <= 24; gz += 1.5) {
    if (Math.round(gz / 1.5) % 7 === 0) continue
    for (let gx = -20; gx <= 20; gx += step) {
      if (Math.abs(gx) < 7.4 && Math.abs(gz) < 7.4) continue
      if (gx > 0 && Math.abs(gz) < 1.8) continue
      if (rand() > 0.86) continue
      person(CX + gx + (rand() - 0.5) * 0.3, GROUND, CZ + gz, 0.72, true)
    }
  }
  for (const side of [-1, 1]) {
    const z0 = CZ + side * 1.55
    s.quad([CX + 4.3, GROUND + 0.04, z0 - 0.07, CX + 33, GROUND + 0.04, z0 - 0.07, CX + 33, GROUND + 0.04, z0 + 0.07, CX + 4.3, GROUND + 0.04, z0 + 0.07], 0, 1, 0, 0xf8b132, 1, 0, 1, 2)
  }
  return s.build()
}

function boxerBody() {
  const v = new Voxels(91)
  for (const x of [-0.36, 0.06]) {
    v.box(x, 0, -0.17, 0.3, 0.2, 0.38, WHITE)
    v.box(x, 0.2, -0.15, 0.3, 0.06, 0.34, RED, flat)
    v.box(x + 0.03, 0.26, -0.12, 0.24, 0.44, 0.24, SKIN)
  }
  v.box(-0.44, 0.66, -0.23, 0.88, 0.4, 0.46, 0x1b1b2a)
  v.box(-0.46, 0.98, -0.24, 0.92, 0.1, 0.48, GOLD, flat)
  for (const x of [-0.47, 0.41]) v.box(x, 0.68, -0.1, 0.06, 0.3, 0.2, WHITE, flat)
  v.box(-0.46, 1.08, -0.21, 0.92, 0.56, 0.42, SKIN)
  for (const x of [-0.31, 0.03]) v.box(x, 1.36, 0.21, 0.28, 0.2, 0.02, 0xcf8f6a, flat)
  for (const x of [-0.18, 0.02]) for (const y of [1.12, 1.22]) v.box(x, y, 0.21, 0.16, 0.07, 0.02, 0xcf8f6a, flat)
  for (const x of [-0.66, 0.46]) v.box(x, 1.36, -0.18, 0.2, 0.28, 0.36, SKIN)
  v.box(-0.14, 1.64, -0.12, 0.28, 0.08, 0.24, SKIN)
  v.box(-0.31, 1.7, -0.28, 0.62, 0.56, 0.56, SKIN)
  // Casco
  v.box(-0.34, 2.14, -0.31, 0.68, 0.2, 0.62, RED)
  v.box(-0.34, 2.02, 0.25, 0.68, 0.12, 0.08, RED)
  for (const x of [-0.36, 0.29]) v.box(x, 1.74, -0.24, 0.07, 0.44, 0.46, RED)
  v.box(-0.34, 1.7, -0.33, 0.68, 0.46, 0.06, RED)
  for (const x of [-0.22, 0.06]) v.box(x, 1.86, 0.28, 0.16, 0.09, 0.02, WHITE, flat)
  for (const x of [-0.14, 0.06]) v.box(x, 1.86, 0.29, 0.07, 0.09, 0.02, INK, flat)
  for (const [x, y] of [[-0.24, 1.98], [-0.15, 1.96], [0.07, 1.96], [0.14, 1.98]]) v.box(x, y, 0.29, 0.1, 0.04, 0.02, 0x3a2418, flat)
  v.box(-0.05, 1.78, 0.28, 0.1, 0.1, 0.06, 0xd08f68)
  v.box(-0.13, 1.72, 0.28, 0.26, 0.05, 0.02, 0x3fa9f5, flat)
  return v.build()
}

function gloveModel(hex: number, seed: number) {
  const v = new Voxels(seed)
  v.box(-0.2, -0.2, -0.2, 0.4, 0.4, 0.44, hex)
  v.box(-0.2, 0.06, 0.24, 0.4, 0.05, 0.01, 0xffffff, flat)
  v.box(0.19, -0.14, -0.06, 0.1, 0.2, 0.22, hex)
  v.box(-0.17, -0.17, -0.4, 0.34, 0.34, 0.2, WHITE)
  v.box(-0.11, -0.11, -0.62, 0.22, 0.22, 0.22, SKIN)
  return v.build()
}

function ringModel() {
  const v = new Voxels(95)
  v.box(CX - 4.1, GROUND, CZ - 4.1, 8.2, FLOOR - 0.12 - GROUND, 8.2, 0x141833, flat)
  v.box(CX - 4.13, FLOOR - 0.62, CZ - 4.13, 8.26, 0.14, 8.26, GOLD, flat)
  v.box(CX - 4, FLOOR - 0.12, CZ - 4, 8, 0.12, 8, 0xe8ecf2, flat)
  v.box(CX - 1.7, FLOOR - 0.11, CZ - 1.7, 3.4, 0.12, 3.4, RED, flat)
  v.box(CX - 1.2, FLOOR - 0.1, CZ - 1.2, 2.4, 0.115, 2.4, GOLD, flat)
  v.box(CX - 0.9, FLOOR - 0.095, CZ - 0.9, 1.8, 0.11, 1.8, RED, flat)
  const corners: [number, number, number][] = [[-1, -1, RED], [1, 1, BLUE], [-1, 1, WHITE], [1, -1, WHITE]]
  for (const [sx, sz, hex] of corners) {
    v.box(CX + sx * 3.78 - 0.14, FLOOR, CZ + sz * 3.78 - 0.14, 0.28, 1.6, 0.28, 0x9aa3b5)
    for (const h of [0.5, 0.9, 1.3]) v.box(CX + sx * 3.78 - 0.2, FLOOR + h - 0.14, CZ + sz * 3.78 - 0.2, 0.4, 0.28, 0.4, hex)
  }
  for (const [h, hex] of [[0.5, BLUE], [0.9, WHITE], [1.3, RED]]) {
    for (const s of [-1, 1]) {
      v.box(CX - 3.78, FLOOR + h - 0.04, CZ + s * 3.78 - 0.04, 7.56, 0.08, 0.08, hex)
      v.box(CX + s * 3.78 - 0.04, FLOOR + h - 0.04, CZ - 3.78, 0.08, 0.08, 7.56, hex)
    }
  }
  for (let i = 0; i < 3; i++) v.box(CX + 4.1 + i * 0.45, GROUND, CZ + 2.2, 0.45, (FLOOR - GROUND) * (1 - i / 3), 1.2, 0x2a2f45)
  return v.build()
}

function trussModel() {
  const v = new Voxels(96)
  const y = FLOOR + 7.8
  for (const s of [-1, 1]) {
    v.box(CX - 5.2, y, CZ + s * 5 - 0.2, 10.4, 0.4, 0.4, 0x30343f)
    v.box(CX + s * 5 - 0.2, y, CZ - 5.2, 0.4, 0.4, 10.4, 0x30343f)
    v.box(CX + s * 5 - 0.1, y + 0.4, CZ - 0.1, 0.2, 12, 0.2, 0x30343f)
  }
  for (let i = -2; i <= 2; i++) {
    for (const s of [-1, 1]) {
      v.box(CX + i * 2 - 0.25, y - 0.35, CZ + s * 5 - 0.25, 0.5, 0.35, 0.5, 0xfff3d6, glow)
      v.box(CX + s * 5 - 0.25, y - 0.35, CZ + i * 2 - 0.25, 0.5, 0.35, 0.5, 0xfff3d6, glow)
    }
  }
  return v.build()
}

function refereeBody() {
  const v = new Voxels(97)
  for (const x of [-0.26, 0.04]) {
    v.box(x, 0, -0.14, 0.22, 0.12, 0.3, 0x111111)
    v.box(x, 0.12, -0.12, 0.22, 0.74, 0.24, 0x1d1d24)
  }
  v.box(-0.3, 0.86, -0.16, 0.6, 0.62, 0.32, WHITE)
  v.box(-0.1, 1.38, 0.16, 0.2, 0.07, 0.03, 0x111111, flat)
  v.box(-0.42, 0.96, -0.08, 0.12, 0.5, 0.16, WHITE)
  v.box(-0.42, 0.84, -0.06, 0.12, 0.12, 0.12, SKIN_REF)
  v.box(-0.08, 1.48, -0.08, 0.16, 0.06, 0.16, SKIN_REF)
  v.box(-0.21, 1.52, -0.2, 0.42, 0.4, 0.4, SKIN_REF)
  v.box(-0.22, 1.86, -0.21, 0.44, 0.1, 0.42, 0x2a2a2a)
  v.box(-0.22, 1.6, -0.22, 0.44, 0.26, 0.06, 0x2a2a2a)
  for (const x of [-0.12, 0.05]) v.box(x, 1.7, 0.2, 0.07, 0.07, 0.02, INK, flat)
  return v.build()
}

function refereeArm() {
  const v = new Voxels(98)
  v.box(-0.06, -0.5, -0.08, 0.12, 0.5, 0.16, WHITE)
  v.box(-0.06, -0.62, -0.06, 0.12, 0.12, 0.12, SKIN_REF)
  return v.build()
}

function dotTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const g = canvas.getContext('2d')!
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.3, 'rgba(255,255,255,0.65)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 32, 32)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function fit(g: CanvasRenderingContext2D, text: string, size: number) {
  g.font = `${size}px "Pixel", monospace`
  const w = g.measureText(text).width
  if (w > 340) g.font = `${Math.floor((size * 340) / w)}px "Pixel", monospace`
}

function screenTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 144
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  const paint = (big: string, small: string, hex: string) => {
    const g = canvas.getContext('2d')!
    g.fillStyle = '#05060d'
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.strokeStyle = '#f8b132'
    g.lineWidth = 6
    g.strokeRect(5, 5, canvas.width - 10, canvas.height - 10)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = hex
    fit(g, big, 44)
    g.fillText(big, canvas.width / 2, 62)
    g.fillStyle = '#ffffff'
    fit(g, small, 20)
    g.fillText(small, canvas.width / 2, 112)
    g.fillStyle = 'rgba(0,0,0,0.35)'
    for (let x = 0; x < canvas.width; x += 4) g.fillRect(x, 0, 1, canvas.height)
    for (let y = 0; y < canvas.height; y += 4) g.fillRect(0, y, canvas.width, 1)
    tex.needsUpdate = true
  }
  return { tex, paint }
}

export function createBoxing(kit: Kit) {
  const { ctx, def, pop } = kit
  const { pos, vel } = ctx.player
  const sparse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const pace = 1 + def.level * 0.25
  const owned: Object3D[] = []
  const geos: BufferGeometry[] = []
  const mats: { dispose: () => void }[] = []
  const own = <T extends Object3D>(obj: T, shadow = false) => {
    obj.frustumCulled = false
    if (shadow) obj.traverse((o) => o.layers.enable(1))
    ctx.scene.add(obj)
    owned.push(obj)
    return obj
  }
  const geo = <T extends BufferGeometry>(g: T) => (geos.push(g), g)
  const mat = <T extends { dispose: () => void }>(m: T) => (mats.push(m), m)

  const view: RingView = { x: CX, y: FLOOR + EYE, z: ME_Z, yaw: 0, pitch: 0.1, roll: 0, sun: 0, sky: 0 }
  let staged = false
  let phase: Phase = 'wait'
  let pt = kit.retry ? 0.3 : 1.4
  let time = 0
  let banks = -1
  let light = 0
  let hype = 0
  let hints = 0

  const me = {
    lean: 0, dodge: 0, side: 0, dodgeCd: 0, sideWas: 0, held: 0,
    guard: 0, guardHeld: false, guardTime: 0,
    cd: 0, hookCd: 0, hand: 1, punch: [1, 1], hook: 1, hookHand: 1, kick: 0, pitch: 0.1,
    pending: null as null | { t: number; hook: boolean; zone: 'head' | 'body'; hand: number },
  }
  const foe = {
    state: 'idle' as FoeState, t: 0, high: true, switchT: 2, attackT: 2, kind: 'jab' as Kind, side: 1,
    hp: 1, max: 1, rage: 0, downs: 0, flinch: 0, flash: 0, streak: 0, x: 0, count: 0, fall: 0, combo: 0,
  }
  foe.hp = foe.max = Math.round(17 * (1 + (def.day - 1) * 0.04)) * DAMAGE

  // Todo se construye a oscuras, al irse la luz
  let shell: ShaderMaterial | null = null
  let foeGroup: Group | null = null
  const gloves: Mesh[] = []
  const mine: Mesh[] = []
  let rig: Group | null = null
  let aura: Mesh | null = null
  const stars: Mesh[] = []
  let ref: Group | null = null
  let refArm: Mesh | null = null
  const beams: Mesh[] = []
  const screens: { paint: (big: string, small: string, hex: string) => void; mat: MeshBasicMaterial }[] = []
  let phonePoints: Points | null = null
  let phoneSeed: Float32Array | null = null
  let sparks: Points | null = null
  const SPARK_MAX = 360
  const spark = {
    pos: new Float32Array(SPARK_MAX * 3), vel: new Float32Array(SPARK_MAX * 3), col: new Float32Array(SPARK_MAX * 3),
    hex: new Float32Array(SPARK_MAX * 3), life: new Float32Array(SPARK_MAX), max: new Float32Array(SPARK_MAX), next: 0,
  }

  const build = () => {
    const phones: number[] = []
    shell = mat(shellMaterial())
    own(new Mesh(geo(buildStadium(sparse, phones)), shell))
    own(new Mesh(geo(ringModel()), ctx.mat), true)
    own(new Mesh(geo(trussModel()), ctx.mat))

    foeGroup = own(new Group())
    foeGroup.add(new Mesh(geo(boxerBody()), ctx.matFoe))
    const red = geo(gloveModel(RED, 92))
    for (let i = 0; i < 2; i++) {
      const g = new Mesh(red, ctx.matFoe)
      if (i === 0) g.scale.x = -1
      gloves.push(g)
      foeGroup.add(g)
    }
    aura = new Mesh(geo(new BoxGeometry(0.7, 0.7, 0.8)), mat(new MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false })))
    aura.visible = false
    const starVox = new Voxels(99)
    starVox.box(-0.07, -0.07, -0.07, 0.14, 0.14, 0.14, 0xffe14a, glow)
    const starGeo = geo(starVox.build())
    for (let i = 0; i < 3; i++) {
      const star = new Mesh(starGeo, ctx.mat)
      star.visible = false
      stars.push(star)
      foeGroup.add(star)
    }
    foeGroup.traverse((o) => o.layers.enable(1))
    for (const g of gloves) g.layers.disable(1)
    foeGroup.add(aura)

    rig = own(new Group())
    rig.rotation.order = 'YXZ'
    const blue = geo(gloveModel(BLUE, 93))
    for (let i = 0; i < 2; i++) {
      const g = new Mesh(blue, ctx.mat)
      g.scale.set(i === 0 ? -0.42 : 0.42, 0.42, 0.42)
      mine.push(g)
      rig.add(g)
    }

    ref = own(new Group(), true)
    ref.add(new Mesh(geo(refereeBody()), ctx.mat))
    refArm = new Mesh(geo(refereeArm()), ctx.mat)
    refArm.position.set(0.36, 1.44, 0)
    ref.add(refArm)
    ref.traverse((o) => o.layers.enable(1))
    ref.position.set(CX + 3.05, FLOOR, CZ - 0.9)
    ref.rotation.y = -Math.PI / 2

    const beamGeo = geo(new CylinderGeometry(3.6, 0.3, 80, 14, 1, true).translate(0, 40, 0))
    for (let i = 0; i < BEAMS.length; i++) {
      const beam = own(new Mesh(beamGeo, mat(new MeshBasicMaterial({ color: BEAMS[i], transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }))))
      const th = (i / BEAMS.length) * TAU + 0.3
      beam.position.set(CX + 62 * Math.cos(th), GROUND + 34, CZ + 76 * Math.sin(th))
      beam.visible = false
      beams.push(beam)
    }

    const plane = geo(new PlaneGeometry(26, 9.75))
    for (const side of [-1, 1]) {
      const { tex, paint } = screenTexture()
      mats.push(tex)
      const m = mat(new MeshBasicMaterial({ map: tex, color: 0x000000, toneMapped: false }))
      const screen = own(new Mesh(plane, m))
      screen.position.set(CX, GROUND + 41, CZ + side * 79)
      if (side > 0) screen.rotation.y = Math.PI
      paint('LA VELADA', 'ESTADIO DE LA CARTUJA', '#f8b132')
      screens.push({ paint, mat: m })
    }

    const dot = dotTexture()
    mats.push(dot)
    const phoneGeo = geo(new BufferGeometry())
    phoneGeo.setAttribute('position', new BufferAttribute(new Float32Array(phones), 3))
    phoneGeo.setAttribute('color', new BufferAttribute(new Float32Array(phones.length), 3))
    phoneSeed = new Float32Array(phones.length / 3).map(() => Math.random())
    phonePoints = own(new Points(phoneGeo, mat(new PointsMaterial({ size: 0.6, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }))))

    const sparkGeo = geo(new BufferGeometry())
    spark.pos.fill(-999)
    sparkGeo.setAttribute('position', new BufferAttribute(spark.pos, 3))
    sparkGeo.setAttribute('color', new BufferAttribute(spark.col, 3))
    sparks = own(new Points(sparkGeo, mat(new PointsMaterial({ size: 1.3, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }))))
  }

  const firework = (x: number, y: number, z: number) => {
    const c = new Color(SPARKS[Math.floor(Math.random() * SPARKS.length)])
    for (let n = 0; n < 45; n++) {
      const i = spark.next++ % SPARK_MAX
      const u = Math.random() * 2 - 1
      const a = Math.random() * TAU
      const r = Math.sqrt(1 - u * u)
      const speed = 9 + Math.random() * 5
      spark.pos.set([x, y, z], i * 3)
      spark.vel.set([Math.cos(a) * r * speed, u * speed + 2, Math.sin(a) * r * speed], i * 3)
      spark.hex.set([c.r, c.g, c.b], i * 3)
      spark.life[i] = spark.max[i] = 1.1 + Math.random() * 0.7
    }
    ctx.sound('boom')
  }
  let queued = 0
  let queueT = 0
  const fireworks = (n: number) => (queued += n)
  const launch = (dt: number) => {
    if (!queued || (queueT -= dt) > 0) return
    queued--
    queueT = 0.26
    const a = Math.random() * TAU
    firework(CX + Math.cos(a) * 30, GROUND + 42 + Math.random() * 14, CZ + Math.sin(a) * 38)
  }

  const hud = () => ctx.hud({ boss: { name: NAME, hp: Math.max(0, foe.hp), max: foe.max } })
  const hint = (bit: number, text: string) => {
    if (hints & bit) return
    hints |= bit
    ctx.say(text)
  }

  const goDark = () => {
    phase = 'dark'
    pt = 1.9
    staged = true
    kit.clear()
    build()
    pos.set(CX, FLOOR, ME_Z)
    vel.set(0, 0, 0)
    ctx.hud({ boss: null })
    ctx.ring(false)
    ctx.say('¡Se ha ido la luz!')
  }

  const startFight = () => {
    phase = 'fight'
    kit.bell()
    ctx.sound('bell')
    ctx.call('¡DING, DING!')
    ctx.say('¡A boxear! Esquiva, cúbrete y pega donde no tenga los guantes')
    foe.state = 'guard'
    foe.attackT = 2.2
    foe.switchT = 2
    hype = 0.6
    hud()
  }

  const busy = () => phase !== 'fight' || foe.state === 'down' || foe.state === 'rise' || foe.state === 'out' || ctx.hearts() <= 0
  const zone = (): 'head' | 'body' => (FLOOR + EYE + Math.tan(me.pitch) * (GAP - 0.25) >= NECK ? 'head' : 'body')

  const attack = () => {
    let kind: Kind
    if (me.guardTime > 1.3) kind = 'smash'
    else {
      const [jab, hook] = MIX[Math.min(2, foe.rage)]
      const r = Math.random()
      kind = r < jab ? 'jab' : r < jab + hook ? 'hook' : 'smash'
    }
    foe.kind = kind
    foe.side = Math.random() < 0.5 ? -1 : 1
    foe.state = 'tell'
    foe.t = (TELL[kind] * (1 - 0.08 * foe.rage)) / pace
    if (kind === 'smash') {
      ctx.sound('roar')
      if (hints & 4) ctx.say('¡Golpe de la Velada!')
      else hint(4, '¡Golpe de la Velada! Rompe la guardia: esquívalo')
    } else if (kind === 'hook') hint(2, foe.side < 0 ? '¡Gancho por la izquierda! Esquiva hacia la derecha' : '¡Gancho por la derecha! Esquiva hacia la izquierda')
    else hint(1, '¡Que viene el directo! Esquiva a un lado o cúbrete')
  }

  const knock = (out: boolean) => {
    foe.state = out ? 'out' : 'down'
    foe.t = out ? 1.3 : 1
    foe.count = 0
    foe.flinch = 0
    aura!.visible = false
    hype = 1
    ctx.sound('cheer')
    ctx.shake(0.5)
    if (out) {
      foe.hp = 0
      ctx.sound('bossdown')
      ctx.call('¡K.O.!')
      screens.forEach((s) => s.paint('K.O.', '¡QUÉ VELADA!', '#ff3b4a'))
    } else {
      foe.downs++
      ctx.call('¡AL SUELO!')
    }
    hud()
  }

  const land = (power: number, big: boolean, hand: number) => {
    const dmg = ctx.strike(power)
    foe.hp -= dmg
    foe.flash = 0.16
    foe.flinch = 0.25
    const hx = CX + foe.x + hand * 0.15
    const hy = FLOOR + (big ? 1.9 : 1.6)
    pop(hx, hy + 0.5, FOE_Z + 0.3, dmg, big)
    ctx.burst(hx - 0.5, hy, FOE_Z - 0.2, big ? GOLD : 0xffffff, big ? 14 : 6)
    ctx.sound('punch')
    ctx.shake(big ? 0.3 : 0.12)
    hype = Math.min(1, hype + (big ? 0.5 : 0.15))
    if (foe.hp <= 0) return knock(true)
    if (foe.hp <= foe.max * (foe.downs === 0 ? 2 / 3 : foe.downs === 1 ? 1 / 3 : -1)) return knock(false)
    hud()
  }

  const resolve = (p: { hook: boolean; zone: 'head' | 'body'; hand: number }) => {
    if (busy()) return
    const s = foe.state
    if (s === 'open') return land(p.hook ? 2.2 * 1.8 : 1.5, true, p.hand)
    if (s === 'tell' || s === 'strike') {
      if (p.hook && s === 'tell') {
        foe.state = 'open'
        foe.t = 1.3
        aura!.visible = false
        ctx.say('¡Cortado! Le has parado el golpe')
        return land(2.2, true, p.hand)
      }
      return land(p.hook ? 2.2 : 1, p.hook, p.hand)
    }
    const covered = (p.zone === 'head') === foe.high
    if (covered && !p.hook) {
      ctx.sound('thud')
      ctx.burst(CX + foe.x - 0.5, FLOOR + (foe.high ? 1.85 : 1.25), FOE_Z, 0xffffff, 4)
      me.kick = Math.max(me.kick, 0.2)
      foe.streak = 0
      hint(8, 'Se cubre: pega donde no tenga los guantes, a la cara o al cuerpo')
      return
    }
    if (covered) {
      foe.state = 'open'
      foe.t = 0.9
      ctx.say('¡Guardia rota!')
      return land(2.2, true, p.hand)
    }
    land(p.hook ? 2.2 : 1, p.hook, p.hand)
    if (foe.state !== 'guard' && foe.state !== 'recover') return
    if (++foe.streak >= 2) {
      foe.streak = 0
      foe.attackT = Math.min(foe.attackT, 0.15)
    } else if (Math.random() < 0.6) {
      foe.high = p.zone === 'head'
      foe.switchT = 1.2 + Math.random()
    }
  }

  const impact = () => {
    const k = foe.kind
    const dodging = Math.abs(me.lean) > 0.5
    const guarding = me.guard > 0.5
    const result = dodging ? (k === 'hook' && Math.sign(me.lean) === foe.side ? 'hit' : 'miss') : guarding ? (k === 'smash' ? 'hit' : 'block') : 'hit'
    aura!.visible = false
    if (result === 'miss') {
      foe.state = 'open'
      foe.t = OPEN[k]
      hype = Math.min(1, hype + 0.3)
      hint(16, '¡Esquivado! Está vendido: ¡pega ahora!')
      return
    }
    if (result === 'block') {
      ctx.sound('thud')
      ctx.shake(0.2)
      me.kick = 0.4
      foe.state = 'recover'
      foe.t = 0.45
    } else {
      ctx.sound('punch')
      ctx.hurt(0, 0)
      me.kick = 1
      if (k === 'smash' && guarding) ctx.say('¡Te ha roto la guardia! Este hay que esquivarlo')
      else if (k === 'hook' && dodging) ctx.say('¡Te has metido en el gancho! Esquiva hacia el otro lado')
      foe.state = 'recover'
      foe.t = 0.6
    }
    if (k === 'jab' && foe.rage > 0 && foe.combo < 1 && Math.random() < 0.3) {
      foe.combo++
      foe.kind = 'jab'
      foe.side = -foe.side
      foe.state = 'tell'
      foe.t = 0.38 / pace
    } else foe.combo = 0
  }

  const updateFoe = (dt: number) => {
    foe.t -= dt
    foe.flinch = Math.max(0, foe.flinch - dt)
    foe.flash = Math.max(0, foe.flash - dt)
    const speed = (1 + 0.15 * foe.rage) * pace
    switch (foe.state) {
      case 'guard':
        foe.switchT -= dt
        if (foe.switchT <= 0) {
          foe.high = !foe.high
          foe.switchT = 1.1 + Math.random() * 1.6
        }
        foe.attackT -= dt * speed
        if (foe.attackT <= 0) attack()
        break
      case 'tell':
        if (foe.kind === 'smash' && Math.random() < 0.5) ctx.burst(CX + foe.x - 0.5 + foe.side * 0.25, FLOOR + 0.9, FOE_Z, GOLD, 1)
        if (foe.t <= 0) {
          foe.state = 'strike'
          foe.t = STRIKE[foe.kind]
          ctx.sound('swing')
        }
        break
      case 'strike':
        if (foe.t <= 0) impact()
        break
      case 'recover':
        if (foe.t <= 0) {
          foe.state = 'guard'
          foe.attackT = 1.4 + Math.random() * 1.2
        }
        break
      case 'open':
        if (foe.t <= 0) {
          foe.state = 'recover'
          foe.t = 0.35
        }
        break
      case 'down':
      case 'out': {
        const was = foe.fall
        foe.fall = Math.min(1, foe.fall + dt * 2.2)
        if (was < 1 && foe.fall === 1) ctx.sound('slam')
        const limit = foe.state === 'out' ? 10 : foe.downs + 2
        if (foe.t <= 0) {
          if (foe.count < limit) {
            foe.count++
            foe.t = foe.state === 'out' ? 0.42 : 0.7
            ctx.call(String(foe.count))
            ctx.sound('clang')
          } else if (foe.state === 'down') {
            foe.state = 'rise'
            foe.t = 0.9
            foe.rage = Math.min(2, foe.rage + 1)
            ctx.say('¡Se levanta! Y viene con más rabia')
          } else {
            phase = 'end'
            pt = 2.4
            hype = 1
            ctx.call('¡CAMPEÓN!')
            ctx.sound('cheer')
            fireworks(8)
          }
        }
        break
      }
      case 'rise':
        foe.fall = Math.max(0, foe.fall - dt * 1.3)
        if (foe.t <= 0) {
          foe.state = 'guard'
          foe.fall = 0
          foe.attackT = 1
          ctx.call('¡BOX!')
          ctx.sound('bell')
        }
        break
    }
  }

  const want = [new Vector3(), new Vector3()]
  const p = new Vector3()
  const poseFoe = (dt: number) => {
    if (!foeGroup) return
    const s = foe.state
    const t = time
    let bob = Math.abs(Math.sin(t * 6)) * 0.05
    let twist = 0
    let tilt = 0
    let crouch = 0
    if (s === 'guard' || s === 'recover' || s === 'idle') foe.x += (Math.sin(t * 1.6) * 0.2 - foe.x) * Math.min(1, dt * 3)
    for (let i = 0; i < 2; i++) {
      const hand = i === 0 ? -1 : 1
      const w = want[i]
      if (s === 'open' || s === 'down' || s === 'out' || s === 'rise') w.set(hand * 0.55, 1.0 + Math.sin(t * 5 + i) * 0.05, 0.15)
      else if (s === 'idle') w.set(hand * 0.24, 1.86 + Math.sin(t * 6 + i * Math.PI) * 0.06, 0.4)
      else if (foe.high) w.set(hand * 0.25, 1.88, 0.4)
      else w.set(hand * 0.3, 1.24, 0.44)
    }
    const k = Math.min(1, dt * 16)
    for (let i = 0; i < 2; i++) gloves[i].position.lerp(want[i], k)
    if (s === 'tell' || s === 'strike') {
      const i = foe.side < 0 ? 0 : 1
      const g = gloves[i]
      const total = s === 'tell' ? (TELL[foe.kind] * (1 - 0.08 * foe.rage)) / pace : STRIKE[foe.kind]
      const u = 1 - Math.max(0, foe.t) / total
      const shake = s === 'tell' ? Math.sin(t * 60) * 0.02 * u : 0
      const reach = GAP - 0.4
      const tx = -foe.x
      if (foe.kind === 'jab') {
        if (s === 'tell') g.position.set(foe.side * 0.32 + shake, 1.72, -0.1 * u)
        else g.position.set(foe.side * 0.32 + (tx - foe.side * 0.32) * u, 1.72 - 0.1 * u, -0.1 + (reach + 0.1) * u)
        twist = -foe.side * 0.2 * (s === 'tell' ? u : 1 - u)
      } else if (foe.kind === 'hook') {
        if (s === 'tell') {
          g.position.set(foe.side * (0.32 + 0.65 * u) + shake, 1.7, 0.2 - 0.25 * u)
          twist = foe.side * 0.45 * u
        } else {
          const a = u * Math.PI * 0.5
          g.position.set(foe.side * 0.97 * Math.cos(a) + (tx - foe.side * 0.3) * Math.sin(a), 1.7, -0.05 + (reach + 0.05) * Math.sin(a))
          twist = foe.side * 0.45 - foe.side * 0.8 * u
        }
      } else {
        if (s === 'tell') {
          g.position.set(foe.side * 0.22 + shake, 0.85, 0.05)
          crouch = 0.16 * u
        } else {
          g.position.set(foe.side * 0.22 + (tx - foe.side * 0.22) * u, 0.85 + 0.8 * u, 0.05 + reach * u)
          crouch = 0.16 * (1 - u)
        }
        aura!.visible = true
        aura!.position.copy(g.position)
        aura!.scale.setScalar(1 + Math.sin(t * 30) * 0.12)
      }
    }
    if (s === 'open' || s === 'rise') tilt = Math.sin(t * 5) * 0.12
    if (s === 'idle') bob = Math.abs(Math.sin(t * 7)) * 0.1
    const fall = foe.fall * foe.fall * (3 - 2 * foe.fall)
    foeGroup.position.set(CX + foe.x, FLOOR + bob * (1 - fall) - crouch + fall * 0.3, FOE_Z)
    foeGroup.rotation.set(-foe.flinch * 0.8 - fall * (Math.PI / 2 - 0.04), twist, tilt)
    for (let i = 0; i < 3; i++) {
      const star = stars[i]
      star.visible = s === 'open' || s === 'down' || s === 'rise'
      const a = t * 4 + (i / 3) * TAU
      star.position.set(Math.cos(a) * 0.45, 2.5, Math.sin(a) * 0.45)
      star.rotation.set(t * 3, t * 2, 0)
    }
    ctx.foeFlash.value = foe.flash / 0.16
    ctx.blob(CX + foe.x, FLOOR, FOE_Z - fall * 1.1, 0.7 + fall * 0.5)
  }

  const poseRef = (dt: number) => {
    if (!ref || !refArm) return
    const counting = (foe.state === 'down' || foe.state === 'out') && foe.fall > 0.6
    const tx = counting ? CX + 1.5 : CX + 3.05
    const tz = counting ? CZ - 2.3 : CZ - 0.9
    const k = Math.min(1, dt * 5)
    ref.position.x += (tx - ref.position.x) * k
    ref.position.z += (tz - ref.position.z) * k
    ref.position.y = FLOOR + (counting ? 0 : Math.abs(Math.sin(time * 4)) * 0.03)
    const face = counting ? Math.atan2(CX - tx, CZ - 3.4 - tz) : -Math.PI / 2
    ref.rotation.y += (face - ref.rotation.y) * k
    const period = foe.state === 'out' ? 0.42 : 0.7
    const chop = counting ? 1 - Math.max(0, Math.min(1, (period - Math.max(0, foe.t)) / 0.2)) : 0
    refArm.rotation.x = counting ? -2.5 + chop * 1.3 : 0
    ctx.blob(ref.position.x, FLOOR, ref.position.z, 0.45)
  }

  const poseMe = (dt: number) => {
    if (!rig) return
    me.kick = Math.max(0, me.kick - dt * 3)
    const bob = Math.sin(time * 5.5) * 0.012
    const thrust = Math.max(...me.punch.map((u) => (u < 1 ? Math.sin(u * Math.PI) : 0)), me.hook < 1 ? Math.sin(me.hook * Math.PI) : 0)
    view.x = CX + me.lean * 0.62
    view.y = FLOOR + EYE - Math.abs(me.lean) * 0.12 - me.guard * 0.06 + bob
    view.z = ME_Z + me.kick * 0.22 - thrust * 0.1
    view.yaw = me.lean * 0.16
    view.pitch = me.pitch + me.kick * 0.12
    view.roll = -me.lean * 0.16 + Math.sin(time * 40) * me.kick * 0.04
    rig.position.set(view.x, view.y, view.z)
    rig.rotation.set(view.pitch, view.yaw, view.roll)
    for (let i = 0; i < 2; i++) {
      const hand = i === 0 ? -1 : 1
      const g = mine[i]
      const rest = p.set(hand * 0.25, -0.26 + bob, -0.5)
      rest.x += (hand * 0.1 - rest.x) * me.guard
      rest.y += (-0.12 - rest.y) * me.guard
      rest.z += (-0.36 - rest.z) * me.guard
      g.position.copy(rest)
      g.rotation.set(0.15, Math.PI - hand * 0.15, hand * 0.2)
      const u = me.punch[i]
      if (u < 1) {
        const e = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65
        const ease = 1 - (1 - e) * (1 - e)
        g.position.x += (hand * 0.04 - g.position.x) * ease
        g.position.y += (-0.06 - g.position.y) * ease
        g.position.z += (-1.3 - g.position.z) * ease
      }
      if (me.hook < 1 && me.hookHand === hand) {
        const h = me.hook
        const e = h < 0.25 ? h / 0.25 : h < 0.5 ? 1 : 1 - (h - 0.5) / 0.5
        const sweep = h < 0.25 ? 0 : Math.min(1, (h - 0.25) / 0.2)
        const a = sweep * Math.PI * 0.5
        g.position.set(
          hand * 0.6 * Math.cos(a) * e + g.position.x * (1 - e),
          -0.3 * e + 0.25 * Math.sin(a) * e + g.position.y * (1 - e),
          (-0.45 - 0.8 * Math.sin(a)) * e + g.position.z * (1 - e)
        )
        g.rotation.z = hand * (0.2 + 1.2 * e)
      }
    }
  }

  const updateLights = (dt: number) => {
    const goal =
      phase === 'wait' || phase === 'dark' ? 0 : banks < 1 ? 0.03 : banks === 1 ? 0.25 : banks === 2 ? 0.5 : 1
    light += (goal - light) * Math.min(1, dt * 5)
    view.sun = phase === 'wait' || phase === 'dark' ? 0 : 1
    view.sky = light
    if (!shell) return
    hype = Math.max(phase === 'end' ? 0.9 : phase === 'fight' ? 0.3 : phase === 'intro' ? 0.5 : 0, hype - dt * 0.25)
    shell.uniforms.uTime.value = time
    shell.uniforms.uLight.value = light
    shell.uniforms.uHype.value = hype
    shell.uniforms.uBanks.value = banks
    const lit = banks >= 3
    for (let i = 0; i < beams.length; i++) {
      const beam = beams[i]
      beam.visible = lit
      const wild = phase === 'end' || foe.state === 'out' ? 2.2 : 1
      const th = (i / beams.length) * TAU + 0.3
      beam.rotation.set(Math.sin(time * 0.5 * wild + i) * 0.45 - Math.sin(th) * 0.35, 0, Math.cos(time * 0.4 * wild + i * 1.3) * 0.45 + Math.cos(th) * 0.35)
    }
    for (const s of screens) s.mat.color.setScalar(banks >= 2 ? 1 : 0)
    if (phonePoints && phoneSeed) {
      const col = phonePoints.geometry.attributes.color as BufferAttribute
      const arr = col.array as Float32Array
      const on = lit ? Math.min(1, light) : 0
      const flash = Math.floor(Math.random() * phoneSeed.length)
      for (let i = 0; i < phoneSeed.length; i++) {
        const sd = phoneSeed[i]
        const v = on * (0.45 + 0.4 * Math.sin(time * (1.5 + sd * 2) + sd * 40)) + (i === flash && Math.random() < hype ? 3 : 0)
        arr[i * 3] = v
        arr[i * 3 + 1] = v * 0.96
        arr[i * 3 + 2] = v * 0.86
      }
      col.needsUpdate = true
    }
  }

  const updateSparks = (dt: number) => {
    if (!sparks) return
    let alive = false
    for (let i = 0; i < SPARK_MAX; i++) {
      if (spark.life[i] <= 0) continue
      spark.life[i] -= dt
      const j = i * 3
      if (spark.life[i] <= 0) {
        spark.pos[j + 1] = -999
        spark.col.fill(0, j, j + 3)
        continue
      }
      alive = true
      const drag = Math.max(0, 1 - dt * 1.6)
      spark.vel[j] *= drag
      spark.vel[j + 1] = spark.vel[j + 1] * drag - 7 * dt
      spark.vel[j + 2] *= drag
      spark.pos[j] += spark.vel[j] * dt
      spark.pos[j + 1] += spark.vel[j + 1] * dt
      spark.pos[j + 2] += spark.vel[j + 2] * dt
      const f = spark.life[i] / spark.max[i]
      spark.col[j] = spark.hex[j] * f * 1.6
      spark.col[j + 1] = spark.hex[j + 1] * f * 1.6
      spark.col[j + 2] = spark.hex[j + 2] * f * 1.6
    }
    sparks.visible = alive
    if (!alive) return
    sparks.geometry.attributes.position.needsUpdate = true
    sparks.geometry.attributes.color.needsUpdate = true
  }

  if (!kit.retry) ctx.say('¿Ya está? Qué fácil…')

  const ring: Ring = {
    view,
    input(side, forward, guard, pitch) {
      me.pitch = pitch
      const dir = side > 0.5 ? 1 : side < -0.5 ? -1 : 0
      if (dir && dir !== me.sideWas && me.dodge <= 0 && me.dodgeCd <= 0 && !busy()) {
        me.dodge = DODGE
        me.side = dir
        me.held = 0
        ctx.sound('swing')
      }
      me.sideWas = dir
      me.guardHeld = (guard || forward < -0.5) && me.dodge <= 0 && !busy()
    },
  }

  return {
    ring: () => (staged ? ring : null),
    update(dt: number) {
      time += dt
      pt -= dt
      if (phase === 'wait') {
        if (pt <= 0) goDark()
        return
      }
      if (phase === 'dark' && pt <= 0) {
        phase = 'spot'
        pt = 1.4
        banks = 0.5
        ctx.ring(true)
        foe.state = 'idle'
      } else if (phase === 'spot' && pt <= 0) {
        phase = 'banks'
        pt = 0.45
      } else if (phase === 'banks' && pt <= 0) {
        banks = Math.floor(banks) + 1
        ctx.sound('lights')
        ctx.shake(0.15)
        if (banks < 3) pt = 0.45
        else {
          phase = 'intro'
          pt = 3.4
          hype = 1
          ctx.sound('cheer')
          ctx.say('¡Bienvenidos a la Velada! Estadio de La Cartuja, Sevilla')
          fireworks(4)
          for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) ctx.burst(CX + sx * 3.78 - 0.5, FLOOR + 1.8, CZ + sz * 3.78 - 0.5, GOLD, 16)
        }
      } else if (phase === 'intro' && pt <= 0) startFight()
      else if (phase === 'end' && pt <= 0) {
        pt = Infinity
        kit.finish()
      }

      me.dodgeCd = Math.max(0, me.dodgeCd - dt)
      if (me.dodge > 0) {
        if (me.sideWas === me.side && me.held < 1.2 && me.dodge < DODGE * 0.6) me.held += dt
        else me.dodge -= dt
        const u = 1 - Math.max(0, me.dodge) / DODGE
        me.lean = me.side * (u < 0.15 ? u / 0.15 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3)
        if (me.dodge <= 0) {
          me.lean = 0
          me.dodgeCd = 0.12
        }
      }
      me.guard += ((me.guardHeld ? 1 : 0) - me.guard) * Math.min(1, dt * 18)
      me.guardTime = me.guardHeld ? me.guardTime + dt : Math.max(0, me.guardTime - dt * 2)
      me.cd = Math.max(0, me.cd - dt)
      me.hookCd = Math.max(0, me.hookCd - dt)
      for (let i = 0; i < 2; i++) me.punch[i] = Math.min(1, me.punch[i] + dt / 0.26)
      me.hook = Math.min(1, me.hook + dt / 0.42)
      if (me.pending && (me.pending.t -= dt) <= 0) {
        const hit = me.pending
        me.pending = null
        resolve(hit)
      }
      if (phase === 'fight') updateFoe(dt)
      poseFoe(dt)
      poseRef(dt)
      poseMe(dt)
      updateLights(dt)
      launch(dt)
      updateSparks(dt)
    },
    punch() {
      if (busy() || me.cd > 0 || me.dodge > 0 || me.guard > 0.4 || me.hook < 1) return false
      me.cd = 0.3
      me.hand = -me.hand
      me.punch[me.hand < 0 ? 0 : 1] = 0
      me.pending = { t: 0.08, hook: false, zone: zone(), hand: me.hand }
      ctx.sound('swing')
      return true
    },
    hook() {
      if (busy() || me.hookCd > 0 || me.dodge > 0 || me.guard > 0.4) return false
      me.hookCd = 2.5
      me.cd = 0.45
      me.hand = -me.hand
      me.hookHand = me.hand
      me.hook = 0
      me.pending = { t: 0.17, hook: true, zone: zone(), hand: me.hand }
      ctx.sound('swing')
      return true
    },
    peek: () => ({ phase, state: foe.state, kind: foe.kind, side: foe.side, high: foe.high, hp: foe.hp, max: foe.max, downs: foe.downs, lean: me.lean, guard: me.guard }),
    dispose() {
      for (const obj of owned) ctx.scene.remove(obj)
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      ctx.foeFlash.value = 0
    },
  }
}
