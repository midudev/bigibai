import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BatchedMesh,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Data3DTexture,
  DataArrayTexture,
  DepthTexture,
  DoubleSide,
  EdgesGeometry,
  Float16BufferAttribute,
  Fog,
  InstancedMesh,
  LessEqualCompare,
  LinearMipmapLinearFilter,
  LessEqualDepth,
  LineBasicMaterial,
  LineSegments,
  LinearFilter,
  Matrix4,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  NearestMipmapLinearFilter,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import type { Object3D } from 'three'
import { B, BELT, BLOCKS, D, FACING, FURNITURE, G, H, LOOT, SUPPLIES, W, at, beltPoint, buildProps, buildSkin, generate, type DoorSlot } from './world'
import { BADGE, buildLeaf, paintBadge, twinklePhases } from './doors'
import { buildScenery } from './decor'
import { RECIPES, layout, needsTable } from './crafting'
import { DOOR_T, FACE_PAINT, FLAT_ICONS, FURNITURE_MODELS, buildDoorPanel } from './furniture'
import { BOX_SLOTS, createInventory, pack, unpack, type Slot } from './inventory'
import { buildBreakfast, buildJudge } from './breakfast'
import { buildCounterStreamer, buildGalletin, buildSanta, buildSouthStreamer, buildYeti, buildZuloStreamer, galletinAt, type GalletinPose } from './eggs'
import { Voxels, mulberry32, unpackGeometry } from './voxels'
import { DAMAGE, SPEED_STEP, STRENGTH_STEP, shieldTime, type PlayerStats } from './stats'
import type { StageDef, StageKind, Weapon } from './stages'
import { createStageLoader } from './stage-loader'
import type { StageCtx, StageHud, StageRuntime, StageSound } from './actors'
import type { RingView } from './boxing'
import { createPeersRenderer } from './peers'
import { buildFigures, figureAnchor } from './figures'
import previewRelief from './reliefs/chocolate-20.bin?url'
import mobileRelief from './reliefs/chocolate-24.bin?url'
import fullRelief from './reliefs/chocolate-32.bin?url'
import { wait, yieldToMain } from './tasks'
import { startWorldWorker } from './world-client'
import {
  CHUNK,
  CHUNKS_COUNT,
  CHUNKS_X,
  FACES,
  GLOW,
  LIGHT_MAX,
  OPAQUE,
  TILE,
  TILE_OF,
  aimSunRays,
  createLighting,
  createMesher,
  createSunRays,
  isOpaque,
  palette,
  scanRoof,
  type ChunkArrays,
} from './terrain'
import type { EmoteId, LocalPose, RemotePeer } from './multiplayer'

// Campo de las fases de naves (mismo valor que en stages.ts para no importarlo al arrancar)
const FIELD = { x: 48, y: 20, z: 48, hx: 9.5, hz: 15 }

export type DoorState = 'locked' | 'unlocked' | 'today' | 'opened' | 'done'
export type SecretId = 'plane' | 'vat' | 'ibai' | 'crown' | 'dragon' | 'disco' | 'galletin' | 'yeti' | 'zulo' | 'cuarto' | 'contador' | 'isle' | 'brunch'
export type SoundName =
  | StageSound
  | 'break'
  | 'place'
  | 'jump'
  | 'bounce'
  | 'gift'
  | 'splash'
  | 'hurt'
  | 'latch'
export type { StageHud, StageKind, Weapon }
export interface ItemView {
  type: number
  count: number
  icon: string
  name: string
}
export interface InventoryView {
  // 0-8 barra, 9-35 mochila
  slots: (ItemView | null)[]
  // Rejilla de 3 x 3 por filas; con la de 2 x 2 solo cuentan las cuatro de arriba a la izquierda
  grid: (ItemView | null)[]
  size: number
  cursor: ItemView | null
  output: ItemView | null
  selected: number
  // Casillas del baúl o del almacén abierto
  box: (ItemView | null)[] | null
  supply: boolean
}
// Qué pantalla abre: el inventario (rejilla de 2), la mesa de trabajo (de 3), un baúl o el almacén
export type CraftKind = 2 | 3 | 'chest' | 'supply'
export type StageEvent =
  | { type: 'warp'; day: number }
  | { type: 'loadFailed' }
  | { type: 'enter'; day: number; title: string; intro: string; weapon: Weapon; kind: StageKind; boss: boolean; elapsed?: number }
  | { type: 'hud'; hud: StageHud }
  | { type: 'hurt' }
  | { type: 'say'; text: string }
  | { type: 'lose' }
  | { type: 'win'; day: number; stars: number }
  | { type: 'special' }
  | { type: 'exit' }
  | { type: 'ring'; lit: boolean }
  | { type: 'pond' }
  | { type: 'call'; text: string }

export interface FactoryOptions {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  states: Record<number, DoorState>
  reducedMotion: boolean
  // Modo fondo interactivo de portada: cámara en recorrido automático, sin controles ni guardado
  preview?: boolean
  // Hora local forzada (0-24) para probar el ciclo de día y noche
  hour?: number
  stats: PlayerStats
  // Reliquias ya recogidas
  relics: number[]
  // Próxima puerta en abrirse (para colocar a Papá Noel junto a ella)
  nextDoor?: { day: number; unlockAt: number } | null
  onReady?: () => void
  onSantaTalk?: (day: number, remainingMs: number) => void
  onRelic: (index: number) => void
  onDoor: (day: number, state: DoorState) => void
  onSecret: (id: SecretId) => void
  onInventory: (view: InventoryView) => void
  onCrafting?: (kind: CraftKind) => void
  onCoins: (count: number, total: number, picked: boolean) => void
  onLock: (locked: boolean) => void
  onSound: (name: SoundName) => void
  onStick: (x: number, y: number, dx: number, dy: number, active: boolean) => void
  onView?: (view: number) => void
  onStage: (event: StageEvent) => void
}

const SAVE_KEY = 'fabrica:partida'
const VIEW_KEY = 'fabrica:camara'
const CAM_DIST = 4.2
const SAVE_VERSION = 2
const OPEN_ANGLE = -1.62
const SHADOW_LAYER = 1
// La isla es grande: su niebla empieza más lejos que la de las fases
const HUB_FOG = [60, 175]
const HALF = 0.3
const TALL = 1.8
const EYE = 1.62
const SUNRISE = 7.5
const SUNSET = 18.5
const SUN_MIN = 0.45
const UP = new Vector3(0, 1, 0)
// Las hojas guardan su color: las cerradas se ven algo más frías y las hechas, con un toque verde
const TINTS: Record<DoorState, number> = {
  locked: 0xc3cde6,
  unlocked: 0xffffff,
  today: 0xffffff,
  opened: 0xffffff,
  done: 0xd8f3e4,
}
const QUAD_UV = [0, 0, 1, 0, 1, 1, 0, 1]


function blockAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(64, 64)
  const data = img.data
  const arrayData = new Uint8Array(16 * 16 * 16 * 4)
  const rand = mulberry32(2026)
  const paint = (tile: number, fn: (x: number, y: number) => number | number[]) => {
    const ox = (tile % 4) * 16
    const oy = Math.floor(tile / 4) * 16
    const layerBase = tile * 16 * 16 * 4
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = fn(x, y)
        const r = Math.round(Math.min(1, typeof v === 'number' ? v : v[0]) * 255)
        const g = Math.round(Math.min(1, typeof v === 'number' ? v : v[1]) * 255)
        const b = Math.round(Math.min(1, typeof v === 'number' ? v : v[2]) * 255)
        const ci = ((oy + y) * 64 + (ox + x)) * 4
        data[ci] = r
        data[ci + 1] = g
        data[ci + 2] = b
        data[ci + 3] = 255
        // flipY en DataArrayTexture para igualar la orientación UV de CanvasTexture
        const ai = layerBase + ((15 - y) * 16 + x) * 4
        arrayData[ai] = r
        arrayData[ai + 1] = g
        arrayData[ai + 2] = b
        arrayData[ai + 3] = 255
      }
    }
  }
  const edge = (x: number, y: number) => x === 0 || y === 0 || x === 15 || y === 15
  paint(TILE.PLATE, (x, y) => {
    if (edge(x, y)) return 0.66 + rand() * 0.05
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return 1
    return (y === 1 ? 0.92 : 0.84) + rand() * 0.12
  })
  paint(TILE.FLOOR, (x, y) => (x === 0 || y === 0 ? 0.68 : x === 15 || y === 15 ? 0.8 : 0.88 + rand() * 0.1))
  paint(TILE.SOFT, () => (rand() < 0.05 ? 1 : 0.88 + rand() * 0.09))
  paint(TILE.PLANKS, (x, y) =>
    y % 4 === 0 ? 0.64 : x === (Math.floor(y / 4) % 2 ? 4 : 11) ? 0.7 : 0.82 + rand() * 0.16
  )
  paint(TILE.CHOC, (x, y) =>
    x % 8 === 0 || y % 8 === 0 ? 1 : x % 8 === 7 || y % 8 === 7 ? 0.6 : 0.8 + rand() * 0.08
  )
  paint(TILE.LEAVES, () => {
    const n = rand()
    return n < 0.3 ? 0.58 : n < 0.5 ? 1 : 0.8
  })
  paint(TILE.LAMP, (x, y) =>
    edge(x, y) ? 0.68 : x === 7 || x === 8 || y === 7 || y === 8 ? 0.8 : 0.94 + rand() * 0.06
  )
  paint(TILE.GIFT, (x, y) => {
    const k = (edge(x, y) ? 0.78 : 1) * (0.88 + rand() * 0.12)
    const ribbon = (x >= 6 && x <= 9) || (y >= 6 && y <= 9)
    return ribbon ? [0.97 * k, 0.72 * k, 0.2 * k] : [0.82 * k, 0.2 * k, 0.26 * k]
  })
  paint(TILE.PIPE, (x, y) => (1 - (Math.abs(x - 7.5) / 7.5) * 0.3) * (y === 0 || y === 15 ? 0.82 : 1) - rand() * 0.04)
  paint(TILE.BELT, (x, y) => (x === 0 || x === 15 ? 0.5 : (x + (y < 8 ? y : 15 - y)) % 8 < 2 ? 0.95 : 0.7))
  paint(TILE.BOUNCE, (x, y) => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
    return d > 7 ? 0.6 : d > 5 ? 1 : d > 3 ? 0.72 : 1
  })
  paint(TILE.BRICK, (x, y) => {
    const row = y >> 2
    return y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7 ? 0.62 : 0.84 + ((row * 7 + ((x + (row % 2) * 4) >> 3) * 3) % 4) * 0.04 + rand() * 0.05
  })
  paint(TILE.SHINGLE, (x, y) => {
    const row = y >> 2
    const k = (x + (row % 2) * 2) % 4
    return y % 4 === 3 ? 0.58 : k === 3 ? 0.7 : 0.86 + (y % 4) * 0.04 + rand() * 0.04
  })
  paint(TILE.STRIPE, (x, y) => {
    const k = 0.9 + rand() * 0.1
    return (x + y) % 8 < 4 ? [0.86 * k, 0.16 * k, 0.22 * k] : [k, k, k]
  })
  paint(TILE.GLASS, (x, y) => {
    if (edge(x, y)) return 0.6
    return x + y === 9 || x + y === 10 || x + y === 19 ? 1 : 0.8 + rand() * 0.05
  })
  paint(TILE.COBBLE, (x, y) => {
    const cx = (x + ((y >> 3) % 2) * 4) % 8
    return cx === 0 || y % 8 === 0 ? 0.6 : 0.8 + (((x + ((y >> 3) % 2) * 4) >> 3) % 2) * 0.08 + rand() * 0.1
  })
  ctx.putImageData(img, 0, 0)
  const arrayTex = new DataArrayTexture(arrayData, 16, 16, 16)
  arrayTex.colorSpace = SRGBColorSpace
  arrayTex.wrapS = arrayTex.wrapT = RepeatWrapping
  arrayTex.magFilter = NearestFilter
  arrayTex.minFilter = NearestMipmapLinearFilter
  arrayTex.generateMipmaps = true
  arrayTex.needsUpdate = true
  return { canvas, arrayTex }
}

const ICON_FACES = [
  { shade: 1, m: [1, 0.5, -1, 0.5, 16, 0] },
  { shade: 0.62, m: [1, 0.5, 0, 1, 0, 8] },
  { shade: 0.8, m: [1, -0.5, 0, 1, 16, 16] },
]

function blockIcon(atlas: HTMLCanvasElement, type: number, paint?: (ctx: CanvasRenderingContext2D, face: number) => void) {
  const tile = TILE_OF[type] ?? TILE.PLATE
  const face = document.createElement('canvas')
  face.width = face.height = 16
  const fctx = face.getContext('2d')!
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const color = new Color(paint ? 0xffffff : BLOCKS[type].color)
  ICON_FACES.forEach(({ shade, m }, i) => {
    fctx.globalCompositeOperation = 'source-over'
    if (paint) paint(fctx, i)
    else fctx.drawImage(atlas, (tile % 4) * 16, Math.floor(tile / 4) * 16, 16, 16, 0, 0, 16, 16)
    fctx.globalCompositeOperation = 'multiply'
    fctx.fillStyle = `#${color.clone().multiplyScalar(shade).getHexString()}`
    fctx.fillRect(0, 0, 16, 16)
    ctx.setTransform(m[0] * 2, m[1] * 2, m[2] * 2, m[3] * 2, m[4] * 2, m[5] * 2)
    ctx.drawImage(face, 0, 0)
  })
  return canvas.toDataURL()
}

function pixelTexture(size: number, paint: (x: number, y: number, rand: () => number) => number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const data = img.data
  const rand = mulberry32(size * 31)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const g = Math.round(paint(x, y, rand) * 255)
      const i = (y * size + x) * 4
      data[i] = data[i + 1] = data[i + 2] = g
      data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = NearestFilter
  tex.minFilter = NearestMipmapLinearFilter
  return tex
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.28)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 32, 32)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function badgeAtlas(states: Record<number, DoorState>) {
  const stride = BADGE * BADGE * 4
  const pixels = new Uint8Array(stride * 24)
  const tex = new DataArrayTexture(pixels, BADGE, BADGE, 24)
  tex.colorSpace = SRGBColorSpace
  tex.magFilter = NearestFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  let uploaded = false
  tex.onUpdate = () => { uploaded = true }
  const paintDay = (day: number) => {
    const start = (day - 1) * stride
    paintBadge(pixels.subarray(start, start + stride), day, states[day] ?? 'locked')
    // Hasta la primera subida se necesita la textura completa.
    if (uploaded) tex.addLayerUpdate(day - 1)
    tex.needsUpdate = true
  }
  for (let day = 1; day <= 24; day++) paintDay(day)
  return { tex, paintDay }
}

interface Save {
  v: number
  p: number[]
  // Partidas de antes del inventario por casillas: un montón por bloque y sel era el bloque
  inv?: [number, number][]
  slots?: ([number, number] | 0)[]
  grid?: ([number, number] | 0)[]
  sel: number
  coins: number[]
  edits: number[]
  // Puertas del jugador: celda de abajo, orientación y bisagra
  doors?: number[]
  // Muebles del jugador: celda y orientación
  furniture?: number[]
  // Lo que guarda cada baúl: celda y casillas
  chests?: [number, ([number, number] | 0)[]][]
}

function readSave(): Save | null {
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
    return save?.v === SAVE_VERSION && Array.isArray(save.edits) && Array.isArray(save.coins) ? save : null
  } catch {
    return null
  }
}

export async function createFactory(opts: FactoryOptions) {
  const { stage: root, canvas, reducedMotion } = opts
  const preview = Boolean(opts.preview)
  const states = { ...opts.states }
  let stats = { ...opts.stats }

  const isMobile =
    matchMedia('(pointer: coarse), (hover: none)').matches ||
    (navigator.maxTouchPoints > 0 && Math.min(window.screen.width, window.screen.height) <= 920)
  const lowEnd =
    isMobile &&
    ((navigator.hardwareConcurrency || 4) <= 4 ||
      ((navigator as { deviceMemory?: number }).deviceMemory ?? 4) <= 4)
  // Fondo de la portada en móvil: calidad mínima para no lastrar la página
  const lite = preview && isMobile
  const builder = startWorldWorker(lowEnd)
  const maxDpr = Math.min(
    window.devicePixelRatio || 1,
    lite ? 0.5 : preview ? 1.25 : isMobile ? (lowEnd ? 1.25 : 1.5) : 2
  )
  let dpr = maxDpr
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !isMobile && maxDpr < 2,
    alpha: false,
    stencil: false,
    powerPreference: preview ? 'low-power' : 'high-performance',
  })
  renderer.setPixelRatio(dpr)
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14

  const scene = new Scene()
  scene.matrixAutoUpdate = false
  const hubFog = isMobile ? [52, 150] : HUB_FOG
  const fog = new Fog(0x06143a, hubFog[0], hubFog[1])
  scene.fog = fog
  const camera = new PerspectiveCamera(70, 1, 0.08, isMobile ? 200 : 260)
  camera.rotation.order = 'YXZ'
  scene.add(camera)

  const aniso = Math.min(lite ? 1 : isMobile ? 2 : 4, renderer.capabilities.getMaxAnisotropy())
  const { canvas: blockCanvas, arrayTex: blockArrayTex } = blockAtlas()
  blockArrayTex.anisotropy = aniso
  const propTex = pixelTexture(16, (_x, _y, rand) => 0.86 + rand() * 0.14)
  propTex.anisotropy = aniso
  const stripes = pixelTexture(8, (_x, y, rand) => (y < 4 ? 0.72 : 0.95) + rand() * 0.05)
  // Cuarto canal del color de vértice: 0-1 es la luz de farolas que recibe, 2 brilla con luz propia.
  // aOcc: oclusión ambiental y sombra horneada; los modelos no lo llevan y valen 0
  const ambient = { value: new Color(1, 1, 1) }
  const lampBase = new Color(0, 0, 0)
  const lamp = { value: new Color(0, 0, 0) }
  const shadowSize = lite ? 16 : preview ? 1024 : isMobile ? (lowEnd ? 512 : 768) : 2048
  // RedFormat (R8, 1 byte/px en vez de RGBA8 4 bytes/px) y sin mipmaps: ahorra 12 MB de VRAM
  const shadowTarget = new WebGLRenderTarget(shadowSize, shadowSize, {
    format: RedFormat,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
  })
  shadowTarget.depthTexture = new DepthTexture(shadowSize, shadowSize)
  shadowTarget.depthTexture.compareFunction = LessEqualCompare
  shadowTarget.depthTexture.magFilter = shadowTarget.depthTexture.minFilter = LinearFilter
  const light = {
    uSky: { value: new Color() },
    uGround: { value: new Color() },
    uSun: { value: new Color() },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uLamp: lamp,
    uShadowMap: { value: shadowTarget.depthTexture },
    uShadowMatrix: { value: new Matrix4() },
    uShadowOn: { value: 0 },
    uLightVol: { value: null as Data3DTexture | null },
    uBlockAtlas: { value: blockArrayTex },
  }
  // Los modelos y el terreno leen la luz de farolas del volumen 3D (uLightVol).
  // El terreno usa sampler2DArray para repetir texturas sobre quads fusionados (greedy meshing)
  const lit = (material: MeshBasicMaterial, flash?: { value: number }, model = false, foreground = false) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, light)
      if (flash) shader.uniforms.uFlash = flash
      shader.vertexShader =
        `attribute vec2 aOcc;
        ${model ? '' : 'attribute float aTile;\nuniform vec3 uSky;\nuniform vec3 uGround;\nuniform vec3 uSunDir;\nvarying float vTile;\nvarying vec2 vBlockUv;\nvarying vec3 vSky;\nvarying float vNdl;\n'}uniform mat4 uShadowMatrix;
        varying vec2 vOcc;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying vec3 vShadowCoord;
        ` +
        shader.vertexShader.replace(
          '#include <fog_vertex>',
          `#include <fog_vertex>
          vOcc = aOcc;
          ${model ? '' : 'vTile = aTile;\nvBlockUv = uv;'}
          vec4 wp = vec4(transformed, 1.0);
          vec3 wn = normal;
          #ifdef USE_BATCHING
            wp = batchingMatrix * wp;
            wn = mat3(batchingMatrix) * wn;
          #endif
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
            wn = mat3(instanceMatrix) * wn;
          #endif
          vWorld = (modelMatrix * wp).xyz;
          vNormalW = mat3(modelMatrix) * wn;
          ${
            model
              ? ''
              : `vSky = mix(uGround, uSky, 0.5 + 0.5 * vNormalW.y) * dot(vNormalW * vNormalW, vec3(0.8, 1.0, 0.92));
          vNdl = max(dot(vNormalW, uSunDir), 0.0);`
          }
          vShadowCoord = (uShadowMatrix * vec4(vWorld + ${model ? 'normalize(vNormalW)' : 'vNormalW'} * 0.05, 1.0)).xyz;${
            foreground ? '\ngl_Position.z = gl_Position.z * 0.02 - 0.98 * gl_Position.w;' : ''
          }`
        )
      shader.fragmentShader =
        `${model ? 'uniform vec3 uSky;\nuniform vec3 uGround;\n' : 'uniform mediump sampler2DArray uBlockAtlas;\nvarying float vTile;\nvarying vec2 vBlockUv;\nvarying vec3 vSky;\nvarying float vNdl;\n'}uniform vec3 uSun;
        uniform vec3 uSunDir;
        uniform vec3 uLamp;
        uniform float uFlash;
        uniform sampler2DShadow uShadowMap;
        uniform float uShadowOn;
        uniform highp sampler3D uLightVol;
        varying vec2 vOcc;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying vec3 vShadowCoord;
        // Ruido de gradiente intercalado para rotar las 4 muestras PCF y suavizar los bordes de sombra sin coste extra
        float ign(vec2 p) {
          return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
        }
        float sunVisibility() {
          float baked = 1.0 - vOcc.y;
          if (uShadowOn < 0.5) return baked;
          vec3 c = vShadowCoord;
          float edge = max(abs(c.x - 0.5), abs(c.y - 0.5)) * 2.0;
          if (edge >= 1.0 || c.z >= 1.0) return baked;
          float a = ign(gl_FragCoord.xy) * 6.2831853;
          float ca = cos(a);
          float sa = sin(a);
          mat2 rot = mat2(ca, -sa, sa, ca);
          vec2 t = vec2(${(1.35 / shadowSize).toFixed(8)});
          ${
            isMobile
              ? `float s = texture(uShadowMap, vec3(c.xy + (rot * vec2(-0.65, -0.35)) * t, c.z));
          s += texture(uShadowMap, vec3(c.xy + (rot * vec2(0.65, 0.35)) * t, c.z));
          return mix(s * 0.5, baked, smoothstep(0.8, 1.0, edge));`
              : `float s = texture(uShadowMap, vec3(c.xy + (rot * vec2(-0.707, -0.35)) * t, c.z));
          s += texture(uShadowMap, vec3(c.xy + (rot * vec2(0.35, -0.707)) * t, c.z));
          s += texture(uShadowMap, vec3(c.xy + (rot * vec2(0.707, 0.35)) * t, c.z));
          s += texture(uShadowMap, vec3(c.xy + (rot * vec2(-0.35, 0.707)) * t, c.z));
          return mix(s * 0.25, baked, smoothstep(0.8, 1.0, edge));`
          }
        }
        float lampLight(vec3 n, float baked) {
          vec3 p = vWorld + n * ${model ? '0.3' : '0.5'};
          float level = texture(uLightVol, vec3(p.x / ${W}.0, p.z / ${D}.0, p.y / ${H}.0)).r * ${255 / LIGHT_MAX};
          float clamped = min(level, 1.0);
          float vol = level > 0.001 ? ${isMobile ? 'clamped * clamped' : 'pow(clamped, 1.7)'} : 0.0;
          return ${model ? 'max(baked, vol)' : 'vol'};
        }
        ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          vec3 viewDir = normalize(cameraPosition - vWorld);
          ${
            model
              ? `if (vColor.a < 1.5) {
            vec3 n = normalize(vNormalW);
            float ao = 1.0 - vOcc.x;
            vec3 sky = mix(uGround, uSky, 0.5 + 0.5 * n.y) * dot(n * n, vec3(0.8, 1.0, 0.92));
            float ndl = max(dot(n, uSunDir), 0.0);
            float vis = ndl > 0.0 ? sunVisibility() : 0.0;
            float sun = ndl * vis * (0.5 + 0.5 * ao);
            float spec = 0.0;
            if (vis > 0.01 && ndl > 0.01) {
              vec3 halfV = normalize(uSunDir + viewDir);
              spec = pow(max(dot(n, halfV), 0.0), 28.0) * 0.22 * vis;
            }
            float rimBase = 1.0 - max(dot(n, viewDir), 0.0);
            float rim = rimBase * rimBase * rimBase * 0.14 * ao;
            vec3 lampTerm = dot(uLamp, uLamp) > 0.0001 ? uLamp * lampLight(n, min(vColor.a, 1.0)) : vec3(0.0);
            diffuseColor.rgb = diffuseColor.rgb * (sky * ao + uSun * sun + lampTerm) + uSun * spec + sky * rim;
          } else {
            diffuseColor.rgb *= 1.3;
          }`
              : `diffuseColor *= texture(uBlockAtlas, vec3(vBlockUv, mod(vTile, 16.0)));
          if (vColor.a < 0.5) {
            vec3 n = vNormalW;
            // Nieve sobre lo más alto de cada columna, con un reborde que gotea por los lados
            if (vTile > 15.5) {
              ivec3 sc = ivec3(floor(vWorld - n * 0.01));
              vec2 tx = floor(fract(vBlockUv) * 16.0);
              float grain = fract(sin(dot(tx + vec2(float(sc.x + sc.z * 3), float(sc.y)), vec2(12.9898, 78.233))) * 43758.5453);
              vec3 snowCol = vec3(0.88, 0.92, 1.0) * (0.94 + grain * 0.06);
              if (n.y > 0.5) diffuseColor.rgb = snowCol;
              else {
                float drip = fract(sin((tx.x + float(sc.x * 7 + sc.z * 13 + sc.y * 3)) * 91.7) * 43758.5453);
                if (15.0 - tx.y < 2.0 + floor(drip * 3.0) + step(0.86, drip) * 3.0) diffuseColor.rgb = snowCol * 0.96;
              }
            }
            ivec3 cell = ivec3(floor(vWorld - n * 0.01));
            uint h = uint(cell.x * 73856093) ^ uint(cell.y * 19349663) ^ uint(cell.z * 83492791);
            diffuseColor.rgb *= 0.95 + float(h & 15u) * 0.00625;
            float ao = 1.0 - vOcc.x;
            float vis = vNdl > 0.0 ? sunVisibility() : 0.0;
            float sun = vNdl * vis * (0.5 + 0.5 * ao);
            // Brillo especular según el tipo de bloque (acero, baldosa, tubería, chocolate, cristal)
            int ti = int(mod(vTile, 16.0) + 0.5);
            float spec = 0.0;
            if (vis > 0.01) {
              float shiny = (ti == 14) ? 0.45 : (ti == 0 || ti == 1 || ti == 8) ? 0.22 : (ti == 4) ? 0.18 : 0.06;
              float power = (ti == 14) ? 48.0 : (ti == 0 || ti == 1 || ti == 8) ? 26.0 : 16.0;
              vec3 halfV = normalize(uSunDir + viewDir);
              spec = pow(max(dot(n, halfV), 0.0), power) * shiny * vis;
            }
            float rimBase = 1.0 - max(dot(n, viewDir), 0.0);
            float rim = rimBase * rimBase * rimBase * (ti == 14 ? 0.28 : 0.09) * ao;
            vec3 lampTerm = dot(uLamp, uLamp) > 0.0001 ? uLamp * lampLight(n, 0.0) : vec3(0.0);
            diffuseColor.rgb = diffuseColor.rgb * (vSky * ao + uSun * sun + lampTerm) + uSun * spec + vSky * rim;
          } else {
            diffuseColor.rgb *= 1.35;
          }`
          }
          diffuseColor.a = 1.0;` +
              (flash ? '\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uFlash);' : '')
          )
          .replace(
            '#include <fog_fragment>',
            `#ifdef USE_FOG
              float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
              float sDot = max(dot(-viewDir, uSunDir), 0.0);
              float sDot2 = sDot * sDot;
              float sunScatter = sDot2 * sDot2 * sDot2;
              vec3 scatterFog = mix(fogColor, fogColor + uSun * 0.35, sunScatter * 0.75);
              gl_FragColor.rgb = mix(gl_FragColor.rgb, scatterFog, fogFactor);
            #endif`
          )
    }
    material.customProgramCacheKey = () => `lit:${flash ? 1 : 0}:${model ? 1 : 0}:${foreground ? 1 : 0}`
    return material
  }
  const mat = lit(new MeshBasicMaterial({ vertexColors: true }))
  const matProp = lit(new MeshBasicMaterial({ vertexColors: true, map: propTex }), undefined, true)
  const foeFlash = { value: 0 }
  const matFoe = lit(new MeshBasicMaterial({ vertexColors: true, map: propTex }), foeFlash, true)
  const matHand = lit(new MeshBasicMaterial({ vertexColors: true, map: propTex, fog: false }), undefined, true, true)
  // Chocolate fundido con brillos especulares y fresnel líquido
  const matScroll = new MeshBasicMaterial({ vertexColors: true, map: stripes })
  matScroll.onBeforeCompile = (shader) => {
    shader.uniforms.uSun = light.uSun
    shader.uniforms.uSunDir = light.uSunDir
    shader.uniforms.uSky = light.uSky
    shader.vertexShader =
      'varying vec3 vLiqWorld;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvLiqWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      )
    shader.fragmentShader =
      'uniform vec3 uSun;\nuniform vec3 uSunDir;\nuniform vec3 uSky;\nvarying vec3 vLiqWorld;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 lv = normalize(cameraPosition - vLiqWorld);
        vec3 ln = normalize(vec3(sin(vLiqWorld.x * 3.0) * 0.06, 1.0, cos(vLiqWorld.z * 3.0) * 0.06));
        float lspec = pow(max(dot(ln, normalize(uSunDir + lv)), 0.0), 42.0) * 0.55;
        float lfres = pow(1.0 - max(dot(ln, lv), 0.0), 3.0) * 0.22;
        diffuseColor.rgb += uSun * lspec + uSky * lfres;`
      )
  }
  const props = buildProps()
  const skin = preview ? null : buildSkin()
  const matHeld = lit(new MeshBasicMaterial({ vertexColors: true, map: propTex }), undefined, true)
  const handCubeGeo = (() => {
    const cube = new Voxels(43)
    cube.box(-0.5, -0.5, -0.5, 1, 1, 1, 0xffffff)
    return cube.build()
  })()
  const stages = createStageLoader()
  const disposables: { dispose: () => void }[] = [
    shadowTarget,
    shadowTarget.depthTexture,
    blockArrayTex,
    propTex,
    stripes,
    mat,
    matProp,
    matFoe,
    matHand,
    matScroll,
    matHeld,
    handCubeGeo,
    ...Object.values(props),
    ...(skin ? Object.values(skin) : []),
  ]

  const fixed = <T extends Object3D>(obj: T, parent: Object3D = scene) => {
    obj.matrixAutoUpdate = false
    obj.updateMatrix()
    parent.add(obj)
    return obj
  }
  const moving = <T extends Object3D>(obj: T) => (scene.add(obj), obj)
  const castShadow = <T extends Object3D>(obj: T) => {
    obj.layers.enable(SHADOW_LAYER)
    return obj
  }

  // Mundo: la fábrica generada más los cambios guardados del jugador
  const built = builder ? await builder.world : null
  if (!built) {
    builder?.dispose()
    await yieldToMain()
  }
  const world = built?.world ?? generate()
  const hubBlocks = world.blocks
  const SPOT = world.spots
  const original = preview ? hubBlocks : hubBlocks.slice()
  const save = preview ? null : readSave()
  const edits = new Map<number, number>()
  if (save) {
    for (let i = 0; i < save.edits.length; i += 2) {
      const index = save.edits[i]
      const type = save.edits[i + 1]
      const valid = type === B.AIR || (BLOCKS[type] && !BLOCKS[type].fixed)
      if (!(index >= 0 && index < hubBlocks.length) || !valid || BLOCKS[original[index]]?.fixed) continue
      hubBlocks[index] = type
      edits.set(index, type)
    }
  }
  // Puertas y mesas del jugador: sus celdas van en edits y cada puerta guarda aparte hacia dónde mira
  const UP_CELL = 1 << 14
  const isDoor = (t: number) => t === B.DOOR || t === B.DOOR_OPEN
  const isFurniture = (t: number) => FURNITURE.includes(t)
  const MAX_DOORS = 96
  const MAX_FURNITURE = 64
  const playerDoors = new Map<number, { facing: number; hinge: number }>()
  // Muebles por celda con su orientación; los almacenes y la mesa del inicio vienen con el mundo
  const furniture = new Map<number, number>()
  const chests = new Map<number, Slot[]>()
  const validItem = (type: number) => !!BLOCKS[type] && !BLOCKS[type].fixed && type !== B.DOOR_OPEN
  const emptyChest = () => new Array<Slot>(BOX_SLOTS).fill(null)
  for (let i = 0; i + 1 < world.furniture.length; i += 2) {
    const index = world.furniture[i]
    if (hubBlocks[index] === original[index]) furniture.set(index, world.furniture[i + 1])
  }
  const savedFacing = new Map<number, number>()
  const savedFurniture = Array.isArray(save?.furniture) ? save.furniture : []
  for (let i = 0; i + 1 < savedFurniture.length; i += 2) {
    if (FACING[savedFurniture[i + 1]]) savedFacing.set(savedFurniture[i], savedFurniture[i + 1])
  }
  const savedDoors = Array.isArray(save?.doors) ? save.doors : []
  for (let i = 0; i + 2 < savedDoors.length; i += 3) {
    const [index, facing, hinge] = savedDoors.slice(i, i + 3)
    if (isDoor(hubBlocks[index]) && isDoor(hubBlocks[index + UP_CELL]) && FACING[facing]) {
      playerDoors.set(index, { facing, hinge: hinge ? 1 : 0 })
    }
  }
  for (const [index, type] of edits) {
    if (isFurniture(type)) {
      furniture.set(index, savedFacing.get(index) ?? 0)
      if (type === B.CHEST) chests.set(index, emptyChest())
    } else if (isDoor(type) && !playerDoors.has(index) && !playerDoors.has(index - UP_CELL)) {
      hubBlocks[index] = B.AIR
      if (original[index] === B.AIR) edits.delete(index)
      else edits.set(index, B.AIR)
    }
  }
  for (const entry of Array.isArray(save?.chests) ? save.chests : []) {
    const chest = Array.isArray(entry) ? chests.get(entry[0]) : undefined
    if (chest && Array.isArray(entry[1])) entry[1].slice(0, BOX_SLOTS).forEach((value, i) => (chest[i] = unpack(value, validItem)))
  }
  const doorLower = (index: number) =>
    playerDoors.has(index) ? index : playerDoors.has(index - UP_CELL) ? index - UP_CELL : -1
  // Cerrada, la hoja va pegada a la cara de quien la puso; abierta, al lado de la bisagra
  const doorSide = (index: number) => {
    const { facing, hinge } = playerDoors.get(index)!
    const [fx, fz] = FACING[facing]
    const sx = hinge ? -fz : fz
    const sz = hinge ? fx : -fx
    const open = hubBlocks[index] === B.DOOR_OPEN
    return { fx, fz, sx, sz, open, dx: open ? sx : -fx, dz: open ? sz : -fz }
  }
  const doorBox = (index: number) => {
    const { dx, dz } = doorSide(index)
    const x = index & 127
    const z = (index >> 7) & 127
    return [dx > 0 ? x + 1 - DOOR_T : x, dx < 0 ? x + DOOR_T : x + 1, dz > 0 ? z + 1 - DOOR_T : z, dz < 0 ? z + DOOR_T : z + 1]
  }
  // Rejilla activa: la fábrica o la fase que hay detrás de una puerta
  let blocks = hubBlocks
  // Fase en curso (declarada antes de buildPortals para evitar TDZ al arrancar con puertas abiertas)
  let stage: {
    def: StageDef
    run: StageRuntime
    hud: StageHud
    invuln: number
    // Segundos que faltan para que vuelva el escudo
    shield: number
    check: Vector3
    over: boolean
  } | null = null

  const get = (x: number, y: number, z: number) =>
    x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? B.AIR : blocks[at(x, y, z)]
  const isSolid = (t: number) => t !== B.AIR && t !== B.LIQUID
  const occ = (x: number, y: number, z: number) => (isOpaque(get(x, y, z)) ? 1 : 0)

  const color = new Color()

  // Luz de farolas, ventanas y guirnaldas por celdas, y un destello en cada cara a la vista
  const CELLS = hubBlocks.length
  const hubLightVol = new Uint8Array(CELLS)
  let stageLightVol: Uint8Array<ArrayBuffer> | undefined
  let lightVol = hubLightVol
  const lightTex = new Data3DTexture(lightVol, W, D, H)
  lightTex.format = RedFormat
  lightTex.magFilter = lightTex.minFilter = LinearFilter
  lightTex.unpackAlignment = 1
  light.uLightVol.value = lightTex
  disposables.push(lightTex)
  const glowTex = glowTexture()
  const glowMat = new PointsMaterial({
    map: glowTex,
    size: isMobile ? 2.8 : 3.4,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
  })
  const hubGlowGeo = new BufferGeometry()
  const hubGlows = new Points(hubGlowGeo, glowMat)
  hubGlows.frustumCulled = false
  hubGlows.renderOrder = 5
  fixed(hubGlows)
  const stageGlowGeo = new BufferGeometry()
  const stageGlows = new Points(stageGlowGeo, glowMat)
  stageGlows.frustumCulled = false
  stageGlows.renderOrder = 5
  stageGlows.visible = false
  fixed(stageGlows)
  let glowGeo = hubGlowGeo
  disposables.push(hubGlowGeo, stageGlowGeo, glowTex, glowMat)
  const GLOW_LIMIT = isMobile ? 1200 : 2400
  const hubGlowCells = new Set<number>()
  let hubGlowsIndexed = false
  const buildGlows = (x0 = 0, y0 = 0, z0 = 0, x1 = W - 1, y1 = H - 1, z1 = D - 1) => {
    const spots: number[] = []
    const tints: number[] = []
    const fullHub = blocks === hubBlocks && x0 === 0 && y0 === 0 && z0 === 0 && x1 === W - 1 && y1 === H - 1 && z1 === D - 1
    if (fullHub && hubGlowsIndexed) {
      for (const idx of hubGlowCells) {
        if (spots.length > GLOW_LIMIT) break
        const t = blocks[idx]
        if (!GLOW[t]) continue
        const x = idx & 127
        const z = (idx >> 7) & 127
        const y = idx >> 14
        const r = palette[t * 3] * 0.5
        const g = palette[t * 3 + 1] * 0.5
        const b = palette[t * 3 + 2] * 0.5
        for (let f = 0; f < 6; f++) {
          const n = FACES[f].n
          if (OPAQUE[get(x + n[0], y + n[1], z + n[2])]) continue
          spots.push(x + 0.5 + n[0] * 0.56, y + 0.5 + n[1] * 0.56, z + 0.5 + n[2] * 0.56)
          tints.push(r, g, b)
        }
      }
    } else {
      if (fullHub) hubGlowCells.clear()
      for (let y = y0; y <= y1; y++) {
        const yOff = y << 14
        for (let z = z0; z <= z1; z++) {
          const yzOff = yOff | (z << 7)
          for (let x = x0; x <= x1; x++) {
            const idx = yzOff | x
            const t = blocks[idx]
            if (!GLOW[t]) continue
            if (fullHub) hubGlowCells.add(idx)
            if (spots.length > GLOW_LIMIT) continue
            const r = palette[t * 3] * 0.5
            const g = palette[t * 3 + 1] * 0.5
            const b = palette[t * 3 + 2] * 0.5
            for (let f = 0; f < 6; f++) {
              const n = FACES[f].n
              if (OPAQUE[get(x + n[0], y + n[1], z + n[2])]) continue
              spots.push(x + 0.5 + n[0] * 0.56, y + 0.5 + n[1] * 0.56, z + 0.5 + n[2] * 0.56)
              tints.push(r, g, b)
            }
          }
        }
      }
      if (fullHub) hubGlowsIndexed = true
    }
    glowGeo.dispose()
    glowGeo.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
    glowGeo.setAttribute('color', new BufferAttribute(new Float32Array(tints), 3))
  }

  // Si el worker ya ha creado el terreno, no hace falta duplicar sus buffers hasta la primera edición.
  let lighting: ReturnType<typeof createLighting> | undefined
  const computeLight = (x0 = 0, y0 = 0, z0 = 0, x1 = W - 1, y1 = H - 1, z1 = D - 1) => {
    const fullHub = blocks === hubBlocks && x0 <= 0 && y0 <= 0 && z0 <= 0 && x1 >= W - 1 && y1 >= H - 1 && z1 >= D - 1
    if (fullHub) hubGlowCells.clear()
    lighting ??= createLighting()
    lighting(blocks, lightVol, fullHub ? hubGlowCells : null, x0, y0, z0, x1, y1, z1)
    if (fullHub) hubGlowsIndexed = true
    lightTex.needsUpdate = true
  }
  const levelAt = (x: number, y: number, z: number) =>
    x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? 0 : lightVol[x | (z << 7) | (y << 14)]

  const hubRoof = new Int8Array(W * D).fill(-1)
  let stageRoof: Int8Array<ArrayBuffer> | undefined
  let roof = hubRoof
  let hubTop = 0
  let top = 0
  const computeRoof = (x0 = 0, z0 = 0, x1 = W - 1, z1 = D - 1, yMax = H - 1) => {
    top = scanRoof(blocks, roof, top, x0, z0, x1, z1, yMax)
  }

  // Sombras proyectadas: un rayo por celda hacia el sol o la luna, con memoización en el recorrido DDA
  const sunDir = new Vector3(0, 1, 0)
  const hubSunDir = new Vector3(0, 1, 0)
  const hubSunVol = new Uint8Array(CELLS)
  let stageSunVol: Uint8Array<ArrayBuffer> | undefined
  let sunVol = hubSunVol
  const sunRays = createSunRays()
  const setSun = (dir: Vector3) => {
    sunDir.copy(dir)
    aimSunRays(sunRays, dir.x, dir.y, dir.z)
    sunVol.fill(0)
  }

  const toGeometry = (pos: number[], col: number[], uv: number[], idx: number[], colorSize: number) => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(col), colorSize))
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    geo.setIndex(new BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1))
    geo.computeBoundingSphere()
    return geo
  }

  // Solo se generan las caras a la vista, con greedy meshing, oclusión ambiental, sombra y luz por vértice
  const hubTerrain = fixed(new Group())
  const stageTerrain = fixed(new Group())
  stageTerrain.visible = false
  const hubChunks: (Mesh | null)[] = new Array(CHUNKS_COUNT).fill(null)
  const stageChunks: (Mesh | null)[] = new Array(CHUNKS_COUNT).fill(null)
  let chunks = hubChunks
  let terrainGroup = hubTerrain
  const pending = new Set<number>()
  const mark = (set: Set<number>, x0: number, z0: number, x1: number, z1: number) => {
    const cx1 = Math.min(CHUNKS_X - 1, Math.floor(x1 / CHUNK))
    const cz1 = Math.min(D / CHUNK - 1, Math.floor(z1 / CHUNK))
    for (let cz = Math.max(0, Math.floor(z0 / CHUNK)); cz <= cz1; cz++) {
      for (let cx = Math.max(0, Math.floor(x0 / CHUNK)); cx <= cx1; cx++) set.add(cx + cz * CHUNKS_X)
    }
  }
  // Con el sol muy bajo las sombras taparían todo: se limita su inclinación
  const aim = new Vector3()
  const aimSun = (body: Vector3) => {
    aim.copy(body)
    if (aim.y < SUN_MIN) {
      const k = Math.sqrt(1 - SUN_MIN * SUN_MIN) / Math.hypot(aim.x, aim.z)
      aim.set(aim.x * k, SUN_MIN, aim.z * k)
    }
    if (aim.dot(sunDir) > 0.9995) return
    setSun(aim)
    light.uSunDir.value.copy(sunDir)
    for (let ci = 0; ci < chunks.length; ci++) pending.add(ci)
  }
  let mesher: ReturnType<typeof createMesher> | undefined
  const chunkGeometry = (a: ChunkArrays) => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(a.position, 3))
    geo.setAttribute('color', new BufferAttribute(a.color, 4, true))
    geo.setAttribute('uv', new BufferAttribute(a.uv, 2))
    geo.setAttribute('normal', new BufferAttribute(a.normal, 3))
    geo.setAttribute('aOcc', new BufferAttribute(a.occ, 2, true))
    geo.setAttribute('aTile', new BufferAttribute(a.tile, 1))
    geo.setIndex(new BufferAttribute(a.index, 1))
    geo.computeBoundingSphere()
    return geo
  }
  const placeChunk = (ci: number, arrays: ChunkArrays | null) => {
    const old = chunks[ci]
    if (old) {
      terrainGroup.remove(old)
      old.geometry.dispose()
      chunks[ci] = null
    }
    if (arrays) chunks[ci] = castShadow(fixed(new Mesh(chunkGeometry(arrays), mat), terrainGroup))
  }
  const buildChunk = (ci: number) => {
    mesher ??= createMesher()
    placeChunk(ci, mesher({ blocks, roof, top, snowCaps: blocks === hubBlocks, sun: sunRays, sunVol }, ci))
  }

  // Chocolate fundido: una sola malla con la textura en movimiento (solo en la fábrica)
  let liquid: Mesh | null = null
  let liquidBounds: [number, number, number, number, number, number] | null = null
  const buildLiquid = () => {
    const pos: number[] = []
    const col: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    const r = palette[B.LIQUID * 3]
    const g = palette[B.LIQUID * 3 + 1]
    const b = palette[B.LIQUID * 3 + 2]
    const x0 = liquidBounds ? liquidBounds[0] : 0
    const y0 = liquidBounds ? liquidBounds[1] : 0
    const z0 = liquidBounds ? liquidBounds[2] : 0
    const x1 = liquidBounds ? liquidBounds[3] : W - 1
    const y1 = liquidBounds ? liquidBounds[4] : H - 1
    const z1 = liquidBounds ? liquidBounds[5] : D - 1
    let minX = W, minY = H, minZ = D, maxX = -1, maxY = -1, maxZ = -1
    for (let y = y0; y <= y1; y++) {
      const yOff = y << 14
      for (let z = z0; z <= z1; z++) {
        const yzOff = yOff | (z << 7)
        for (let x = x0; x <= x1; x++) {
          if (blocks[yzOff | x] !== B.LIQUID) continue
          if (!liquidBounds) {
            if (x < minX) minX = x
            if (x > maxX) maxX = x
            if (y < minY) minY = y
            if (y > maxY) maxY = y
            if (z < minZ) minZ = z
            if (z > maxZ) maxZ = z
          }
          const open = get(x, y + 1, z) === B.AIR
          const topY = open ? 0.88 : 1
          for (const face of FACES) {
            if (face.n[1] < 0) continue
            if (face.n[1] ? !open : get(x + face.n[0], y, z + face.n[2]) !== B.AIR) continue
            const base = pos.length / 3
            const shade = face.n[1] ? 1.25 : face.shade
            for (let k = 0; k < 4; k++) {
              const c = face.c[k]
              const cy = y + c[1] * topY
              pos.push(x + c[0], cy, z + c[2])
              col.push(r * shade, g * shade, b * shade)
              uv.push(QUAD_UV[k * 2], face.n[1] ? QUAD_UV[k * 2 + 1] * 0.5 : cy * 0.5)
            }
            idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
          }
        }
      }
    }
    if (!liquidBounds && maxX >= 0) liquidBounds = [minX, minY, minZ, maxX, maxY, maxZ]
    if (liquid) {
      hubTerrain.remove(liquid)
      liquid.geometry.dispose()
      liquid = null
    }
    if (pos.length) liquid = fixed(new Mesh(toGeometry(pos, col, uv, idx, 3), matScroll), hubTerrain)
  }

  const rebuildWorld = (
    bounds?: [number, number, number, number, number, number] | null,
    withLiquid = true,
    eagerCenter?: [number, number]
  ) => {
    pending.clear()
    if (bounds === null) {
      top = 0
      lightVol.fill(0)
      lightTex.needsUpdate = true
      roof.fill(-1)
      glowGeo.dispose()
      glowGeo.setAttribute('position', new BufferAttribute(new Float32Array(0), 3))
      glowGeo.setAttribute('color', new BufferAttribute(new Float32Array(0), 3))
      for (let ci = 0; ci < chunks.length; ci++) {
        const old = chunks[ci]
        if (old) {
          terrainGroup.remove(old)
          old.geometry.dispose()
          chunks[ci] = null
        }
      }
      return
    }
    if (bounds) {
      const [bx0, by0, bz0, bx1, by1, bz1] = bounds
      lightVol.fill(0)
      computeLight(
        Math.max(0, bx0 - LIGHT_MAX),
        Math.max(0, by0 - LIGHT_MAX),
        Math.max(0, bz0 - LIGHT_MAX),
        Math.min(W - 1, bx1 + LIGHT_MAX),
        Math.min(H - 1, by1 + LIGHT_MAX),
        Math.min(D - 1, bz1 + LIGHT_MAX)
      )
      buildGlows(bx0, by0, bz0, bx1, by1, bz1)
      top = 0
      roof.fill(-1)
      computeRoof(bx0, bz0, bx1, bz1, by1)
      sunVol.fill(0)
      const cx0 = Math.floor(bx0 / CHUNK)
      const cz0 = Math.floor(bz0 / CHUNK)
      const cx1 = Math.floor(bx1 / CHUNK)
      const cz1 = Math.floor(bz1 / CHUNK)
      for (let ci = 0; ci < chunks.length; ci++) {
        const cx = ci % CHUNKS_X
        const cz = Math.floor(ci / CHUNKS_X)
        if (cx >= cx0 && cx <= cx1 && cz >= cz0 && cz <= cz1) buildChunk(ci)
        else if (chunks[ci]) {
          terrainGroup.remove(chunks[ci]!)
          chunks[ci]!.geometry.dispose()
          chunks[ci] = null
        }
      }
      return
    }
    computeLight()
    buildGlows()
    top = 0
    computeRoof()
    hubTop = top
    sunVol.fill(0)
    if (eagerCenter) {
      // Construir primero los 4 chunks más cercanos al jugador y diferir el resto a la cola (1/frame)
      const [px, pz] = eagerCenter
      const order = Array.from({ length: chunks.length }, (_, ci) => ci).sort((a, b) => {
        const dax = ((a % CHUNKS_X) + 0.5) * CHUNK - px
        const daz = (Math.floor(a / CHUNKS_X) + 0.5) * CHUNK - pz
        const dbx = ((b % CHUNKS_X) + 0.5) * CHUNK - px
        const dbz = (Math.floor(b / CHUNKS_X) + 0.5) * CHUNK - pz
        return dax * dax + daz * daz - (dbx * dbx + dbz * dbz)
      })
      for (let i = 0; i < order.length; i++) {
        if (i < 4) buildChunk(order[i])
        else pending.add(order[i])
      }
    } else {
      for (let ci = 0; ci < chunks.length; ci++) buildChunk(ci)
    }
    if (withLiquid) buildLiquid()
  }

  // Cielo según la hora local: degradado, sol, luna con su fase real, estrellas y nubes
  const skyUniforms = {
    uZenith: { value: new Color() },
    uHorizon: { value: new Color() },
    uCloud: { value: new Color() },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uSunX: { value: new Vector3(1, 0, 0) },
    uSunY: { value: new Vector3(0, 0, 1) },
    uMoonDir: { value: new Vector3(0, 1, 0) },
    uMoonX: { value: new Vector3(1, 0, 0) },
    uMoonY: { value: new Vector3(0, 0, 1) },
    uNight: { value: 0 },
    uSun: { value: 0 },
    uPhase: { value: 0.5 },
    uTime: { value: 0 },
  }
  const skyGeo = new BoxGeometry(1, 1, 1)
  const skyMat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    depthFunc: LessEqualDepth,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uCloud;
      uniform vec3 uSunDir;
      uniform vec3 uSunX;
      uniform vec3 uSunY;
      uniform vec3 uMoonDir;
      uniform vec3 uMoonX;
      uniform vec3 uMoonY;
      uniform float uNight;
      uniform float uSun;
      uniform float uPhase;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.75, d.y));

        if (uNight > 0.001) {
          // Estrellas sobre una rejilla cúbica, para que no se deformen en el cénit
          if (d.y > 0.0) {
            vec3 a = abs(d);
            float m = max(a.x, max(a.y, a.z));
            vec2 face = a.y == m ? d.xz / m : (a.x == m ? d.zy / m : d.xy / m);
            vec2 cell = floor(face * 110.0) + (a.y == m ? 19.0 : (a.x == m ? 47.0 : 83.0)) * sign(d.x + d.y + d.z);
            float seed = hash(cell);
            float star = step(0.9935, seed) * (0.55 + 0.45 * sin(uTime * 1.7 + seed * 400.0));
            col += vec3(0.9, 0.95, 1.0) * star * (0.4 + fract(seed * 91.0)) * uNight * smoothstep(0.0, 0.2, d.y);

            // Aurora boreal suave en el cielo nocturno navideño
            if (d.y > 0.08 && d.y < 0.72) {
              float wave = sin(d.x * 4.5 + uTime * 0.22 + sin(d.z * 3.2 - uTime * 0.15) * 1.4);
              float band = exp(-pow((d.y - 0.34 - wave * 0.08) * 7.5, 2.0));
              float curtain = 0.5 + 0.5 * sin(d.x * 14.0 + d.z * 9.0 + uTime * 0.45);
              vec3 aurCol = mix(vec3(0.08, 0.78, 0.65), vec3(0.45, 0.24, 0.85), clamp((d.y - 0.22) * 3.2, 0.0, 1.0));
              col += aurCol * band * (0.35 + 0.65 * curtain) * uNight * 0.26;
            }
          }

          // Luna pixelada, con cráteres y la fase de hoy
          float md = dot(d, uMoonDir);
          if (md > 0.0) {
            col += vec3(0.5, 0.62, 1.0) * uNight * pow(md, 90.0) * 0.35;
            vec2 q = (floor(vec2(dot(d, uMoonX), dot(d, uMoonY)) / 0.075 * 9.0) + 0.5) / 9.0;
            if (dot(q, q) < 1.0) {
              float limb = cos(uPhase * 6.2831853) * sqrt(max(0.0, 1.0 - q.y * q.y));
              float lit = uPhase < 0.5 ? step(limb, q.x) : step(q.x, -limb);
              float crater = hash(q * 9.0) < 0.2 ? 0.8 : 1.0;
              col = mix(col, vec3(0.93, 0.95, 1.0) * crater * mix(0.2, 1.0, lit), uNight * mix(0.6, 1.0, lit));
            }
          }
        }

        // Sol cuadrado y pixelado con halo atmosférico
        if (uSun > 0.001) {
          float sd = dot(d, uSunDir);
          if (sd > 0.0) {
            col += vec3(1.0, 0.78, 0.45) * uSun * (pow(sd, 36.0) * 0.5 + pow(sd, 6.0) * 0.14);
            vec2 sq = (floor(vec2(dot(d, uSunX), dot(d, uSunY)) / 0.085 * 4.0) + 0.5) / 4.0;
            float sm = max(abs(sq.x), abs(sq.y));
            if (sm < 1.0) {
              vec3 sunCol = sm < 0.5 ? vec3(1.0, 0.99, 0.88) : (sm < 0.75 ? vec3(1.0, 0.9, 0.42) : vec3(1.0, 0.72, 0.2));
              col = mix(col, sunCol * 1.45, uSun * (sm < 0.75 ? 1.0 : 0.85));
            }
          }
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const skyDome = new Mesh(skyGeo, skyMat)
  skyDome.frustumCulled = false
  // Se pinta después de los bloques opacos para que el early-Z descarte el cielo tapado
  skyDome.renderOrder = 1
  fixed(skyDome)
  disposables.push(skyGeo, skyMat)

  // Nubes 3D estilo Minecraft (bloques con grosor, sombreado por cara y desplazamiento infinito en 1 draw call)
  const CLOUD_PERIOD = 192
  const clouds = (() => {
    const N = 24
    const CELL = CLOUD_PERIOD / N // 8 bloques por celda
    const THICK = 3.2
    const grid = new Uint8Array(N * N)
    const crand = mulberry32(2025)
    const stamp = (cx: number, cz: number, w: number, d: number) => {
      for (let dz = 0; dz < d; dz++) {
        const z = (((cz + dz) % N) + N) % N
        for (let dx = 0; dx < w; dx++) {
          const x = (((cx + dx) % N) + N) % N
          grid[z * N + x] = 1
        }
      }
    }
    // Grupos rectangulares cohesivos, como el mapa de nubes clásico de Minecraft
    for (let i = 0; i < 16; i++) {
      const cx = Math.floor(crand() * N)
      const cz = Math.floor(crand() * N)
      const w = 2 + Math.floor(crand() * 4)
      const d = 1 + Math.floor(crand() * 3)
      stamp(cx, cz, w, d)
      if (crand() < 0.75) {
        stamp(cx + Math.floor(crand() * w) - 1, cz + Math.floor(crand() * d) - 1, 1 + Math.floor(crand() * 3), 1 + Math.floor(crand() * 2))
      }
    }
    const atC = (x: number, z: number) => grid[((((z % N) + N) % N) * N) + (((x % N) + N) % N)]
    const pos: number[] = []
    const nrm: number[] = []
    const idx: number[] = []
    const quad = (
      x0: number, y0: number, z0: number,
      x1: number, y1: number, z1: number,
      x2: number, y2: number, z2: number,
      x3: number, y3: number, z3: number,
      nx: number, ny: number, nz: number
    ) => {
      const base = pos.length / 3
      pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3)
      nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz)
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    // Rejilla 2x2 (384x384) centrada en el origen para cubrir más allá del horizonte y envolver sin cortes
    const M = N * 2
    const off = -CLOUD_PERIOD
    const mask = new Uint8Array(M * M)
    for (let z = 0; z < M; z++) for (let x = 0; x < M; x++) mask[z * M + x] = atC(x, z)
    // Greedy meshing de caras superior (+Y) e inferior (-Y)
    for (let z = 0; z < M; z++) {
      for (let x = 0; x < M; ) {
        if (!mask[z * M + x]) {
          x++
          continue
        }
        let rw = 1
        while (x + rw < M && mask[z * M + x + rw]) rw++
        let rh = 1
        outer: while (z + rh < M) {
          for (let k = 0; k < rw; k++) if (!mask[(z + rh) * M + x + k]) break outer
          rh++
        }
        for (let dz = 0; dz < rh; dz++) mask.fill(0, (z + dz) * M + x, (z + dz) * M + x + rw)
        const x0 = off + x * CELL
        const x1 = x0 + rw * CELL
        const z0 = off + z * CELL
        const z1 = z0 + rh * CELL
        quad(x0, THICK, z1, x1, THICK, z1, x1, THICK, z0, x0, THICK, z0, 0, 1, 0)
        quad(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, 0, -1, 0)
        x += rw
      }
    }
    // Caras laterales solo en los bordes de cada nube
    for (let z = 0; z < M; z++) {
      for (let x = 0; x < M; x++) {
        if (!atC(x, z)) continue
        const x0 = off + x * CELL
        const x1 = x0 + CELL
        const z0 = off + z * CELL
        const z1 = z0 + CELL
        if (!atC(x + 1, z)) quad(x1, 0, z1, x1, 0, z0, x1, THICK, z0, x1, THICK, z1, 1, 0, 0)
        if (!atC(x - 1, z)) quad(x0, 0, z0, x0, 0, z1, x0, THICK, z1, x0, THICK, z0, -1, 0, 0)
        if (!atC(x, z + 1)) quad(x0, 0, z1, x1, 0, z1, x1, THICK, z1, x0, THICK, z1, 0, 0, 1)
        if (!atC(x, z - 1)) quad(x1, 0, z0, x0, 0, z0, x0, THICK, z0, x1, THICK, z0, 0, 0, -1)
      }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    geo.setAttribute('normal', new BufferAttribute(new Int8Array(nrm), 3))
    geo.setIndex(new BufferAttribute(new Uint16Array(idx), 1))
    const matCloud = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCloud: skyUniforms.uCloud,
        uSun: light.uSun,
        uSunDir: light.uSunDir,
        uHorizon: skyUniforms.uHorizon,
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vWorld;
        void main() {
          vN = normal;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uCloud;
        uniform vec3 uSun;
        uniform vec3 uSunDir;
        uniform vec3 uHorizon;
        varying vec3 vN;
        varying vec3 vWorld;
        void main() {
          // Sombreado direccional clásico de las nubes 3D de Minecraft
          float shade = vN.y > 0.5 ? 1.0 : (vN.y < -0.5 ? 0.72 : (abs(vN.z) > 0.5 ? 0.88 : 0.82));
          float sunEdge = max(dot(vN, uSunDir), 0.0) * 0.14;
          vec3 col = uCloud * shade + uSun * sunEdge;
          float dist = length(vWorld.xz - cameraPosition.xz);
          float fade = smoothstep(185.0, 75.0, dist);
          col = mix(uHorizon, col, smoothstep(185.0, 95.0, dist));
          gl_FragColor = vec4(col, 0.88 * fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new Mesh(geo, matCloud)
    mesh.position.set(64, 54, 64)
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    moving(mesh)
    disposables.push(geo, matCloud)
    return mesh
  })()

  const zenNight = new Color(0x020818)
  const zenDay = new Color(0x3586dd)
  const zenDusk = new Color(0x2c3a7a)
  const horNight = new Color(0x0b1f4f)
  const horDay = new Color(0xa9d4f5)
  const horDusk = new Color(0xf0935e)
  // Valores lineales. La nieve devuelve parte del sol y de noche la luna alumbra según su fase
  const skyNight = new Color(0.1, 0.13, 0.24)
  const skyDay = new Color(0.27, 0.32, 0.44)
  const skyDusk = new Color(0.3, 0.22, 0.3)
  const sunLow = new Color(1, 0.46, 0.2)
  const sunHigh = new Color(1, 0.93, 0.78)
  const moonTint = new Color(0.55, 0.68, 1)
  const cloudNight = new Color(0x1a2a5c)
  const cloudDay = new Color(0xffffff)
  const lampTint = new Color(1, 0.72, 0.38)
  // Cada fase tiene su propia hora del día
  let stageHour: number | null = null
  const updateSky = () => {
    const date = new Date()
    const hour = stageHour ?? opts.hour ?? date.getHours() + date.getMinutes() / 60
    const isDay = hour > SUNRISE && hour < SUNSET
    const arc = isDay
      ? (hour - SUNRISE) / (SUNSET - SUNRISE)
      : ((hour + 24 - SUNSET) % 24) / (24 - SUNSET + SUNRISE)
    const day = isDay ? Math.min(1, Math.sin(arc * Math.PI) * 2.5) : 0
    const dusk = Math.sin(day * Math.PI)
    const body = isDay ? skyUniforms.uSunDir.value : skyUniforms.uMoonDir.value
    body.set(Math.cos(arc * Math.PI) * 0.85, Math.sin(arc * Math.PI) * 0.62 + 0.12, -0.4).normalize()
    aimSun(body)
    skyUniforms.uSunX.value.crossVectors(UP, skyUniforms.uSunDir.value).normalize()
    skyUniforms.uSunY.value.crossVectors(skyUniforms.uSunDir.value, skyUniforms.uSunX.value)
    skyUniforms.uMoonX.value.crossVectors(UP, skyUniforms.uMoonDir.value).normalize()
    skyUniforms.uMoonY.value.crossVectors(skyUniforms.uMoonDir.value, skyUniforms.uMoonX.value)
    skyUniforms.uSun.value = isDay ? 1 : 0
    skyUniforms.uNight.value = 1 - day
    // Fase lunar real: días desde la luna nueva del 6 de enero de 2000
    skyUniforms.uPhase.value = ((((Date.now() / 86400000 - 10962.76) % 29.530589) + 29.530589) % 29.530589) / 29.530589
    skyUniforms.uZenith.value.copy(zenNight).lerp(zenDay, day).lerp(zenDusk, dusk * 0.5)
    skyUniforms.uHorizon.value.copy(horNight).lerp(horDay, day).lerp(horDusk, dusk * 0.8)
    skyUniforms.uCloud.value.copy(cloudNight).lerp(cloudDay, day).lerp(horDusk, dusk * 0.4)
    const height = isDay ? Math.sin(arc * Math.PI) : 0
    const full = 0.5 - 0.5 * Math.cos(skyUniforms.uPhase.value * Math.PI * 2)
    light.uSky.value.copy(skyNight).lerp(skyDay, day).lerp(skyDusk, dusk * 0.5)
    if (isDay) {
      const high = Math.min(1, Math.max(0, (height - 0.12) / 0.55))
      light.uSun.value.copy(sunLow).lerp(sunHigh, high * high * (3 - 2 * high)).multiplyScalar(0.95 * Math.min(1, height * 7))
    } else light.uSun.value.copy(moonTint).multiplyScalar(0.3 * (0.35 + 0.65 * full))
    light.uGround.value.copy(light.uSun.value).multiplyScalar(0.18).add(color.copy(light.uSky.value).multiplyScalar(0.35))
    ambient.value.copy(light.uSun.value).multiplyScalar(0.75).add(light.uSky.value)
    lampBase.copy(lampTint).multiplyScalar(1.25 - day * 1.0)
    lamp.value.copy(lampBase)
    glowMat.opacity = 0.95 - day * 0.65
    matScroll.color.copy(ambient.value)
    fog.color.copy(skyUniforms.uHorizon.value)
    renderer.setClearColor(fog.color)
  }
  updateSky()

  // Puertas: cada una con su estilo, su tamaño y una o dos hojas
  const slots = world.doors
  const byDay = new Map<number, number>(slots.map((slot, i) => [slot.day, i]))
  const doorAt = new Map<number, number>()
  const doorCells: number[][] = slots.map(() => [])
  slots.forEach((slot, i) => {
    const rx = slot.nz
    const rz = -slot.nx
    // El marco también cuenta al tocar, para no tener que atinar
    for (let k = -1; k <= slot.w; k++) {
      for (let dy = 0; dy <= slot.h; dy++) {
        const x = slot.x + rx * k
        const z = slot.z + rz * k
        doorAt.set(at(x, slot.y + dy, z), i)
        if (k < 0 || k === slot.w || dy === slot.h) continue
        doorAt.set(at(x - slot.nx, slot.y + dy, z - slot.nz), i)
        doorCells[i].push(at(x, slot.y + dy, z))
      }
    }
  })
  const isOpen = (day: number) => states[day] === 'opened' || states[day] === 'done'
  // Una puerta abierta deja pasar: detrás está el portal a su fase
  const syncDoorCell = (i: number) => {
    const type = isOpen(slots[i].day) ? B.AIR : B.DOOR_CELL
    for (const cell of doorCells[i]) hubBlocks[cell] = type
  }
  // Todas las hojas de las puertas en un único BatchedMesh; cada puerta tiene su color y su tamaño
  const leafGeos = slots.map((slot) => Array.from({ length: slot.leaves }, (_, n) => buildLeaf(slot, n === 1)))
  const allLeaves = leafGeos.flat()
  const doorBatch = castShadow(fixed(new BatchedMesh(
    allLeaves.length,
    allLeaves.reduce((sum, geo) => sum + geo.attributes.position.count, 0),
    allLeaves.reduce((sum, geo) => sum + geo.index!.count, 0),
    matProp
  )))
  doorBatch.frustumCulled = false
  doorBatch.perObjectFrustumCulled = true
  doorBatch.sortObjects = false
  const doorLeaves: { index: number; mirror: boolean }[][] = slots.map(() => [])
  slots.forEach((_slot, i) => {
    for (let n = 0; n < leafGeos[i].length; n++) {
      const geoId = doorBatch.addGeometry(leafGeos[i][n])
      leafGeos[i][n].dispose()
      doorLeaves[i].push({ index: doorBatch.addInstance(geoId), mirror: n === 1 })
    }
  })
  const doorAngle = new Float32Array(slots.length)
  const doorGoal = new Float32Array(slots.length)
  const doorRattle = new Float32Array(slots.length)
  const m4 = new Matrix4()
  const q = new Quaternion()
  const p = new Vector3()
  const one = new Vector3(1, 1, 1)
  const scale = new Vector3()

  const writeDoor = (i: number) => {
    const slot = slots[i]
    for (const { index, mirror } of doorLeaves[i]) {
      // La bisagra va en la jamba izquierda; la de la hoja espejo, en la derecha
      const side = mirror ? slot.w - 0.5 : -0.5
      const hx = slot.x + 0.5 + slot.nz * side + slot.nx * 0.37
      const hz = slot.z + 0.5 - slot.nx * side + slot.nz * 0.37
      q.setFromAxisAngle(UP, slot.angle + (mirror ? -doorAngle[i] : doorAngle[i]))
      doorBatch.setMatrixAt(index, m4.compose(p.set(hx, slot.y, hz), q, one))
    }
  }

  // Pórticos de las puertas, adornos de la isla y bombillas que titilan cada una a su ritmo
  if (!built) await yieldToMain()
  const scenery = built?.scenery ?? buildScenery({ ...world, blocks: original }, lowEnd)
  const porchBulbs = unpackGeometry(scenery.porchBulbs)
  const decorBulbs = unpackGeometry(scenery.decorBulbs)
  const vertices = scenery.sectors.reduce((n, sector) => n + sector.position.length / 3, 0)
  const decor = castShadow(fixed(new BatchedMesh(scenery.sectors.length, vertices, vertices * 1.5, matProp)))
  decor.frustumCulled = false
  decor.perObjectFrustumCulled = true
  decor.sortObjects = false
  const maxVertices = Math.max(...scenery.sectors.map(sector => sector.position.length / 3))
  const indices = Voxels.quadIndices(maxVertices)
  for (const { position, normal, color, uv } of scenery.sectors) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(position, 3))
    geo.setAttribute('normal', new BufferAttribute(normal, 3))
    geo.setAttribute('color', new BufferAttribute(color, 4))
    geo.setAttribute('uv', new BufferAttribute(uv, 2))
    geo.setIndex(new BufferAttribute(indices.subarray(0, position.length / 2), 1))
    decor.addInstance(decor.addGeometry(geo))
    geo.dispose()
  }
  // BatchedMesh copia los bits a Uint16. Expón el mismo buffer como half-float
  // para que WebGL interprete también el brillo (>1) y las UV negativas.
  for (const key of ['color', 'uv']) {
    const attr = decor.geometry.getAttribute(key)
    decor.geometry.setAttribute(key, new Float16BufferAttribute(attr.array.buffer as ArrayBuffer, attr.itemSize))
  }
  const bulbMat = new ShaderMaterial({
    uniforms: {
      uTime: skyUniforms.uTime,
      uFog: { value: fog.color },
      uTwinkle: { value: reducedMotion ? 0 : 1 },
    },
    vertexShader: `
      attribute vec4 color;
      varying vec3 vColor;
      varying float vPhase;
      varying float vDepth;
      void main() {
        vColor = color.rgb;
        vPhase = color.a;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uTwinkle;
      uniform vec3 uFog;
      varying vec3 vColor;
      varying float vPhase;
      varying float vDepth;
      void main() {
        float tw = mix(0.8, 0.5 + 0.5 * sin(uTime * 2.4 + vPhase * 6.2832), uTwinkle);
        vec3 col = vColor * (0.7 + tw * 0.9);
        gl_FragColor = vec4(mix(col, uFog, smoothstep(${HUB_FOG[0]}.0, ${HUB_FOG[1]}.0, vDepth) * 0.85), 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const bulbs = fixed(new Group())
  bulbs.add(new Mesh(twinklePhases(porchBulbs), bulbMat), new Mesh(twinklePhases(decorBulbs), bulbMat))
  for (const mesh of bulbs.children) {
    mesh.matrixAutoUpdate = false
    mesh.updateMatrix()
  }
  disposables.push(decor, porchBulbs, decorBulbs, bulbMat)

  // Portales: un remolino pixelado en el hueco de cada puerta abierta
  const portalGeo = new BufferGeometry()
  const portalMat = new ShaderMaterial({
    uniforms: { uTime: skyUniforms.uTime },
    vertexShader: `
      attribute float aDone;
      varying vec2 vUv;
      varying float vDone;
      void main() {
        vUv = uv;
        vDone = aDone;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vDone;
      void main() {
        vec2 p = (floor(vUv * vec2(16.0, 32.0)) + 0.5) / vec2(16.0, 32.0) - 0.5;
        p.y *= 2.0;
        float r = length(p);
        float swirl = sin(atan(p.y, p.x) * 3.0 + r * 9.0 - uTime * 3.0);
        vec3 a = mix(vec3(0.36, 0.18, 0.63), vec3(0.13, 0.78, 0.69), vDone);
        vec3 b = mix(vec3(0.97, 0.69, 0.2), vec3(1.0, 0.95, 0.77), vDone);
        vec3 col = mix(a, b, step(0.0, swirl)) * (0.95 - r * 0.6);
        gl_FragColor = vec4(col + step(0.92, fract(sin(dot(floor(vUv * 16.0), vec2(12.9, 78.2)) + floor(uTime * 6.0)) * 43758.5)) * 0.25, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const portals = new Mesh(portalGeo, portalMat)
  fixed(portals)
  disposables.push(portalGeo, portalMat)
  // Un quad fijo por puerta. Solo cambian los índices visibles y el estado.
  const portalPos = new Float32Array(slots.length * 12)
  const portalUv = new Float32Array(slots.length * 8)
  const portalDone = new BufferAttribute(new Float32Array(slots.length * 4), 1)
  const portalIndex = new BufferAttribute(new Uint16Array(slots.length * 6), 1)
  slots.forEach((slot, i) => {
    const cx = slot.cx - slot.nx * 0.47
    const cz = slot.cz - slot.nz * 0.47
    const rx = (slot.nz * slot.w) / 2
    const rz = (-slot.nx * slot.w) / 2
    const top = slot.y + slot.h
    portalPos.set([cx - rx, slot.y, cz - rz, cx + rx, slot.y, cz + rz, cx + rx, top, cz + rz, cx - rx, top, cz - rz], i * 12)
    portalUv.set(QUAD_UV, i * 8)
  })
  portalGeo.setAttribute('position', new BufferAttribute(portalPos, 3))
  portalGeo.setAttribute('uv', new BufferAttribute(portalUv, 2))
  portalGeo.setAttribute('aDone', portalDone)
  portalGeo.setIndex(portalIndex)
  const buildPortals = () => {
    const idx = portalIndex.array
    let count = 0
    for (let i = 0; i < slots.length; i++) {
      const day = slots[i].day
      if (!isOpen(day)) continue
      const base = i * 4
      portalDone.array.fill(states[day] === 'done' ? 1 : 0, base, base + 4)
      idx[count++] = base
      idx[count++] = base + 1
      idx[count++] = base + 2
      idx[count++] = base
      idx[count++] = base + 2
      idx[count++] = base + 3
    }
    portalIndex.needsUpdate = portalDone.needsUpdate = true
    portalGeo.setDrawRange(0, count)
    portals.visible = count > 0 && !stage
  }

  // Haz de luz vertical sobre la siguiente puerta pendiente de completar para guiar al jugador
  const beaconGeo = (() => {
    const segs = 12
    const height = 56
    const pos: number[] = []
    const norm: number[] = []
    const uv: number[] = []
    const core: number[] = []
    const idx: number[] = []
    const addCone = (rBot: number, rTop: number, isCore: number) => {
      const base = pos.length / 3
      for (let i = 0; i <= segs; i++) {
        const u = i / segs
        const a = u * Math.PI * 2
        const c = Math.cos(a)
        const s = Math.sin(a)
        pos.push(c * rBot, 0, s * rBot, c * rTop, height, s * rTop)
        norm.push(c, 0, s, c, 0, s)
        uv.push(u, 0, u, 1)
        core.push(isCore, isCore)
      }
      for (let i = 0; i < segs; i++) {
        const k = base + i * 2
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
    addCone(0.38, 0.52, 1)
    addCone(1.2, 1.85, 0)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(norm), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.setAttribute('aCore', new BufferAttribute(new Float32Array(core), 1))
    g.setIndex(idx)
    return g
  })()
  const beaconMat = new ShaderMaterial({
    uniforms: { uTime: skyUniforms.uTime, uMove: { value: reducedMotion ? 0 : 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: `
      attribute float aCore;
      varying vec2 vUv;
      varying float vCore;
      varying float vRim;
      void main() {
        vUv = uv;
        vCore = aCore;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mvPos.xyz);
        vRim = abs(dot(n, viewDir));
        gl_Position = projectionMatrix * mvPos;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uMove;
      varying vec2 vUv;
      varying float vCore;
      varying float vRim;
      void main() {
        float t = uTime * uMove;
        float edge = pow(vRim, mix(1.7, 1.1, vCore));
        float baseFade = smoothstep(0.0, 0.035, vUv.y);
        float topFade = pow(1.0 - vUv.y, mix(1.45, 1.25, vCore));
        float pulse = 0.88 + 0.12 * sin(t * 2.2);
        float bands = 0.84 + 0.16 * sin(vUv.y * 28.0 - t * 3.5);
        float alpha = edge * baseFade * topFade * pulse * bands * mix(0.24, 0.5, vCore);
        vec3 col = mix(vec3(0.98, 0.70, 0.22), vec3(1.0, 0.95, 0.76), vCore * 0.85 + (1.0 - vUv.y) * 0.15);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  })
  const beacon = new Mesh(beaconGeo, beaconMat)
  beacon.frustumCulled = false
  beacon.renderOrder = 2
  beacon.visible = false
  scene.add(beacon)
  disposables.push(beaconGeo, beaconMat)
  let hasBeacon = false
  const updateBeacon = () => {
    let target: DoorSlot | null = null
    if (!preview) {
      for (const slot of slots) {
        const st = states[slot.day] ?? 'locked'
        if (st === 'locked' || st === 'done') continue
        if (!target || slot.day < target.day) target = slot
      }
    }
    hasBeacon = target !== null
    if (target) {
      beacon.position.set(target.cx + target.nx * 0.65, target.y, target.cz + target.nz * 0.65)
    }
    beacon.visible = hasBeacon && !stage
  }

  // Medallones con el número de cada puerta, todos en una sola malla. El de hoy late y lanza destellos
  const BADGES = slots.length
  const numGeo = new BufferGeometry()
  const nPos = new Float32Array(BADGES * 4 * 3)
  const nUv = new Float32Array(BADGES * 4 * 3)
  const nPulse = new Float32Array(BADGES * 4)
  const nIdx = new Uint16Array(BADGES * 6)
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1]
  slots.forEach((slot, i) => {
    const { c, u, v } = slot.signs[0]
    const d = slot.day - 1
    for (let k = 0; k < 4; k++) {
      const a = corners[k * 2]
      const b = corners[k * 2 + 1]
      nPos.set([c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b], (i * 4 + k) * 3)
      nUv.set([a > 0 ? 1 : 0, b > 0 ? 0 : 1, d], (i * 4 + k) * 3)
    }
    nIdx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
  })
  numGeo.setAttribute('position', new BufferAttribute(nPos, 3))
  numGeo.setAttribute('aBadge', new BufferAttribute(nUv, 3))
  numGeo.setAttribute('aPulse', new BufferAttribute(nPulse, 1))
  numGeo.setIndex(new BufferAttribute(nIdx, 1))
  let disposed = false
  await yieldToMain()
  const { tex: atlas, paintDay } = badgeAtlas(states)
  const numMat = new ShaderMaterial({
    uniforms: {
      uMap: { value: atlas },
      uTime: skyUniforms.uTime,
      uFog: { value: fog.color },
      uAmbient: ambient,
      uMotion: { value: reducedMotion ? 0 : 1 },
    },
    vertexShader: `
      attribute vec3 aBadge;
      attribute float aPulse;
      varying vec3 vUv;
      varying float vPulse;
      varying float vDepth;
      void main() {
        vUv = aBadge;
        vPulse = aPulse;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform highp sampler2DArray uMap;
      uniform float uTime;
      uniform float uMotion;
      uniform vec3 uFog;
      uniform vec3 uAmbient;
      varying vec3 vUv;
      varying float vPulse;
      varying float vDepth;
      void main() {
        vec4 c = texture(uMap, vUv);
        if (c.a < 0.5) discard;
        // De noche el medallón sigue encendido; el de hoy late y lo cruza un brillo
        vec2 cell = vec2(vUv.x, 1.0 - vUv.y);
        float sweep = fract(uTime * 0.32) * 2.6 - 0.8;
        float shine = (1.0 - smoothstep(0.0, 0.07, abs(cell.x + cell.y - sweep * 2.0))) * vPulse * uMotion;
        vec3 col = c.rgb * mix(uAmbient, vec3(1.0), 0.75) * (1.0 + vPulse * uMotion * (0.18 + 0.18 * sin(uTime * 4.0)));
        col += shine * 0.55;
        gl_FragColor = vec4(mix(col, uFog, smoothstep(${HUB_FOG[0]}.0, ${HUB_FOG[1]}.0, vDepth) * 0.85), 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const numbers = new Mesh(numGeo, numMat)
  numbers.frustumCulled = false
  fixed(numbers)
  disposables.push(numGeo, numMat, atlas)

  const paintDoor = (i: number) => {
    const state = states[slots[i].day] ?? 'locked'
    color.set(TINTS[state])
    for (const { index } of doorLeaves[i]) doorBatch.setColorAt(index, color)
    for (let k = 0; k < 4; k++) nPulse[i * 4 + k] = state === 'today' ? 1 : 0
    numGeo.attributes.aPulse.needsUpdate = true
  }
  slots.forEach((slot, i) => {
    doorAngle[i] = doorGoal[i] = isOpen(slot.day) ? OPEN_ANGLE : 0
    syncDoorCell(i)
    writeDoor(i)
    paintDoor(i)
  })
  buildPortals()
  updateBeacon()
  const bootX = save?.p?.length === 5 && save.p.every(Number.isFinite) ? save.p[0] : world.spawn.x
  const bootZ = save?.p?.length === 5 && save.p.every(Number.isFinite) ? save.p[2] : world.spawn.z
  const terrain = built && builder ? await builder.terrain(hubBlocks, [sunDir.x, sunDir.y, sunDir.z]) : null
  if (!terrain || lite) builder?.dispose()
  if (terrain) {
    pending.clear()
    lightVol.set(terrain.lightVol)
    lightTex.needsUpdate = true
    buildGlows()
    roof.set(terrain.roof)
    top = hubTop = terrain.top
    sunVol.set(terrain.sunVol)
    terrain.chunks.forEach((arrays, ci) => placeChunk(ci, arrays))
  } else {
    await yieldToMain()
    rebuildWorld(undefined, false, [bootX, bootZ])
  }
  hubSunDir.copy(sunDir)
  await yieldToMain()
  buildLiquid()
  await yieldToMain()

  // Todos los objetos móviles de la fábrica (regalos, monedas, reliquias, avión, Ibai y dragón) en 1 solo BatchedMesh
  const GIFTS = 12
  const propGeos = [props.gift, props.ribbon, props.coin, props.relic, props.plane, props.ibai, props.dragon]
  const propMaxInst = GIFTS * 2 + world.coins.length + world.relics.length + 3
  const propVerts = propGeos.reduce((s, g) => s + g.attributes.position.count, 0)
  const propIndices = propGeos.reduce((s, g) => s + g.index!.count, 0)
  const propBatch = castShadow(fixed(new BatchedMesh(propMaxInst, propVerts, propIndices, matProp)))
  propBatch.frustumCulled = false
  propBatch.perObjectFrustumCulled = true
  propBatch.sortObjects = false
  const gGift = propBatch.addGeometry(props.gift)
  const gRibbon = propBatch.addGeometry(props.ribbon)
  const gCoin = propBatch.addGeometry(props.coin)
  const gRelic = propBatch.addGeometry(props.relic)
  const gPlane = propBatch.addGeometry(props.plane)
  const gIbai = propBatch.addGeometry(props.ibai)
  const gDragon = propBatch.addGeometry(props.dragon)
  const giftBodyIds = Array.from({ length: GIFTS }, () => propBatch.addInstance(gGift))
  const giftRibbonIds = Array.from({ length: GIFTS }, () => propBatch.addInstance(gRibbon))
  const giftPalette = [
    [0xf2e6c9, 0xc8323c],
    [0xb4317a, 0xf8b132],
    [0x21c7b0, 0xffffff],
    [0xc8323c, 0xf8b132],
    [0x1c7a45, 0xc8323c],
    [0x4b2a8a, 0x21c7b0],
  ]
  const paintGifts = (golden: boolean) => {
    for (let i = 0; i < GIFTS; i++) {
      const [body, bow] = giftPalette[i % giftPalette.length]
      propBatch.setColorAt(giftBodyIds[i], color.set(golden ? 0xf8b132 : body))
      propBatch.setColorAt(giftRibbonIds[i], color.set(golden ? 0xfff2c4 : bow))
    }
  }
  paintGifts(false)

  // Monedas de chocolate y reliquias
  const coinTaken = world.coins.map((_, i) => save?.coins.includes(i) ?? false)
  const coinIds = world.coins.map((_, i) => {
    const id = propBatch.addInstance(gCoin)
    propBatch.setColorAt(id, color.set(0xffffff))
    if (coinTaken[i]) propBatch.setVisibleAt(id, false)
    return id
  })
  const coinCount = () => coinTaken.filter(Boolean).length

  const relicTaken = world.relics.map((_, i) => opts.relics.includes(i))
  const relicIds = world.relics.map((_, i) => {
    const id = propBatch.addInstance(gRelic)
    propBatch.setColorAt(id, color.set(0xffffff))
    if (relicTaken[i]) propBatch.setVisibleAt(id, false)
    return id
  })

  const planeId = propBatch.addInstance(gPlane)
  const ibaiId = propBatch.addInstance(gIbai)
  const dragonId = propBatch.addInstance(gDragon)
  color.set(0xffffff)
  propBatch.setColorAt(planeId, color)
  propBatch.setColorAt(ibaiId, color)
  propBatch.setColorAt(dragonId, color)
  const planePos = new Vector3(SPOT.center[0] + 30, 43, SPOT.center[2])
  const plane = { position: planePos }
  let ibaiScale = 1.7
  const q2 = new Quaternion()

  // La figura de chocolate de cada casilla flota sobre su puerta; la de hoy da vueltas
  const figures = fixed(new Group())
  const figureSpots: { x: number; y: number; z: number }[] = []
  const blockedAt = (x: number, y: number, z: number) => {
    x = Math.floor(x)
    y = Math.floor(y)
    z = Math.floor(z)
    return x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D && isSolid(original[at(x, y, z)])
  }
  const figureIds: (number | undefined)[] = []
  let figureBatch: BatchedMesh | null = null
  let figuresPlaced = false
  const placeFigure = (i: number) => {
    const id = figureIds[i]
    if (id === undefined || !figureBatch) return
    const f = figureSpots[i]
    const spin = reducedMotion ? 0 : states[slots[i].day] === 'today' ? time * 1.3 : Math.sin(time * 0.7 + i * 1.3) * 0.45
    q.setFromAxisAngle(UP, slots[i].angle + spin)
    p.set(f.x, f.y + (reducedMotion ? 0 : Math.sin(time * 1.4 + i) * 0.1), f.z)
    figureBatch.setMatrixAt(id, m4.compose(p, q, one))
  }
  const figureAbort = new AbortController()
  const loadFigures = async () => {
    const rows = preview ? 20 : lowEnd ? 24 : 32
    const response = await fetch(preview ? previewRelief : lowEnd ? mobileRelief : fullRelief, { signal: figureAbort.signal })
    if (!response.ok || disposed) return
    const data = new Uint8Array(await response.arrayBuffer())
    const packed = await builder?.figures(data, rows)
    if (disposed) return
    const geos: BufferGeometry[] = []
    if (packed) {
      for (const geo of packed) geos.push(unpackGeometry(geo))
    } else {
      for (const geo of buildFigures(data, rows)) {
        geos.push(geo)
        await yieldToMain()
        if (disposed) return
      }
    }
    const verts = geos.reduce((sum, geo) => sum + geo.attributes.position.count, 0)
    const indices = geos.reduce((sum, geo) => sum + geo.index!.count, 0)
    const batch = castShadow(fixed(new BatchedMesh(geos.length, verts, indices, matProp), figures))
    batch.frustumCulled = false
    slots.forEach((slot, i) => {
      const geo = geos[slot.day - 1]
      if (!geo) return
      figureSpots[i] = figureAnchor(slots[i], geo, blockedAt)
      figureIds[i] = batch.addInstance(batch.addGeometry(geo))
      geo.dispose()
    })
    figureBatch = batch
  }
  if (!lite) void loadFigures()
    .catch(error => { if (!disposed) console.warn('No se pudieron cargar las chocolatinas', error) })
    .finally(() => builder?.dispose())

  const peers = skin
    ? createPeersRenderer({ skin, matProp, castShadow, reducedMotion: opts.reducedMotion })
    : {
        group: new Group(),
        syncPeers() {},
        triggerEmote() {},
        update() {},
        occupied: () => false,
        dispose() {},
      }
  if (skin) scene.add(peers.group)
  // Secretos que se mueven: Galletín recorre la aldea a saltos, un yeti vive en el iglú y un streamer en el zulo subterráneo
  const eggGeos = [buildGalletin(), buildYeti(), buildSanta(), buildZuloStreamer(), buildSouthStreamer(), buildCounterStreamer()]
  const galletin = castShadow(moving(new Group()))
  galletin.add(castShadow(new Mesh(eggGeos[0], matProp)))
  galletin.children[0].position.y = -0.55
  const yeti = castShadow(moving(new Group()))
  yeti.add(castShadow(new Mesh(eggGeos[1], matProp)))
  yeti.position.set(SPOT.yeti[0], SPOT.yeti[1], SPOT.yeti[2])
  const makeStreamer = (geo: BufferGeometry, spot: readonly [number, number, number]) => {
    const group = castShadow(moving(new Group()))
    group.add(castShadow(new Mesh(geo, matProp)))
    group.position.set(spot[0], spot[1], spot[2])
    group.rotation.y = Math.PI
    return group
  }
  const streamers: { id: SecretId; group: Group; spot: readonly [number, number, number]; burstRgb: [number, number, number] }[] = [
    { id: 'zulo', group: makeStreamer(eggGeos[3], SPOT.zulo), spot: SPOT.zulo, burstRgb: [0.6, 0.36, 0.9] },
    { id: 'cuarto', group: makeStreamer(eggGeos[4], SPOT.cuarto), spot: SPOT.cuarto, burstRgb: [0.22, 0.84, 0.49] },
    { id: 'contador', group: makeStreamer(eggGeos[5], SPOT.contador), spot: SPOT.contador, burstRgb: [0.95, 0.32, 0.24] },
  ]
  // Mundial de Desayunos: Ibai hace de jurado en su isla y levanta un 10 a quien llega
  const judge = castShadow(moving(new Group()))
  judge.add(castShadow(new Mesh(buildJudge(), matProp)))
  judge.position.set(SPOT.judge[0], SPOT.judge[1], SPOT.judge[2])
  const breakfast = new Mesh(buildBreakfast(), matProp)
  breakfast.position.set(SPOT.table[0], SPOT.table[1], SPOT.table[2])
  castShadow(fixed(breakfast))
  // Papá Noel junto a la próxima puerta en abrirse, con bocadillo 3D de cuenta atrás
  const santa = castShadow(moving(new Group()))
  const santaBody = castShadow(new Mesh(eggGeos[2], matProp))
  santa.add(santaBody)
  const santaCanvas = document.createElement('canvas')
  santaCanvas.width = 512
  santaCanvas.height = 144
  const santaCtx = santaCanvas.getContext('2d')!
  const santaTex = new CanvasTexture(santaCanvas)
  santaTex.colorSpace = SRGBColorSpace
  santaTex.magFilter = NearestFilter
  santaTex.minFilter = NearestFilter
  const santaBubbleMat = new SpriteMaterial({ map: santaTex, transparent: true, depthWrite: false })
  const santaBubble = new Sprite(santaBubbleMat)
  santaBubble.layers.disable(SHADOW_LAYER)
  const SANTA_BUBBLE_W = 3.55
  const SANTA_BUBBLE_H = (SANTA_BUBBLE_W * santaCanvas.height) / santaCanvas.width
  santaBubble.position.set(0, 2.54, 0)
  santaBubble.scale.set(SANTA_BUBBLE_W, SANTA_BUBBLE_H, 1)
  santaBubble.renderOrder = 5
  santa.add(santaBubble)
  santa.visible = false
  disposables.push(...eggGeos, santaTex, santaBubbleMat)

  let santaDay = 0
  let santaUnlockAt = 0
  let santaBaseYaw = 0
  let santaTalkTimer = 0
  let santaCooldown = 0
  let santaLastDay = -1
  let santaLastSec = -1
  let santaFontReady = false
  const santaBase = new Vector3(0, -100, 0)
  const santaTapPos = new Vector3(0, -100, 0)

  const formatSantaTime = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000))
    const d = Math.floor(s / 86400)
    const h = Math.floor((s % 86400) / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = s % 60
    const clock = [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':')
    return d > 0 ? `${d}d ${clock}` : clock
  }
  const paintSantaBubble = (day: number, ms: number) => {
    const sec = ms > 0 ? Math.ceil(ms / 1000) : 0
    const fontLoaded = document.fonts?.check('16px "Pixel"') ?? true
    if (day === santaLastDay && sec === santaLastSec && fontLoaded === santaFontReady) return
    santaLastDay = day
    santaLastSec = sec
    santaFontReady = fontLoaded

    const w = santaCanvas.width
    const h = santaCanvas.height
    const cx = w / 2
    santaCtx.clearRect(0, 0, w, h)
    santaCtx.imageSmoothingEnabled = false

    const font = '16px "Pixel", monospace'
    santaCtx.font = font
    const title = `¡Jo, jo, jo! Puerta ${day}`
    const prefix = 'Abre en '
    const clock = ms > 0 ? formatSantaTime(ms) : ''
    const readyText = '¡Ya casi se abre!'
    const titleW = Math.ceil(santaCtx.measureText(title).width)
    const prefixW = ms > 0 ? santaCtx.measureText(prefix).width : 0
    const clockW = ms > 0 ? santaCtx.measureText(clock).width : 0
    const subW = Math.ceil(ms > 0 ? prefixW + clockW : santaCtx.measureText(readyText).width)

    const maxBw = w - 24
    const bw = Math.min(maxBw, Math.max(360, Math.ceil((Math.max(titleW, subW + 32) + 56) / 8) * 8))
    const bh = 104
    const bx = (w - bw) / 2
    const by = 8

    // Bocadillo pixel-art festivo con esquinas biseladas y rabillo apuntando a Papá Noel
    santaCtx.fillStyle = '#06143a'
    santaCtx.fillRect(bx + 4, by, bw - 8, bh)
    santaCtx.fillRect(bx, by + 4, bw, bh - 8)

    // Cuerpo crema con sombreado inferior suave
    santaCtx.fillStyle = '#fff7e6'
    santaCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8)
    santaCtx.fillStyle = '#efe0c2'
    santaCtx.fillRect(bx + 4, by + bh - 12, bw - 8, 8)

    // Cenefa superior navideña (rojo Papá Noel + remate dorado)
    santaCtx.fillStyle = '#c8323c'
    santaCtx.fillRect(bx + 4, by + 4, bw - 8, 8)
    santaCtx.fillStyle = '#f8b132'
    santaCtx.fillRect(bx + 4, by + 12, bw - 8, 4)

    // Rabillo inferior centrado (alineado a rejilla de 4 px)
    santaCtx.fillStyle = '#efe0c2'
    santaCtx.fillRect(cx - 8, by + bh - 4, 16, 8)
    santaCtx.fillStyle = '#fff7e6'
    santaCtx.fillRect(cx - 4, by + bh + 4, 8, 8)
    santaCtx.fillStyle = '#06143a'
    santaCtx.fillRect(cx - 12, by + bh - 4, 4, 8)
    santaCtx.fillRect(cx + 8, by + bh - 4, 4, 8)
    santaCtx.fillRect(cx - 8, by + bh + 4, 4, 8)
    santaCtx.fillRect(cx + 4, by + bh + 4, 4, 8)
    santaCtx.fillRect(cx - 4, by + bh + 12, 8, 4)

    // Línea 1: saludo y número de puerta
    const maxTextW = bw - 36
    santaCtx.font = font
    santaCtx.textAlign = 'center'
    santaCtx.textBaseline = 'middle'
    santaCtx.fillStyle = '#f0d9b5'
    santaCtx.fillText(title, cx, by + 36, maxTextW)
    santaCtx.fillStyle = '#c8323c'
    santaCtx.fillText(title, cx, by + 34, maxTextW)

    // Línea 2: pastilla azul marino con la cuenta atrás en dorado
    const pillW = Math.min(bw - 28, Math.max(240, Math.ceil((subW + 32) / 8) * 8))
    const pillH = 36
    const pillX = cx - pillW / 2
    const pillY = by + 52
    santaCtx.fillStyle = '#06143a'
    santaCtx.fillRect(pillX + 4, pillY, pillW - 8, pillH)
    santaCtx.fillRect(pillX, pillY + 4, pillW, pillH - 8)
    santaCtx.fillStyle = '#102454'
    santaCtx.fillRect(pillX + 4, pillY + 4, pillW - 8, pillH - 8)
    santaCtx.fillStyle = '#1b3878'
    santaCtx.fillRect(pillX + 4, pillY + 4, pillW - 8, 4)

    const pillCy = pillY + pillH / 2 + 1
    const maxPillTextW = pillW - 20
    if (ms > 0) {
      const totalW = prefixW + clockW
      if (totalW <= maxPillTextW) {
        const startX = Math.round(cx - totalW / 2)
        santaCtx.textAlign = 'left'
        santaCtx.fillStyle = '#fff7e6'
        santaCtx.fillText(prefix, startX, pillCy)
        santaCtx.fillStyle = '#ffd97a'
        santaCtx.fillText(clock, startX + prefixW, pillCy)
      } else {
        santaCtx.textAlign = 'center'
        santaCtx.fillStyle = '#ffd97a'
        santaCtx.fillText(`${prefix}${clock}`, cx, pillCy, maxPillTextW)
      }
    } else {
      santaCtx.textAlign = 'center'
      santaCtx.fillStyle = '#ffd97a'
      santaCtx.fillText(readyText, cx, pillCy, maxPillTextW)
    }

    santaTex.needsUpdate = true
  }
  const santaAnchor = (slot: DoorSlot) => {
    const tx = -slot.nz
    const tz = slot.nx
    const clearSpot = (x: number, y: number, z: number) => {
      const ix = Math.floor(x)
      const iz = Math.floor(z)
      return isSolid(get(ix, y - 1, iz)) && !isSolid(get(ix, y, iz)) && !isSolid(get(ix, y + 1, iz))
    }
    const candidates: [number, number][] = [
      [slot.w / 2 + 1.15, 1.3],
      [-(slot.w / 2 + 1.15), 1.3],
      [slot.w / 2 + 1.55, 1.7],
      [-(slot.w / 2 + 1.55), 1.7],
      [slot.w / 2 + 0.9, 2.0],
      [-(slot.w / 2 + 0.9), 2.0],
      [0, 2.2],
    ]
    for (const [along, out] of candidates) {
      const x = slot.cx + tx * along + slot.nx * out
      const z = slot.cz + tz * along + slot.nz * out
      if (clearSpot(x, slot.y, z)) return { x, y: slot.y, z }
    }
    return { x: slot.cx + tx * (slot.w / 2 + 1.15) + slot.nx * 1.4, y: slot.y, z: slot.cz + tz * (slot.w / 2 + 1.15) + slot.nz * 1.4 }
  }
  const setNextDoor = (next: { day: number; unlockAt: number } | null) => {
    if (!next || !byDay.has(next.day)) {
      santaDay = 0
      santaUnlockAt = 0
      santa.visible = false
      santaBase.set(0, -100, 0)
      santaTapPos.set(0, -100, 0)
      return
    }
    const slot = slots[byDay.get(next.day)!]
    const spot = santaAnchor(slot)
    santaDay = next.day
    santaUnlockAt = next.unlockAt
    santaBaseYaw = slot.angle
    santaBase.set(spot.x, spot.y, spot.z)
    santaTapPos.set(spot.x, spot.y + 1.0, spot.z)
    santa.position.copy(santaBase)
    santa.rotation.y = santaBaseYaw
    santaLastDay = -1
    santaLastSec = -1
    santaCooldown = 0
    paintSantaBubble(santaDay, Math.max(0, santaUnlockAt - Date.now()))
    santa.visible = !stage
  }
  setNextDoor(opts.nextDoor ?? null)

  const galletinPose: GalletinPose = { x: 0, z: 0, yaw: 0, hop: 0, flip: 0, size: 0 }
  // Suelo bajo Galletín: el de la isla, o lo que alguien haya puesto encima
  const groundAt = (x: number, z: number) => {
    let y = world.spawn.y
    while (y < world.spawn.y + 4 && isSolid(get(Math.floor(x), y, Math.floor(z)))) y++
    return y
  }

  const doorModels = preview ? null : castShadow(fixed(new InstancedMesh(buildDoorPanel(), matProp, MAX_DOORS)))
  const playerPanels = doorModels ? [doorModels] : []
  const furnitureModels = new Map(
    FURNITURE.filter(type => !preview || world.furniture.some((index, i) => i % 2 === 0 && hubBlocks[index] === type))
      .map((type) => [type, castShadow(fixed(new InstancedMesh(FURNITURE_MODELS[type].build(), matProp, MAX_FURNITURE)))])
  )
  for (const mesh of [...playerPanels, ...furnitureModels.values()]) {
    mesh.count = 0
    mesh.frustumCulled = false
    disposables.push(mesh.geometry)
  }
  const hubObjects: Object3D[] = [...playerPanels, ...furnitureModels.values(), doorBatch, decor, bulbs, portals, beacon, numbers, propBatch, figures, galletin, yeti, judge, breakfast, ...streamers.map((s) => s.group), santa, peers.group]

  // Sombras de contacto: un disco pixelado bajo cada personaje, todos en una sola malla
  const BLOBS = 96
  const blobCanvas = document.createElement('canvas')
  blobCanvas.width = blobCanvas.height = 16
  const blobCtx = blobCanvas.getContext('2d')!
  const blobImg = blobCtx.createImageData(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5) / 8
      blobImg.data[(y * 16 + x) * 4 + 3] = Math.round((d < 0.5 ? 1 : d < 0.75 ? 0.6 : d < 1 ? 0.25 : 0) * 255)
    }
  }
  blobCtx.putImageData(blobImg, 0, 0)
  const blobTex = new CanvasTexture(blobCanvas)
  blobTex.magFilter = NearestFilter
  const blobGeo = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const blobMat = new MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  const blobs = new InstancedMesh(blobGeo, blobMat, BLOBS)
  blobs.frustumCulled = false
  blobs.count = 0
  fixed(blobs)
  disposables.push(blobTex, blobGeo, blobMat)
  const blobData = new Float32Array(BLOBS * 4)
  let blobCount = 0
  let blobStage = 0
  const blob = (x: number, y: number, z: number, r: number) => {
    if (blobCount >= BLOBS) return
    blobData[blobCount * 4] = x
    blobData[blobCount * 4 + 1] = y
    blobData[blobCount * 4 + 2] = z
    blobData[blobCount * 4 + 3] = r
    blobCount++
  }
  const DROP = 10
  const drawBlobs = () => {
    let n = 0
    for (let i = 0; i < blobCount; i++) {
      const x = blobData[i * 4]
      const y = blobData[i * 4 + 1]
      const z = blobData[i * 4 + 2]
      const bx = Math.floor(x)
      const bz = Math.floor(z)
      if (bx < 0 || bz < 0 || bx >= W || bz >= D) continue
      let by = Math.min(H - 1, Math.floor(y + 0.05))
      const stop = Math.max(0, by - DROP)
      const xz = bx | (bz << 7)
      while (by >= stop && !OPAQUE[blocks[xz | (by << 14)]]) by--
      if (by < stop) continue
      const r = blobData[i * 4 + 3] * (1 - Math.max(0, y - by - 1) * 0.06)
      blobs.setMatrixAt(n++, m4.makeScale(r, 1, r).setPosition(x, by + 1.02, z))
    }
    blobs.count = n
    if (n > 0) blobs.instanceMatrix.needsUpdate = true
  }

  // Nieve alrededor del jugador, animada en el shader
  const FLAKES = reducedMotion ? 0 : isMobile ? 120 : 260
  const snowGeo = new BufferGeometry()
  const flakes = new Float32Array(FLAKES * 3)
  const rand = mulberry32(99)
  for (let i = 0; i < FLAKES; i++) flakes.set([rand() * 48, rand() * 30, rand() * 48], i * 3)
  snowGeo.setAttribute('position', new BufferAttribute(flakes, 3))
  const snowMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: skyUniforms.uTime, uScale: { value: 300 }, uCam: { value: camera.position } },
    vertexShader: `
      uniform float uTime;
      uniform float uScale;
      uniform vec3 uCam;
      void main() {
        vec3 pos = position;
        pos.y -= uTime * (0.8 + fract(position.x * 7.3));
        pos.x += sin(uTime * 0.7 + position.z) * 0.6;
        pos = mod(pos - uCam + vec3(24.0, 15.0, 24.0), vec3(48.0, 30.0, 48.0)) - vec3(24.0, 15.0, 24.0) + uCam;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = uScale * (0.05 + fract(position.z * 3.1) * 0.05) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      void main() {
        gl_FragColor = vec4(0.9, 0.95, 1.0, 0.9);
        #include <colorspace_fragment>
      }`,
  })
  const snow = new Points(snowGeo, snowMat)
  snow.frustumCulled = false
  fixed(snow)
  disposables.push(snowGeo, snowMat)

  // Trocitos que saltan al picar, golpear o recoger
  const BITS = 96
  const bitPos = new Float32Array(BITS * 3).fill(-999)
  const bitCol = new Float32Array(BITS * 3)
  const bitVel = new Float32Array(BITS * 3)
  const bitLife = new Float32Array(BITS)
  const bitGeo = new BufferGeometry()
  bitGeo.setAttribute('position', new BufferAttribute(bitPos, 3))
  bitGeo.setAttribute('color', new BufferAttribute(bitCol, 3))
  const bitMat = new PointsMaterial({ size: 0.16, vertexColors: true })
  const bits = new Points(bitGeo, bitMat)
  bits.frustumCulled = false
  bits.visible = false
  fixed(bits)
  disposables.push(bitGeo, bitMat)
  let bitNext = 0
  let bitsAlive = 0
  const burst = (x: number, y: number, z: number, r: number, g: number, b: number, amount: number) => {
    for (let n = 0; n < amount; n++) {
      const i = bitNext++ % BITS
      const i3 = i * 3
      bitPos[i3] = x + Math.random()
      bitPos[i3 + 1] = y + Math.random()
      bitPos[i3 + 2] = z + Math.random()
      bitVel[i3] = (Math.random() - 0.5) * 5
      bitVel[i3 + 1] = 2 + Math.random() * 3.5
      bitVel[i3 + 2] = (Math.random() - 0.5) * 5
      bitCol[i3] = r
      bitCol[i3 + 1] = g
      bitCol[i3 + 2] = b
      bitLife[i] = 0.7
    }
    bitGeo.attributes.color.needsUpdate = true
    bitsAlive = 0.8
  }
  const burstBlock = (x: number, y: number, z: number, type: number, amount = 8) =>
    burst(x, y, z, palette[type * 3], palette[type * 3 + 1], palette[type * 3 + 2], amount)

  // Marca del bloque al que se apunta
  const outlineBox = new BoxGeometry(1.01, 1.01, 1.01)
  const outlineGeo = new EdgesGeometry(outlineBox)
  const outlineMat = new LineBasicMaterial({ color: 0xffffff })
  const outline = moving(new LineSegments(outlineGeo, outlineMat))
  outline.visible = false
  disposables.push(outlineBox, outlineGeo, outlineMat)

  // Lo que lleva el jugador en la mano: el bloque elegido, la espada o el lanzabolas
  const hand = new Mesh(handCubeGeo, matHand)
  hand.frustumCulled = false
  hand.renderOrder = 50
  camera.add(hand)
  let swing = 1

  // Tercera persona: 0 primera persona, 1 cámara detrás, 2 cámara de frente
  let view = 0
  try {
    view = Number(localStorage.getItem(VIEW_KEY)) % 3 || 0
  } catch {}
  let camDist = CAM_DIST
  let gait = 0
  const camDir = new Vector3()
  const avatar = castShadow(moving(new Group()))
  avatar.visible = false
  const limb = (geo: BufferGeometry | undefined, x: number, y: number) => {
    const mesh = castShadow(new Mesh(geo ?? handCubeGeo, matProp))
    mesh.position.set(x, y, 0)
    if (skin) avatar.add(mesh)
    return mesh
  }
  limb(skin?.torso, 0, 0)
  const head = limb(skin?.head, 0, 1.3)
  const armL = limb(skin?.arm, -0.39, 1.24)
  const armR = limb(skin?.arm, 0.39, 1.24)
  const legL = limb(skin?.leg, -0.14, 0.6)
  const legR = limb(skin?.leg, 0.14, 0.6)
  const held = castShadow(new Mesh(handCubeGeo, matHeld))
  if (skin) armR.add(held)
  let selfEmote: EmoteId | null = null
  let selfEmoteTimer = 0

  // Jugador
  const pos = new Vector3(world.spawn.x, world.spawn.y, world.spawn.z)
  const vel = new Vector3()
  let yaw = world.spawn.yaw
  let pitch = 0
  let onGround = false
  let inLiquid = false
  let sinceGround = 1
  let liquidLevel: number | null = null
  let stride = 0
  let shake = 0
  if (save?.p?.length === 5 && save.p.every(Number.isFinite)) {
    pos.set(save.p[0], save.p[1], save.p[2])
    yaw = save.p[3]
    pitch = save.p[4]
  }

  const inv = createInventory(validItem)
  if (save?.slots) inv.load({ slots: save.slots, grid: save.grid, sel: save.sel })
  else inv.load(null, save?.inv ?? [[B.CHOC, 12], [B.CREAM, 6], [B.BOUNCE, 2]], save?.sel)
  const icons = new Map<number, string>()
  const iconOf = (type: number) => {
    if (!icons.has(type)) icons.set(type, FLAT_ICONS[type]?.() ?? blockIcon(blockCanvas, type, FACE_PAINT[type]))
    return icons.get(type)!
  }
  const itemView = (item: Slot): ItemView | null =>
    item ? { type: item.type, count: item.count, name: BLOCKS[item.type].name, icon: iconOf(item.type) } : null
  const emitInventory = () => {
    const view = inv.view()
    opts.onInventory({
      ...view,
      slots: view.slots.map(itemView),
      grid: view.grid.map(itemView),
      cursor: itemView(view.cursor),
      output: itemView(view.output),
      box: view.box?.map(itemView) ?? null,
    })
  }
  const give = (type: number, amount = 1) => {
    if (inv.add(type, amount)) opts.onStage({ type: 'say', text: 'Inventario lleno' })
  }
  const changeInventory = (change: () => unknown) => {
    change()
    dirty = true
    setHand()
    emitInventory()
  }
  const selectSlot = (slot: number) => changeInventory(() => (inv.selected = slot))
  const openCrafting = (size: 2 | 3) => {
    if (stage || preview) return
    inv.open(size)
    emitInventory()
    opts.onCrafting?.(size)
  }
  const openChest = (index: number) => {
    if (stage || preview) return
    let items = chests.get(index)
    if (!items) chests.set(index, (items = emptyChest()))
    inv.openBox(items)
    emitInventory()
    opts.onCrafting?.('chest')
  }
  const openSupply = () => {
    if (stage || preview) return
    inv.openSupply(SUPPLIES)
    emitInventory()
    opts.onCrafting?.('supply')
  }
  // Al romper un baúl, lo que guarda pasa al inventario; si no cabe todo, el baúl se queda
  const emptyChestInto = (index: number) => {
    const items = chests.get(index) ?? []
    items.forEach((item, i) => {
      const left = item ? inv.add(item.type, item.count) : 0
      items[i] = left ? { type: item!.type, count: left } : null
    })
    dirty = true
    if (!items.some(Boolean) && inv.fits(B.CHEST, 1)) return true
    emitInventory()
    opts.onStage({ type: 'say', text: 'No cabe lo que hay en el baúl: haz hueco en el inventario' })
    return false
  }
  const furnitureMatrix = new Matrix4()
  const furnitureTurn = new Quaternion()
  const furnitureAt = new Vector3()
  const furnitureScale = new Vector3(1, 1, 1)
  const syncFurniture = () => {
    if (doorModels) {
      let n = 0
      for (const index of playerDoors.keys()) {
        const { fx, fz, sx, sz, open, dx, dz } = doorSide(index)
        const off = 0.5 - DOOR_T / 2
        // El pomo va hacia el canto libre: lejos de la bisagra si está cerrada y hacia delante si está abierta
        const hx = open ? fx : -sx
        const hz = open ? fz : -sz
        furnitureTurn.setFromAxisAngle(UP, Math.atan2(-hz, hx))
        furnitureAt.set((index & 127) + 0.5 + dx * off, index >> 14, ((index >> 7) & 127) + 0.5 + dz * off)
        doorModels.setMatrixAt(n++, furnitureMatrix.compose(furnitureAt, furnitureTurn, furnitureScale))
      }
      doorModels.count = n
      doorModels.instanceMatrix.needsUpdate = true
    }
    const counts = new Map<number, number>()
    for (const [index, facing] of furniture) {
      const type = hubBlocks[index]
      const mesh = furnitureModels.get(type)
      const slot = counts.get(type) ?? 0
      if (!mesh || slot >= MAX_FURNITURE) continue
      // El frente del modelo (+z) mira a quien lo puso
      const [fx, fz] = FACING[facing]
      furnitureTurn.setFromAxisAngle(UP, Math.atan2(-fx, -fz))
      furnitureAt.set((index & 127) + 0.5, index >> 14, ((index >> 7) & 127) + 0.5)
      mesh.setMatrixAt(slot, furnitureMatrix.compose(furnitureAt, furnitureTurn, furnitureScale))
      counts.set(type, slot + 1)
    }
    for (const [type, mesh] of furnitureModels) {
      mesh.count = counts.get(type) ?? 0
      mesh.instanceMatrix.needsUpdate = true
    }
    shadowDirty = true
  }

  // Fase en curso
  let warp = 0
  let warpDay = 0
  // Fases de naves: vista cenital, sin gravedad y dentro del campo
  const flying = () => stage?.def.kind === 'ships'
  // Fase de correr: se avanza solo, se cambia de carril de un toque y la cámara va detrás
  const sprinting = () => stage?.def.kind === 'run'
  const grown = () => (stage && !stage.over && 'size' in stage.run ? stage.run.size() : 1)
  let runLane = 1
  let runTurn = 0
  let runView: number | null = null
  let shipDist = 24
  const bound = () => {
    pos.x = Math.max(FIELD.x - FIELD.hx + 0.6, Math.min(FIELD.x + FIELD.hx - 0.6, pos.x))
    pos.z = Math.max(FIELD.z - FIELD.hz + 1, Math.min(FIELD.z + FIELD.hz - 1, pos.z))
    pos.y = FIELD.y
  }

  const hits = (x: number, y: number, z: number) => {
    for (let iy = Math.floor(y); iy <= Math.floor(y + TALL - 0.01); iy++) {
      for (let iz = Math.floor(z - HALF); iz <= Math.floor(z + HALF); iz++) {
        for (let ix = Math.floor(x - HALF); ix <= Math.floor(x + HALF); ix++) {
          const t = get(ix, iy, iz)
          if (isDoor(t) && blocks === hubBlocks) {
            const lower = doorLower(at(ix, iy, iz))
            if (lower < 0) return true
            const [x0, x1, z0, z1] = doorBox(lower)
            if (x + HALF > x0 && x - HALF < x1 && z + HALF > z0 && z - HALF < z1) return true
            continue
          }
          if (isSolid(t)) return true
        }
      }
    }
    return false
  }
  const doorNear = (x: number, y: number, z: number) => {
    for (const slot of slots) {
      if (y < slot.y - 1.5 || y > slot.y + 2.2) continue
      const dx = x - slot.cx
      const dz = z - slot.cz
      const front = dx * slot.nx + dz * slot.nz
      if (front >= -1.2 && front <= 2.2 && Math.abs(dx * slot.nz - dz * slot.nx) <= slot.w / 2 + 0.8) {
        return slot
      }
    }
    return null
  }
  const doorOut = (slot: DoorSlot) => {
    const back = 2.2 + slot.w * 0.45
    const x = slot.cx + slot.nx * back
    const z = slot.cz + slot.nz * back
    let y = slot.y
    while (hits(x, y, z) && y < H) y++
    return [x, y, z] as const
  }
  // Si delante ya hay otro jugador o Papá Noel, aparece a un lado mirando a la puerta
  const SIDE_SPOTS = [[1.2, 0], [-1.2, 0], [1.2, 1.2], [-1.2, 1.2], [0, 1.2], [2.4, 0], [-2.4, 0], [2.4, 1.2], [-2.4, 1.2]] as const
  const taken = (x: number, y: number, z: number) =>
    peers.occupied(x, y, z, 1) ||
    (Math.abs(santaBase.y - y) < 2 && (santaBase.x - x) ** 2 + (santaBase.z - z) ** 2 < 1.44)
  const faceDoor = (slot: DoorSlot) => {
    const [x0, y, z0] = doorOut(slot)
    let x = x0
    let z = z0
    if (taken(x, y, z)) {
      for (const [along, out] of SIDE_SPOTS) {
        const sx = x0 - slot.nz * along + slot.nx * out
        const sz = z0 + slot.nx * along + slot.nz * out
        if (hits(sx, y, sz) || !isSolid(get(Math.floor(sx), y - 1, Math.floor(sz))) || taken(sx, y, sz)) continue
        x = sx
        z = sz
        break
      }
    }
    pos.set(x, y, z)
    vel.set(0, 0, 0)
    yaw = Math.atan2(x - slot.cx, z - slot.cz)
    pitch = 0
  }
  const respawn = () => {
    pos.set(world.spawn.x, world.spawn.y, world.spawn.z)
    while (hits(pos.x, pos.y, pos.z) && pos.y < H) pos.y++
    vel.set(0, 0, 0)
  }
  // Evita arrancar pegado a una puerta abierta (por ejemplo, desde un guardado antiguo)
  const startDoor = doorNear(pos.x, pos.y, pos.z)
  if (startDoor) faceDoor(startDoor)
  if (hits(pos.x, pos.y, pos.z)) respawn()
  // Hay algo bajo los pies antes del vacío
  const overGround = (x: number, y: number, z: number) => {
    for (let iz = Math.floor(z - HALF); iz <= Math.floor(z + HALF); iz++) {
      for (let ix = Math.floor(x - HALF); ix <= Math.floor(x + HALF); ix++) {
        for (let iy = Math.min(Math.floor(y), H - 1); iy >= 0; iy--) if (isSolid(get(ix, iy, iz))) return true
      }
    }
    return false
  }
  // Si se arranca en caída libre, se aparece en el suelo más cercano o, si no hay, en el inicio
  if (!overGround(pos.x, pos.y, pos.z)) {
    let best: [number, number, number] | null = null
    let bestDist = Infinity
    const R = 8
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dz * dz > R * R) continue
        const x = Math.floor(pos.x) + dx + 0.5
        const z = Math.floor(pos.z) + dz + 0.5
        for (let y = 1; y < H - 1; y++) {
          const dist = dx * dx + dz * dz + (y - pos.y) ** 2
          if (dist >= bestDist || !isSolid(get(Math.floor(x), y - 1, Math.floor(z)))) continue
          if (get(Math.floor(x), y, Math.floor(z)) === B.LIQUID || hits(x, y, z)) continue
          best = [x, y, z]
          bestDist = dist
        }
      }
    }
    if (best) {
      pos.set(...best)
      vel.set(0, 0, 0)
    } else respawn()
  }

  // Guardado automático: dentro de una fase se conserva el sitio de la fábrica
  // y cerca de una puerta se aparta al jugador para no reentrar al recargar
  let dirty = false
  let saveClock = 0
  let wiped = false
  const spot = [pos.x, pos.y, pos.z, yaw, pitch]
  const persist = () => {
    if (wiped || preview) return
    if (!stage) {
      const near = doorNear(pos.x, pos.y, pos.z)
      if (near) {
        const [x, y, z] = doorOut(near)
        spot.splice(0, 5, x, y, z, near.angle, 0)
      } else if (overGround(pos.x, pos.y, pos.z)) {
        spot.splice(0, 5, pos.x, pos.y, pos.z, yaw, pitch)
      }
    }
    const flat: number[] = []
    for (const [index, type] of edits) flat.push(index, type)
    const data: Save = {
      v: SAVE_VERSION,
      p: spot.map((n) => Math.round(n * 100) / 100),
      ...inv.save(),
      doors: [...playerDoors].flatMap(([index, door]) => [index, door.facing, door.hinge]),
      furniture: [...furniture].flatMap(([index, facing]) => (original[index] === hubBlocks[index] ? [] : [index, facing])),
      chests: [...chests].filter(([, items]) => items.some(Boolean)).map(([index, items]): [number, ReturnType<typeof pack>[]] => [index, items.map(pack)]),
      coins: coinTaken.flatMap((taken, i) => (taken ? [i] : [])),
      edits: flat,
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data))
    } catch {}
    dirty = false
  }

  const setBlock = (x: number, y: number, z: number, type: number) => {
    const index = at(x, y, z)
    const previous = blocks[index]
    blocks[index] = type
    if (original[index] === type) edits.delete(index)
    else edits.set(index, type)
    computeRoof(x, z, x, z)
    // Al momento solo se rehace lo que toca el bloque; la luz y la sombra que cambian lejos van a la cola
    const lampNear = FACES.some((face) => GLOW[get(x + face.n[0], y + face.n[1], z + face.n[2])])
    const lamp = GLOW[type] || GLOW[previous]
    const lit =
      lamp ||
      lampNear ||
      lightVol[index] > 0 ||
      FACES.some((face) => levelAt(x + face.n[0], y + face.n[1], z + face.n[2]) > 1)
    if (lit) {
      computeLight(x - LIGHT_MAX, y - LIGHT_MAX, z - LIGHT_MAX, x + LIGHT_MAX, y + LIGHT_MAX, z + LIGHT_MAX)
    }
    if (GLOW[type]) hubGlowCells.add(index)
    else if (GLOW[previous]) hubGlowCells.delete(index)
    if (lamp || lampNear) buildGlows()
    if (OPAQUE[type] !== OPAQUE[previous]) {
      sunVol.fill(0)
      const reach = (y + 1) / sunDir.y
      for (let t = 0; ; t += 4) {
        const k = Math.min(t, reach)
        const sx = x - sunDir.x * k
        const sz = z - sunDir.z * k
        mark(pending, sx - 2, sz - 2, sx + 3, sz + 3)
        if (t >= reach) break
      }
    }
    const now = new Set<number>()
    mark(now, x - 1, z - 1, x + 1, z + 1)
    for (const ci of now) {
      pending.delete(ci)
      buildChunk(ci)
    }
    if (FACES.some((face) => get(x + face.n[0], y + face.n[1], z + face.n[2]) === B.LIQUID)) buildLiquid()
    shadowDirty = true
    dirty = true
  }

  // Rayo por la rejilla de bloques
  const hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, type: 0, dist: 0 }
  const raycast = (o: Vector3, d: Vector3, max: number) => {
    let x = Math.floor(o.x)
    let y = Math.floor(o.y)
    let z = Math.floor(o.z)
    const sx = d.x > 0 ? 1 : -1
    const sy = d.y > 0 ? 1 : -1
    const sz = d.z > 0 ? 1 : -1
    const tdx = Math.abs(1 / d.x)
    const tdy = Math.abs(1 / d.y)
    const tdz = Math.abs(1 / d.z)
    let tx = (d.x > 0 ? x + 1 - o.x : o.x - x) * tdx
    let ty = (d.y > 0 ? y + 1 - o.y : o.y - y) * tdy
    let tz = (d.z > 0 ? z + 1 - o.z : o.z - z) * tdz
    let t = 0
    hit.nx = hit.ny = hit.nz = 0
    while (t <= max) {
      const type = get(x, y, z)
      if (isSolid(type)) {
        hit.x = x
        hit.y = y
        hit.z = z
        hit.type = type
        hit.dist = t
        return true
      }
      hit.nx = hit.ny = hit.nz = 0
      if (tx < ty && tx < tz) {
        x += sx
        t = tx
        tx += tdx
        hit.nx = -sx
      } else if (ty < tz) {
        y += sy
        t = ty
        ty += tdy
        hit.ny = -sy
      } else {
        z += sz
        t = tz
        tz += tdz
        hit.nz = -sz
      }
    }
    return false
  }

  // Estado de las puertas
  let paused = true
  const locked = () => document.pointerLockElement === canvas
  // Si el navegador no deja capturar el ratón, se juega arrastrando para mirar
  let lockFailed = false
  const lock = () => {
    if (lockFailed) return
    const failed = () => {
      lockFailed = true
      opts.onLock(true)
    }
    try {
      const request = canvas.requestPointerLock() as Promise<void> | undefined
      request?.catch?.(failed)
    } catch {
      failed()
    }
  }
  const setState = (day: number, state: DoorState) => {
    const i = byDay.get(day)
    if (i === undefined || states[day] === state) return
    states[day] = state
    paintDoor(i)
    paintDay(day)
    syncDoorCell(i)
    doorGoal[i] = isOpen(day) ? OPEN_ANGLE : 0
    buildPortals()
    updateBeacon()
  }
  const tapDoor = (i: number) => {
    const { day } = slots[i]
    const state = states[day] ?? 'locked'
    if (state === 'locked') doorRattle[i] = 0.6
    opts.onDoor(day, state)
  }

  // Fases: se cambia la rejilla entera y se esconde la fábrica
  const emitHud = (patch: Partial<StageHud>) => {
    if (!stage) return
    Object.assign(stage.hud, patch)
    opts.onStage({ type: 'hud', hud: { ...stage.hud } })
  }
  const setHand = () => {
    const weapon = stage?.def.weapon
    hand.geometry = weapon && weapon !== 'ship' ? stages.held(weapon) : handCubeGeo
    const holding = weapon !== 'ship' && (!!weapon || !!inv.held())
    hand.visible = holding && !view
    matHand.color.set(weapon ? 0xffffff : (BLOCKS[inv.held()?.type ?? 0]?.color ?? 0xffffff))
    held.geometry = hand.geometry
    held.visible = holding
    matHeld.color.copy(matHand.color)
    if (weapon === 'sword') {
      held.position.set(0, -0.56, 0.2)
      held.rotation.set(Math.PI / 2, 0, 0)
      held.scale.setScalar(1.1)
    } else if (weapon === 'snow') {
      held.position.set(0, -0.5, 0.22)
      held.rotation.set(Math.PI / 2, Math.PI, 0)
      held.scale.setScalar(1)
    } else {
      held.position.set(0, -0.62, 0.14)
      held.rotation.set(0, 0, 0)
      held.scale.setScalar(0.22)
    }
  }
  const loseStage = () => {
    if (!stage || stage.over) return
    stage.over = true
    if (locked()) document.exitPointerLock()
    opts.onStage({ type: 'lose' })
  }
  const damage = (kx: number, kz: number, force = false) => {
    if (!stage || stage.over || (stage.invuln > 0 && !force)) return
    stage.invuln = 1.2
    const k = Math.hypot(kx, kz)
    if (k > 0.001) {
      vel.x = (kx / k) * 10
      vel.z = (kz / k) * 10
      vel.y = Math.max(vel.y, 5.5)
    }
    // El escudo para un golpe enemigo, no una caída
    if (!force && stage.hud.shield) {
      stage.shield = shieldTime(stats.defense)
      shake = Math.max(shake, 0.2)
      opts.onSound('clang')
      emitHud({ shield: false })
      return
    }
    shake = Math.max(shake, 0.45)
    opts.onSound('hurt')
    opts.onStage({ type: 'hurt' })
    emitHud({ hearts: Math.max(0, stage.hud.hearts - (force ? 1 : stage.def.bite)) })
    if (stage.hud.hearts <= 0) loseStage()
  }
  let ringDay = 0
  let ringShown = false
  const stageCtx: StageCtx = {
    scene,
    mat: matProp,
    matFoe,
    foeFlash,
    coinGeo: props.coin,
    player: { pos, vel },
    mobile: isMobile,
    solid: (x, y, z) => isSolid(get(x, y, z)),
    hurt: (kx, kz) => damage(kx, kz),
    burst: (x, y, z, hex, amount) => {
      color.set(hex)
      burst(x, y, z, color.r, color.g, color.b, amount)
    },
    shake: (amount) => (shake = Math.max(shake, amount)),
    sound: (name) => opts.onSound(name),
    say: (text) => opts.onStage({ type: 'say', text }),
    hud: emitHud,
    blob,
    checkpoint: (x, y, z) => stage?.check.set(x, y, z),
    liquid: (level) => (liquidLevel = level),
    heal: () => {
      if (!stage || stage.hud.hearts >= stage.def.hearts) return false
      emitHud({ hearts: stage.hud.hearts + 1 })
      return true
    },
    hearts: () => stage?.hud.hearts ?? 0,
    strike: (power) => Math.round(power * DAMAGE * (1 + stats.strength * STRENGTH_STEP)),
    win: (stars) => {
      if (!stage || stage.over) return
      stage.over = true
      ringDay = 0
      opts.onStage({ type: 'win', day: stage.def.day, stars })
    },
    lose: loseStage,
    ring: (lit) => {
      if (!lit && stage) ringDay = stage.def.day
      opts.onStage({ type: 'ring', lit })
    },
    enterPond: (progress) => {
      if (!stage) return
      stage.def.pond = progress
      pos.set(48, 8, 59)
      stage.check.copy(pos)
      vel.set(0, 0, 0)
      yaw = pitch = 0
      stage.invuln = 1.5
      opts.onStage({ type: 'pond' })
    },
    call: (text) => opts.onStage({ type: 'call', text }),
  }
  let loadingStage = false
  const enterStage = async (day: number, ring = false, retry?: StageDef) => {
    if (loadingStage) return false
    loadingStage = true
    let bundle
    try {
      bundle = await stages.load(day)
    } catch (error) {
      if (!disposed) {
        console.warn('No se pudo cargar la fase', error)
        faceDoor(slots[byDay.get(day)!])
        opts.onStage({ type: 'loadFailed' })
      }
      return false
    } finally {
      loadingStage = false
    }
    if (disposed) return false
    persist()
    stage?.run.dispose()
    const def = bundle.buildStage(day)
    const pond = retry?.pond
    if (retry?.mic && def.ships === 2) def.mic = retry.mic
    if (pond && def.boss === 'dragon') {
      def.pond = pond
      def.spawn = { x: 48, y: 8, z: 59, yaw: 0 }
      def.intro = 'Salta las ondas y esquiva el picado. Cuando aterrice, tus bolas hacen el doble de daño.'
    }
    def.hearts += stats.health
    if (!stage) {
      hubSunDir.copy(sunDir)
      hubTerrain.visible = false
      hubGlows.visible = false
      for (const obj of hubObjects) obj.visible = false
    }
    blocks = def.blocks
    chunks = stageChunks
    terrainGroup = stageTerrain
    stageLightVol ??= new Uint8Array(CELLS)
    stageRoof ??= new Int8Array(W * D).fill(-1)
    stageSunVol ??= new Uint8Array(CELLS)
    lightVol = stageLightVol
    roof = stageRoof
    sunVol = stageSunVol
    glowGeo = stageGlowGeo
    lightTex.image.data = lightVol
    stageTerrain.visible = def.bounds !== null
    stageGlows.visible = def.bounds !== null
    stageHour = def.hour
    const space = def.kind === 'ships'
    const run = def.kind === 'run'
    // En la de correr, la niebla tapa el final del pasillo mientras da vueltas
    fog.near = space ? 300 : run ? 30 : 42
    fog.far = space ? 400 : run ? 80 : 125
    snow.visible = !space
    clouds.visible = !space
    blobStage = 0
    updateSky()
    rebuildWorld(def.bounds, false)
    pos.set(def.spawn.x, def.spawn.y, def.spawn.z)
    vel.set(0, 0, 0)
    yaw = def.spawn.yaw
    pitch = run ? -0.3 : def.boss === 'dragon' && !pond ? -0.19 : 0
    runLane = 1
    runTurn = 0
    runCamera(run)
    ringShown = false
    if (ring) def.ring = true
    stage = {
      def,
      run: null as unknown as StageRuntime,
      hud: { hearts: def.hearts, boss: null, coins: null, bonus: null, time: null, kills: null, bombs: null, shield: stats.defense > 0 ? true : null },
      invuln: 1.5,
      shield: 0,
      check: new Vector3(def.spawn.x, def.spawn.y, def.spawn.z),
      over: false,
    }
    stage.run = bundle.start(stageCtx, def)
    shadowDirty = true
    setHand()
    opts.onStage({ type: 'enter', day, elapsed: def.mic?.elapsed, title: def.title, intro: def.intro, weapon: def.weapon, kind: def.kind, boss: (!!def.boss && (def.boss !== 'dragon' || !!pond)) || def.kind === 'horde' || def.kind === 'hunt' || def.ships === 4 })
    emitHud({})
    return true
  }
  const leaveStage = () => {
    if (!stage) return
    const slot = slots[byDay.get(stage.def.day)!]
    stage.run.dispose()
    stage = null
    ringDay = 0
    ringShown = false
    // Libera solo los chunks de la fase; los de la fábrica siguen listos en caché
    for (let ci = 0; ci < stageChunks.length; ci++) {
      const old = stageChunks[ci]
      if (old) {
        stageTerrain.remove(old)
        old.geometry.dispose()
        stageChunks[ci] = null
      }
    }
    stageTerrain.visible = false
    stageGlows.visible = false
    blocks = hubBlocks
    chunks = hubChunks
    terrainGroup = hubTerrain
    lightVol = hubLightVol
    roof = hubRoof
    sunVol = hubSunVol
    top = hubTop
    glowGeo = hubGlowGeo
    lightTex.image.data = hubLightVol
    lightTex.needsUpdate = true
    pending.clear()
    sunDir.copy(hubSunDir)
    light.uSunDir.value.copy(sunDir)
    stageHour = null
    liquidLevel = null
    fog.near = hubFog[0]
    fog.far = hubFog[1]
    snow.visible = true
    clouds.visible = true
    hubTerrain.visible = true
    hubGlows.visible = true
    for (const obj of hubObjects) obj.visible = true
    if (!portalGeo.drawRange.count) portals.visible = false
    if (!hasBeacon) beacon.visible = false
    blobStage = 0
    updateSky()
    shadowDirty = true
    faceDoor(slot)
    runCamera(false)
    setHand()
    emitInventory()
    opts.onStage({ type: 'exit' })
  }

  // Combate de boxeo del guante: cámara, controles y luz los lleva la fase
  const RING_SUN = new Color(1.12, 1.05, 0.94)
  const RING_SKY = new Color(0.22, 0.22, 0.32)
  const RING_DIR = new Vector3(0.3, 0.85, 1).normalize()
  const ringOf = () => (stage && 'ring' in stage.run ? stage.run.ring() : null)
  const showRing = () => {
    ringShown = true
    stageTerrain.visible = false
    stageGlows.visible = false
    snow.visible = false
    fog.near = 90
    fog.far = 240
    hand.visible = false
    held.visible = false
    yaw = 0
    pitch = 0.1
    shadowDirty = true
  }
  const lightRing = (v: RingView) => {
    light.uSun.value.copy(RING_SUN).multiplyScalar(v.sun)
    light.uSky.value.copy(RING_SKY).multiplyScalar(0.12 + v.sky * 0.88)
    light.uGround.value.copy(light.uSky.value).multiplyScalar(0.6)
    lamp.value.setScalar(0)
    if (sunDir.equals(RING_DIR)) return
    sunDir.copy(RING_DIR)
    light.uSunDir.value.copy(RING_DIR)
    shadowDirty = true
  }

  // Secretos
  const fx = { planeRoll: -1, planeBoost: 0, big: 0, gold: 0, disco: 0, jump: -1 }
  const once = new Set<SecretId>()
  let ibaiTaps = 0
  let planeAngle = 0
  const trigger = (id: SecretId) => {
    if (id === 'plane') {
      fx.planeRoll = 0
      fx.planeBoost = 4
    } else if (id === 'ibai') fx.big = 8
    else if (id === 'crown') {
      fx.gold = 12
      paintGifts(true)
    } else if (id === 'disco') fx.disco = 8
    opts.onSecret(id)
  }
  // Cajones del almacén, para avisar la primera vez que se llega a una zona de obras
  const supplyAt: [number, number][] = []
  for (let i = 0; i < world.furniture.length; i += 2) {
    const index = world.furniture[i]
    if (original[index] === B.SUPPLY) supplyAt.push([(index & 127) + 0.5, ((index >> 7) & 127) + 0.5])
  }
  let supplySeen = false
  const triggerOnce = (id: SecretId) => {
    if (once.has(id)) return
    once.add(id)
    trigger(id)
  }
  const talkSanta = () => {
    if (!santaDay) return
    santaTalkTimer = 1.6
    santaCooldown = 12
    const remaining = Math.max(0, santaUnlockAt - Date.now())
    burst(santaBase.x - 0.5, santaBase.y + 1.1, santaBase.z - 0.5, 0.96, 0.72, 0.2, 10)
    opts.onSantaTalk?.(santaDay, remaining)
  }
  const spots = [
    { pos: plane.position, r: 3, far: 200, tap: () => trigger('plane') },
    { pos: galletin.position, r: 0.9, far: 25, tap: () => trigger('galletin') },
    ...streamers.map((s) => ({
      pos: new Vector3(s.spot[0], s.spot[1] + 0.95, s.spot[2]),
      r: 0.95,
      far: 12,
      tap: () => {
        burst(s.spot[0] - 0.5, s.spot[1] + 1.1, s.spot[2] - 0.5, s.burstRgb[0], s.burstRgb[1], s.burstRgb[2], 14)
        trigger(s.id)
      },
    })),
    { pos: santaTapPos, r: 1.1, far: 18, tap: () => talkSanta() },
    {
      pos: new Vector3(SPOT.ibai[0], SPOT.ibai[1] + 2.8, SPOT.ibai[2]),
      r: 2.2,
      far: 30,
      tap: () => {
        fx.jump = 0
        if (++ibaiTaps === 5) trigger('ibai')
      },
    },
  ]

  // Acción en la dirección dada: atacar en una fase; en la fábrica, puerta, secreto, picar o poner
  const eye = new Vector3()
  const dir = new Vector3()
  const fullBlock = (x: number, y: number, z: number) => {
    const t = get(x, y, z)
    return isSolid(t) && !isDoor(t)
  }
  // Bisagra como en Minecraft: hacia el lado con más pared; junto a otra puerta, la contraria para hacer una doble
  const hingeFor = (x: number, y: number, z: number, facing: number, click: Vector3 | null) => {
    const [fx, fz] = FACING[facing]
    const [lx, lz] = [fz, -fx]
    const walls =
      -Number(fullBlock(x + lx, y, z + lz)) - Number(fullBlock(x + lx, y + 1, z + lz)) +
      Number(fullBlock(x - lx, y, z - lz)) + Number(fullBlock(x - lx, y + 1, z - lz))
    const left = playerDoors.has(at(x + lx, y, z + lz))
    const right = playerDoors.has(at(x - lx, y, z - lz))
    if ((left && !right) || walls > 0) return 1
    if ((right && !left) || walls < 0) return 0
    if (!click) return 0
    const cx = click.x - x
    const cz = click.z - z
    return (fx >= 0 || cz >= 0.5) && (fx <= 0 || cz <= 0.5) && (fz >= 0 || cx <= 0.5) && (fz <= 0 || cx >= 0.5) ? 0 : 1
  }
  // Cuarto de vuelta hacia el que mira el jugador, como índice de FACING
  const lookFacing = () => Math.round(((-yaw / (Math.PI / 2)) % 4 + 4) % 4) % 4
  const placeAt = (x: number, y: number, z: number, click: Vector3 | null = null) => {
    const item = inv.held()
    if (!item || x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D || get(x, y, z) !== B.AIR) return
    if (doorAt.has(at(x, y, z))) return
    const door = item.type === B.DOOR
    const tall = door ? 2 : 1
    const overlaps =
      x + 1 > pos.x - HALF &&
      x < pos.x + HALF &&
      z + 1 > pos.z - HALF &&
      z < pos.z + HALF &&
      y + tall > pos.y &&
      y < pos.y + TALL
    if (overlaps) return
    if (door) {
      // Necesita suelo firme debajo y dos huecos libres
      if (y + 1 >= H || get(x, y + 1, z) !== B.AIR || doorAt.has(at(x, y + 1, z)) || !fullBlock(x, y - 1, z)) return
      if (playerDoors.size >= MAX_DOORS) return opts.onStage({ type: 'say', text: `Caben ${MAX_DOORS} puertas como mucho` })
      const facing = lookFacing()
      const hinge = hingeFor(x, y, z, facing, click)
      playerDoors.set(at(x, y, z), { facing, hinge })
      setBlock(x, y, z, B.DOOR)
      setBlock(x, y + 1, z, B.DOOR)
    } else {
      if (isFurniture(item.type)) {
        let same = 0
        for (const index of furniture.keys()) if (hubBlocks[index] === item.type) same++
        if (same >= MAX_FURNITURE) {
          return opts.onStage({ type: 'say', text: `Caben ${MAX_FURNITURE} ${FURNITURE_MODELS[item.type].many} como mucho` })
        }
        furniture.set(at(x, y, z), lookFacing())
        if (item.type === B.CHEST) chests.set(at(x, y, z), emptyChest())
      }
      setBlock(x, y, z, item.type)
    }
    if (door || isFurniture(item.type)) syncFurniture()
    opts.onSound('place')
    swing = 0
    inv.take()
    setHand()
    emitInventory()
  }
  const toggleDoor = (lower: number) => {
    const next = hubBlocks[lower] === B.DOOR ? B.DOOR_OPEN : B.DOOR
    const x = lower & 127
    const y = lower >> 14
    const z = (lower >> 7) & 127
    setBlock(x, y, z, next)
    setBlock(x, y + 1, z, next)
    syncFurniture()
    opts.onSound('latch')
    swing = 0
  }
  // Quitar la puerta, o el bloque sobre el que se apoya, la devuelve al inventario
  const breakDoor = (lower: number) => {
    const x = lower & 127
    const y = lower >> 14
    const z = (lower >> 7) & 127
    playerDoors.delete(lower)
    setBlock(x, y, z, B.AIR)
    setBlock(x, y + 1, z, B.AIR)
    burstBlock(x, y, z, B.DOOR, 8)
    give(B.DOOR)
    syncFurniture()
  }
  const hitPoint = new Vector3()
  // Clic central: el bloque apuntado pasa a la mano si lo llevas
  const pickBlock = () => {
    if (!raycast(eye, dir, 6)) return
    const type = hit.type === B.DOOR_OPEN ? B.DOOR : hit.type
    if (!BLOCKS[type]?.fixed && inv.pick(type)) changeInventory(() => {})
  }
  // Apuntando al vacío desde un borde, el bloque va delante de los pies: así se tienden puentes también en táctil
  const ledge = (): [number, number, number] | null => {
    if (!onGround || dir.y > -0.2) return null
    const y = Math.round(pos.y) - 1
    const x = Math.floor(pos.x)
    const z = Math.floor(pos.z)
    const ax = Math.abs(dir.x)
    const az = Math.abs(dir.z)
    const alongX: [number, number] = [Math.sign(dir.x), 0]
    const alongZ: [number, number] = [0, Math.sign(dir.z)]
    // En diagonal también vale el otro eje, para ir en escalera
    const steps = ax >= az ? [alongX, ...(az > ax * 0.4 ? [alongZ] : [])] : [alongZ, ...(ax > az * 0.4 ? [alongX] : [])]
    if (!isSolid(get(x, y, z))) return steps.some(([sx, sz]) => isSolid(get(x - sx, y, z - sz))) ? [x, y, z] : null
    for (const [sx, sz] of steps) if (get(x + sx, y, z + sz) === B.AIR) return [x + sx, y, z + sz]
    return null
  }
  const act = (place: boolean, reach: number) => {
    if (stage) {
      if (stage.over) return
      // El botón secundario lanza el ataque especial
      if (place) {
        if (stage.run.special(eye, dir)) {
          swing = 0
          opts.onStage({ type: 'special' })
        }
      } else if (stage.run.attack(eye, dir)) swing = 0
      return
    }
    const blocked = raycast(eye, dir, reach)
    for (const spot of spots) {
      p.copy(spot.pos).sub(eye)
      const along = p.dot(dir)
      if (along < 0 || along > spot.far || (blocked && hit.dist < along)) continue
      if (p.lengthSq() - along * along < spot.r * spot.r) return spot.tap()
    }
    if (!blocked) {
      const cell = place ? ledge() : null
      return cell ? placeAt(cell[0], cell[1], cell[2]) : undefined
    }
    const door = doorAt.get(at(hit.x, hit.y, hit.z))
    if (door !== undefined) return tapDoor(door)
    if (hit.type === B.SUPPLY) return openSupply()
    const own = isDoor(hit.type) ? doorLower(at(hit.x, hit.y, hit.z)) : -1
    if (place) {
      // Clic derecho usa la puerta, la mesa o el baúl; agachado, pone el bloque contra ellos
      if (!sneaking()) {
        if (own >= 0) return toggleDoor(own)
        if (hit.type === B.BENCH) return openCrafting(3)
        if (hit.type === B.CHEST) return openChest(at(hit.x, hit.y, hit.z))
      }
      hitPoint.copy(eye).addScaledVector(dir, hit.dist)
      return placeAt(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz, hitPoint)
    }
    if (own >= 0) {
      opts.onSound('break')
      swing = 0
      breakDoor(own)
      setHand()
      return emitInventory()
    }
    const index = at(hit.x, hit.y, hit.z)
    // Los muebles que trae el mundo, como la mesa del inicio, no se rompen
    if (BLOCKS[hit.type].fixed || (isFurniture(hit.type) && original[index] === hit.type)) return
    if (hit.type === B.CHEST && !emptyChestInto(index)) return
    const above = doorLower(at(hit.x, hit.y + 1, hit.z))
    if (above === at(hit.x, hit.y + 1, hit.z)) breakDoor(above)
    if (isFurniture(hit.type)) {
      furniture.delete(index)
      chests.delete(index)
      syncFurniture()
    }
    burstBlock(hit.x, hit.y, hit.z, hit.type, hit.type === B.GIFT ? 20 : 8)
    opts.onSound(hit.type === B.GIFT ? 'gift' : 'break')
    swing = 0
    if (hit.type === B.GIFT) {
      give(LOOT[Math.floor(Math.random() * LOOT.length)], 2 + Math.floor(Math.random() * 3))
      give(LOOT[Math.floor(Math.random() * LOOT.length)])
    } else give(hit.type)
    setBlock(hit.x, hit.y, hit.z, B.AIR)
    setHand()
    emitInventory()
  }
  const lookDir = (out: Vector3) =>
    out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  // En tercera persona se actúa desde la cabeza del jugador, no desde la cámara
  const aimCenter = () => {
    if (view) {
      eye.set(pos.x, pos.y + EYE, pos.z)
      lookDir(dir)
      return
    }
    eye.copy(camera.position)
    camera.getWorldDirection(dir)
  }
  const aimFromHead = () => {
    if (!view) return
    eye.addScaledVector(dir, camDist)
    p.copy(eye).addScaledVector(dir, raycast(eye, dir, 48) ? hit.dist : 48)
    eye.set(pos.x, pos.y + EYE, pos.z)
    dir.copy(p).sub(eye).normalize()
  }
  const setView = (value: number) => {
    if (sprinting()) return
    view = value % 3
    camDist = CAM_DIST
    setHand()
    try {
      localStorage.setItem(VIEW_KEY, String(view))
    } catch {}
    opts.onView?.(view)
  }
  // Mientras se corre, vista desde detrás sin tocar la que tenía elegida el jugador
  const runCamera = (on: boolean) => {
    if (on === (runView !== null)) return
    if (on) {
      runView = view
      view = 1
    } else {
      view = runView!
      runView = null
    }
    camDist = CAM_DIST
    opts.onView?.(view)
  }

  // Entrada
  const keys = new Set<string>()
  const stick = { x: 0, y: 0 }
  const touches = new Map<
    number,
    { x: number; y: number; sx: number; sy: number; at: number; moved: number; role: 'move' | 'look' }
  >()
  let jumpHeld = false
  let fireHeld = false
  let actionHeld = false
  let placeHeld = false
  // Botón del ratón mantenido en la fábrica: -1 ninguno, 0 picar, 2 poner
  let mouseHeld = -1
  // Correr como en Minecraft: Ctrl o doble toque de W; agacharse con Mayúsculas
  let runLatch = false
  let lastForward = 0
  let wheel = 0
  let crouch = 0
  const sneaking = () => keys.has('ShiftLeft') || keys.has('ShiftRight')
  let hubRepeat = 0
  const pad = { x: 0, y: 0, lx: 0, ly: 0, run: false }
  // Piloto automático para las pruebas: sustituye a teclado y ratón
  let bot: { f: number; s: number; jump: boolean; fire: boolean; run?: boolean; yaw: number; pitch: number } | null = null
  let timeScale = 1
  let placing = false
  let width = 1
  let height = 1
  let typed = ''
  const KONAMI = 'ArrowUpArrowUpArrowDownArrowDownArrowLeftArrowRightArrowLeftArrowRightba'
  const look = (dx: number, dy: number, speed: number) => {
    if (flying()) {
      if (paused || stage!.over) return
      // Arrastrar lleva la nave con el dedo o el ratón
      const scale = ((2 * shipDist * Math.tan((baseFov * Math.PI) / 360)) / height) * (speed > 0.004 ? 1.25 : 1)
      pos.x += dx * scale
      pos.z += dy * scale
      return bound()
    }
    if (sprinting()) return
    if (ringOf()) {
      pitch = Math.max(-0.45, Math.min(0.4, pitch - dy * speed))
      return
    }
    yaw -= dx * speed
    pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * speed))
  }

  const STICK_RADIUS = 50
  const STICK_DEADZONE = 0.12
  const onDown = (e: PointerEvent) => {
    if (paused || warp > 0) return
    if (e.pointerType === 'mouse' && !lockFailed) {
      if (!locked()) return lock()
      fireHeld = e.button === 0
      aimCenter()
      if (stage) return act(e.button === 2, 6)
      // Como en Minecraft: izquierdo pica, derecho pone o usa, central copia el bloque; mantenidos, repiten
      if (e.button === 1) {
        e.preventDefault()
        return pickBlock()
      }
      mouseHeld = e.button
      hubRepeat = e.button === 2 ? 0.2 : 0.25
      return act(e.button === 2, 6)
    }
    const rect = canvas.getBoundingClientRect()
    const hasStick = [...touches.values()].some((touch) => touch.role === 'move')
    const role =
      e.pointerType !== 'mouse' && e.clientX - rect.left < width * 0.42 && !hasStick && !flying() ? 'move' : 'look'
    touches.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      at: performance.now(),
      moved: 0,
      role,
    })
    if (role === 'move') opts.onStick(e.clientX, e.clientY, 0, 0, true)
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
  }
  const onMove = (e: PointerEvent) => {
    const touch = touches.get(e.pointerId)
    if (!touch) return
    const dx = e.clientX - touch.x
    const dy = e.clientY - touch.y
    touch.x = e.clientX
    touch.y = e.clientY
    if (Math.abs(dx) > 140 || Math.abs(dy) > 140) return
    touch.moved += Math.abs(dx) + Math.abs(dy)
    if (touch.role === 'look') return look(dx, dy, 0.0055)
    let ox = (touch.x - touch.sx) / STICK_RADIUS
    let oy = (touch.y - touch.sy) / STICK_RADIUS
    const mag = Math.hypot(ox, oy)
    if (mag > 1) {
      ox /= mag
      oy /= mag
    }
    const clampedMag = Math.min(1, mag)
    if (clampedMag < STICK_DEADZONE) {
      stick.x = stick.y = 0
    } else {
      const norm = (clampedMag - STICK_DEADZONE) / (1 - STICK_DEADZONE)
      stick.x = (ox / clampedMag) * norm
      stick.y = -(oy / clampedMag) * norm
    }
    opts.onStick(touch.sx, touch.sy, ox * 34, oy * 34, true)
  }
  const onUp = (e: PointerEvent) => {
    fireHeld = false
    if (e.pointerType === 'mouse') mouseHeld = -1
    const touch = touches.get(e.pointerId)
    if (!touch) return
    touches.delete(e.pointerId)
    if (touch.role === 'move') {
      stick.x = stick.y = 0
      opts.onStick(0, 0, 0, 0, false)
    }
    const maxMove = e.pointerType === 'mouse' ? 10 : 16
    if (e.type !== 'pointerup' || paused || touch.moved > maxMove || performance.now() - touch.at > 380) return
    if (flying()) return
    // Toque corto: se actúa sobre lo que hay bajo el dedo
    const rect = canvas.getBoundingClientRect()
    eye.copy(camera.position)
    dir
      .set(((e.clientX - rect.left) / width) * 2 - 1, -((e.clientY - rect.top) / height) * 2 + 1, 0.5)
      .unproject(camera)
      .sub(eye)
      .normalize()
    aimFromHead()
    act(stage ? e.button === 2 : placing || e.button === 2, 7)
  }
  const onMouseMove = (e: MouseEvent) => {
    if (locked() && !paused) look(e.movementX, e.movementY, 0.0024)
  }
  const onLockChange = () => {
    if (lockFailed) return
    keys.clear()
    fireHeld = false
    opts.onLock(locked())
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    typed = (typed + e.key).slice(-KONAMI.length)
    if (!stage && (typed.endsWith(KONAMI) || typed.toLowerCase().endsWith('ibai'))) {
      typed = ''
      trigger('disco')
    }
    if (paused) return
    keys.add(e.code)
    if (e.code === 'Space') e.preventDefault()
    if ((e.code === 'KeyV' || e.code === 'F5') && !e.repeat) setView(view + 1)
    if (e.code === 'F5') e.preventDefault()
    if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) {
      const now = performance.now()
      if (now - lastForward < 300) runLatch = true
      lastForward = now
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') runLatch = true
    if ((e.code === 'KeyQ' || (e.code === 'Space' && flying())) && stage) {
      aimCenter()
      act(true, 6)
    }
    if (e.code === 'KeyE' && !stage && !e.repeat) return openCrafting(2)
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      aimCenter()
      if (stage || (raycast(eye, dir, 6) && doorAt.has(at(hit.x, hit.y, hit.z)))) act(false, 6)
    }
    const digit = /^Digit([1-9])$/.exec(e.code)
    if (digit && !stage) selectSlot(Number(digit[1]) - 1)
  }
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code)
  // La rueda recorre la barra; los trackpads mandan muchos pasos pequeños y se suman
  const onWheel = (e: WheelEvent) => {
    if (!locked() || paused || stage) return
    e.preventDefault()
    wheel += e.deltaMode ? e.deltaY * 40 : e.deltaY
    if (Math.abs(wheel) < 40) return
    selectSlot(inv.selected + Math.sign(wheel))
    wheel = 0
  }
  const onMenu = (e: Event) => e.preventDefault()
  const onContextLost = (e: Event) => e.preventDefault()

  let baseFov = 70
  let readyEmitted = false
  let flyState: {
    day: number
    doorIndex: number
    openedDoor: boolean
    startPos: Vector3
    startLook: Vector3
    midPos: Vector3
    midLook: Vector3
    endPos: Vector3
    endLook: Vector3
    elapsed: number
    duration: number
    resolve: () => void
  } | null = null
  const resize = () => {
    width = root.clientWidth || 1
    height = root.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    baseFov = camera.aspect < 1 ? 82 : 70
    if (!flyState) camera.fov = baseFov
    camera.updateProjectionMatrix()
    const half = Math.tan((baseFov * Math.PI) / 360)
    shipDist = Math.max(FIELD.hz / half, FIELD.hx / (half * camera.aspect)) * 1.1
    snowMat.uniforms.uScale.value = height * dpr
    // Evita el fotograma en negro al redimensionar el canvas (p. ej. al pasar a pantalla completa)
    if (readyEmitted) renderer.render(scene, camera)
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(root)
  resize()

  // Física: gravedad, colisiones por ejes, cintas, camas elásticas y chocolate
  let speedNow = 0
  const step = (dt: number) => {
    let f = stick.y + pad.y + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    let s = stick.x + pad.x + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    if (bot) {
      f = bot.f
      s = bot.s
    }
    if (stage?.over) f = s = 0
    const len = Math.hypot(f, s)
    if (len > 1) {
      f /= len
      s /= len
    }
    const ring = ringOf()
    if (ring) {
      ring.input(s, f, jumpHeld || keys.has('Space') || !!bot?.jump, pitch)
      vel.set(0, 0, 0)
      onGround = true
      speedNow = 0
      return
    }
    if (flying()) {
      const grip = Math.min(1, dt * 12)
      const speed = 11 * (1 + stats.speed * SPEED_STEP)
      vel.set(vel.x + (s * speed - vel.x) * grip, 0, vel.z + (-f * speed - vel.z) * grip)
      pos.x += vel.x * dt
      pos.z += vel.z * dt
      bound()
      onGround = false
      speedNow = 0
      return
    }
    const pace = stage && !stage.over && 'pace' in stage.run ? stage.run.pace : null
    // Corriendo, hacia delante también se salta
    const jump = !stage?.over && (jumpHeld || keys.has('Space') || !!bot?.jump || (pace !== null && f > 0.5))
    const bx = Math.floor(pos.x)
    const bz = Math.floor(pos.z)
    const wasLiquid = inLiquid
    inLiquid =
      get(bx, Math.floor(pos.y + 0.4), bz) === B.LIQUID ||
      get(bx, Math.floor(pos.y + 1.2), bz) === B.LIQUID ||
      (liquidLevel !== null && pos.y + 0.4 < liquidLevel)
    if (inLiquid && !wasLiquid) opts.onSound('splash')
    // En táctil se corre llevando la palanca a tope hacia delante
    const sneak = sneaking() && !inLiquid
    if (f <= 0 || sneak) runLatch = false
    const sprint = f > 0 && !sneak && (runLatch || pad.run || !!bot?.run || (stick.y > 0.92 && Math.abs(stick.x) < 0.5))
    const turbo = !!(stage && !stage.over && 'boost' in stage.run && stage.run.boost())
    const speed = inLiquid ? 2.6 : (sprint ? 7 : sneak ? 1.45 : 4.8) * (1 + stats.speed * SPEED_STEP) * (turbo ? 1.35 : 1)
    const sin = Math.sin(yaw)
    const cos = Math.cos(yaw)
    const grip = Math.min(1, dt * (onGround || inLiquid ? 14 : 4.5))
    if (pace !== null && stage?.def.lane) {
      const turn = s > 0.5 ? 1 : s < -0.5 ? -1 : 0
      if (turn && turn !== runTurn) runLane = Math.max(0, Math.min(2, runLane + turn))
      runTurn = turn
      const { x0, x1 } = stage.def.lane
      vel.x = Math.max(-13, Math.min(13, (x0 + ((x1 - x0 + 1) / 3) * (runLane + 0.5) - pos.x) * 12))
      vel.z += (-pace - vel.z) * Math.min(1, dt * 6)
    } else {
      vel.x += ((-sin * f + cos * s) * speed - vel.x) * grip
      vel.z += ((-cos * f - sin * s) * speed - vel.z) * grip
    }

    if (inLiquid) vel.y += ((jump ? 4.2 : -1.6) - vel.y) * Math.min(1, dt * 5)
    else {
      vel.y = Math.max(-40, vel.y - 28 * dt)
      // Un instante de margen tras dejar el borde: los saltos de plataforma perdonan un poco
      if (jump && sinceGround < 0.12 && vel.y <= 0.01) {
        vel.y = turbo ? 9.4 : 8.7
        sinceGround = 1
        opts.onSound('jump')
      }
    }

    let pushX = 0
    let pushZ = 0
    if (onGround) {
      const under = get(bx, Math.floor(pos.y - 0.1), bz)
      if (under === B.BELT_XP) pushX = BELT.speed
      else if (under === B.BELT_XN) pushX = -BELT.speed
      else if (under === B.BELT_ZP) pushZ = BELT.speed
      else if (under === B.BELT_ZN) pushZ = -BELT.speed
    }

    let bumped = false
    const wantX = pos.x + (vel.x + pushX) * dt
    const wantZ = pos.z + (vel.z + pushZ) * dt
    // Agachado no se cae por los bordes
    const edge = sneak && onGround
    if (hits(wantX, pos.y, pos.z)) {
      bumped = true
      vel.x = 0
    } else if (edge && !hits(wantX, pos.y - 0.6, pos.z)) vel.x = 0
    else pos.x = wantX
    if (hits(pos.x, pos.y, wantZ)) {
      bumped = true
      vel.z = 0
    } else if (edge && !hits(pos.x, pos.y - 0.6, wantZ)) vel.z = 0
    else pos.z = wantZ
    if (bumped) runLatch = false
    crouch += ((sneak ? 1 : 0) - crouch) * Math.min(1, dt * 14)

    const wasGround = onGround
    onGround = false
    const wantY = pos.y + vel.y * dt
    if (!hits(pos.x, wantY, pos.z)) pos.y = wantY
    else if (vel.y < 0) {
      pos.y = Math.floor(wantY) + 1
      let bouncy = false
      for (const ox of [-HALF, HALF]) {
        for (const oz of [-HALF, HALF]) {
          if (get(Math.floor(pos.x + ox), pos.y - 1, Math.floor(pos.z + oz)) === B.BOUNCE) bouncy = true
        }
      }
      onGround = !bouncy
      vel.y = bouncy ? 19.5 : 0
      if (bouncy) opts.onSound('bounce')
    } else {
      pos.y = Math.floor(wantY + TALL) - TALL - 0.001
      vel.y = 0
    }
    if (!onGround && stage && 'ride' in stage.run && stage.run.ride(pos, vel, HALF)) {
      onGround = true
    }
    sinceGround = onGround ? 0 : sinceGround + dt

    // Salto automático ante un escalón de un bloque
    const canHop = (onGround || wasGround) && !inLiquid && vel.y <= 0
    if (bumped && len > 0.2 && canHop && !hits(wantX, pos.y + 1.05, wantZ)) vel.y = 8.7
    speedNow = onGround ? Math.hypot(vel.x, vel.z) : 0
    if (vel.lengthSq() > 0.01) dirty = true

    if (stage) {
      // Caerse al vacío cuesta un corazón y devuelve al último punto de control
      if (pos.y < -12 && !stage.over) {
        pos.copy(stage.check)
        vel.set(0, 0, 0)
        damage(0, 0, true)
      }
      return
    }
    if (pos.y < -14) respawn()
    if (onGround && Math.hypot(pos.x - SPOT.isle[0], pos.z - SPOT.isle[2]) < 6) triggerOnce('isle')
    if (onGround && Math.hypot(pos.x - SPOT.brunch[0], pos.z - SPOT.brunch[2]) < 6) triggerOnce('brunch')
    if (onGround && !supplySeen && supplyAt.some(([x, z]) => Math.hypot(pos.x - x, pos.z - z) < 6)) {
      supplySeen = true
      opts.onStage({ type: 'say', text: 'Zona de obras: el almacén te da material sin límite y aquí hay sitio para construir' })
    }

    for (let i = 0; i < world.coins.length; i++) {
      if (coinTaken[i]) continue
      const c = world.coins[i]
      const dx = c[0] - pos.x
      const dy = c[1] - (pos.y + 0.9)
      const dz = c[2] - pos.z
      if (dx * dx + dy * dy + dz * dz < 1.7) {
        coinTaken[i] = true
        propBatch.setVisibleAt(coinIds[i], false)
        dirty = true
        burstBlock(c[0] - 0.5, c[1] - 0.5, c[2] - 0.5, B.GOLD, 14)
        opts.onCoins(coinCount(), world.coins.length, true)
      }
    }
    for (let i = 0; i < world.relics.length; i++) {
      if (relicTaken[i]) continue
      const c = world.relics[i]
      const dx = c[0] - pos.x
      const dy = c[1] - (pos.y + 0.9)
      const dz = c[2] - pos.z
      if (dx * dx + dy * dy + dz * dz < 2.25) {
        relicTaken[i] = true
        propBatch.setVisibleAt(relicIds[i], false)
        burst(c[0] - 0.5, c[1] - 0.5, c[2] - 0.5, 0.13, 0.78, 0.69, 24)
        opts.onRelic(i)
      }
    }

    // Acercarse a una puerta abierta del todo lleva a su fase: no hace falta atinar con el hueco
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]
      if (!isOpen(slot.day) || Math.abs(doorAngle[i] - OPEN_ANGLE) > 0.15 || Math.abs(pos.y - slot.y) > 1) continue
      const dx = pos.x - slot.cx
      const dz = pos.z - slot.cz
      if (dx * dx + dz * dz < 36) stages.preload(slot.day)
      const front = dx * slot.nx + dz * slot.nz
      if (front < -0.6 || front > 1.2 || Math.abs(dx * slot.nz - dz * slot.nx) > slot.w / 2 + 0.3) continue
      warp = 0.5
      warpDay = slot.day
      vel.set(0, 0, 0)
      opts.onStage({ type: 'warp', day: warpDay })
      break
    }

    if (pos.y < 13 && Math.abs(pos.x - SPOT.dragon[0]) < 4.4 && Math.abs(pos.z - SPOT.dragon[2]) < 4.4) triggerOnce('dragon')
    if (inLiquid && pos.y > 27.5) triggerOnce('vat')
    if (pos.y > SPOT.crown[1] - 0.5 && Math.abs(pos.x - SPOT.crown[0]) < 2.6 && Math.abs(pos.z - SPOT.crown[2]) < 2.6) triggerOnce('crown')
  }

  // Sombras en tiempo real cerca de la cámara; más lejos quedan las horneadas.
  // Se pintan las caras traseras para que una cara no se sombree a sí misma
  const SHADOW_HALF = 40
  const SHADOW_REACH = 120
  const sunCam = new OrthographicCamera(-SHADOW_HALF, SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, 1, SHADOW_REACH * 2)
  sunCam.layers.set(SHADOW_LAYER)
  const shadowMat = new MeshBasicMaterial({ side: BackSide, colorWrite: false, fog: false })
  const shadowBias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  const focus = new Vector3()
  let shadows = !lite
  let shadowDirty = true
  disposables.push(shadowMat)
  // Los shaders se enlazan en paralelo; la pasada de sombras usa otro material y otro destino
  const compileShaders = () => {
    const ready: Promise<unknown>[] = [renderer.compileAsync(scene, camera)]
    if (shadows) {
      const casters: [Mesh, Mesh['material']][] = []
      scene.traverse((obj) => {
        const mesh = obj as Mesh
        if (mesh.isMesh && obj.layers.test(sunCam.layers)) casters.push([mesh, mesh.material])
      })
      const root = new Group()
      root.traverse = (callback) => {
        for (const [mesh] of casters) callback(mesh)
      }
      for (const [mesh] of casters) mesh.material = shadowMat
      renderer.setRenderTarget(shadowTarget)
      ready.push(renderer.compileAsync(root, sunCam, scene))
      renderer.setRenderTarget(null)
      for (const [mesh, material] of casters) mesh.material = material
    }
    return Promise.race([Promise.all(ready), wait(4000)])
  }
  // Precompila matFoe y SpriteMaterial al arrancar para evitar tirones en el primer golpe a un jefe
  if (!preview) {
    const warmFoe = new Mesh(handCubeGeo, matFoe)
    warmFoe.position.set(0, -999, 0)
    const warmSpriteMat = new SpriteMaterial({ map: glowTex, transparent: true, depthTest: false, depthWrite: false, fog: false })
    const warmSprite = new Sprite(warmSpriteMat)
    warmSprite.position.set(0, -999, 0)
    scene.add(warmFoe, warmSprite)
    await compileShaders()
    scene.remove(warmFoe, warmSprite)
    warmSpriteMat.dispose()
  } else {
    await compileShaders()
  }

  let lastShadow = -Infinity
  const shadowEye = new Vector3()
  const shadowRotation = new Quaternion()
  const renderShadows = (now: number) => {
    light.uShadowOn.value = shadows && !flying() ? 1 : 0
    blobMat.opacity = light.uShadowOn.value ? 0.3 : 0.45
    if (!light.uShadowOn.value) return
    // Mantén las sombras al día al mover la cámara o editar bloques. En reposo basta con animarlas.
    const movingCamera = camera.position.distanceToSquared(shadowEye) > 0.0004 ||
      Math.abs(camera.quaternion.dot(shadowRotation)) < 0.99999
    let hz = movingCamera || stage ? 60 : 20
    if (isMobile) hz = Math.min(hz, 30)
    if (!flyState && (paused || preview)) hz = preview ? 10 : 5
    if (!shadowDirty && now - lastShadow < 1000 / hz - 0.5) return
    lastShadow = now
    shadowEye.copy(camera.position)
    shadowRotation.copy(camera.quaternion)
    shadowDirty = false
    // Centrada por delante de la cámara y ajustada a la rejilla de texels para que no tiemble
    const ry = camera.rotation.y
    focus.set(camera.position.x - Math.sin(ry) * SHADOW_HALF * 0.4, pos.y, camera.position.z - Math.cos(ry) * SHADOW_HALF * 0.4)
    sunCam.position.copy(focus).add(sunDir)
    sunCam.lookAt(focus)
    sunCam.updateMatrixWorld()
    const e = sunCam.matrixWorld.elements
    const texel = (SHADOW_HALF * 2) / shadowSize
    const fx = focus.x * e[0] + focus.y * e[1] + focus.z * e[2]
    const fy = focus.x * e[4] + focus.y * e[5] + focus.z * e[6]
    const dx = Math.round(fx / texel) * texel - fx
    const dy = Math.round(fy / texel) * texel - fy
    focus.set(focus.x + e[0] * dx + e[4] * dy, focus.y + e[1] * dx + e[5] * dy, focus.z + e[2] * dx + e[6] * dy)
    sunCam.position.copy(focus).addScaledVector(sunDir, SHADOW_REACH)
    sunCam.updateMatrixWorld()

    const ghost = !preview && !avatar.visible
    if (ghost) avatar.visible = true
    scene.overrideMaterial = shadowMat
    renderer.setRenderTarget(shadowTarget)
    renderer.render(scene, sunCam)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
    if (ghost) avatar.visible = false
    light.uShadowMatrix.value.multiplyMatrices(shadowBias, sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse)
  }

  // Recorrido automático de cámara para el fondo de la portada y vuelo directo hacia una puerta
  const TOUR_POINTS: readonly [number, number, number, number, number, number][] = [
    [64, 17, 108, 64, 12.5, 64],
    [94, 21.5, 96, 78, 15, 76],
    [116, 20, 74, 96, 12, 76],
    [92, 24.5, 38, 64, 13, 64],
    [36, 21, 44, 64, 12.5, 64],
    [32, 17.5, 84, 64, 13, 64],
  ]
  const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
    const t2 = t * t
    const t3 = t2 * t
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    )
  }
  const sampleTour = (progress: number, outPos: Vector3, outLook: Vector3) => {
    const n = TOUR_POINTS.length
    const scaled = (((progress % 1) + 1) % 1) * n
    const i1 = Math.floor(scaled) % n
    const f = scaled - Math.floor(scaled)
    const p0 = TOUR_POINTS[(i1 - 1 + n) % n]
    const p1 = TOUR_POINTS[i1]
    const p2 = TOUR_POINTS[(i1 + 1) % n]
    const p3 = TOUR_POINTS[(i1 + 2) % n]
    outPos.set(
      catmull(p0[0], p1[0], p2[0], p3[0], f),
      catmull(p0[1], p1[1], p2[1], p3[1], f),
      catmull(p0[2], p1[2], p2[2], p3[2], f)
    )
    outLook.set(
      catmull(p0[3], p1[3], p2[3], p3[3], f),
      catmull(p0[4], p1[4], p2[4], p3[4], f),
      catmull(p0[5], p1[5], p2[5], p3[5], f)
    )
  }
  const tourPos = new Vector3()
  const tourLook = new Vector3()
  const flyPos = new Vector3()
  const flyLook = new Vector3()

  // Bucle
  const point = { x: 0, z: 0 }
  let last = 0
  let lastPausedRender = 0
  let time = 0
  let slow = 0
  let frames = 0
  let skyClock = 0

  const frame = (now: number) => {
    // Durante el vuelo hacia una puerta y la entrada a una fase se recupera la cadencia completa.
    const idle = (paused || preview) && !flyState && warp <= 0 && !pending.size && readyEmitted
    if (idle) {
      const hz = preview ? (reducedMotion ? 2 : lite ? 15 : 30) : 15
      const interval = 1000 / hz
      if (now - lastPausedRender < interval - 0.5) return
      // Conserva la fracción de fotograma en pantallas de 90/120/144 Hz.
      lastPausedRender = Math.max(lastPausedRender + interval, now - interval / 2)
    } else lastPausedRender = now
    const dt = Math.min(idle ? 0.1 : 0.05, (now - last) / 1000 || 0.016)
    last = now
    time += dt

    // Si el dispositivo no llega, se baja la resolución antes que los fps
    if (!paused && frames++ > 30) {
      slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 1)
      const threshold = isMobile ? 28 : 45
      if (slow > threshold && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25)
        renderer.setPixelRatio(dpr)
        resize()
        slow = 0
      } else if (slow > threshold && shadows) {
        // Último recurso: solo las sombras horneadas
        shadows = false
        slow = 0
      } else if (isMobile && slow > threshold && dpr > 0.75) {
        dpr = 0.75
        renderer.setPixelRatio(dpr)
        resize()
        slow = 0
      }
    }

    for (let n = 0; n < timeScale; n++) {
      if (warp > 0) {
        warp -= dt
        if (warp <= 0) void enterStage(warpDay)
      } else if (!paused && !loadingStage) {
        if (bot) {
          yaw = bot.yaw
          pitch = bot.pitch
        } else if ((pad.lx || pad.ly) && !flying()) look(pad.lx * dt, pad.ly * dt * 0.8, 3.2)
        step(dt)
        if (stage) {
          stage.invuln -= dt
          if (!stage.over) {
            if (stage.shield > 0 && (stage.shield -= dt) <= 0) {
              opts.onSound('checkpoint')
              emitHud({ shield: true })
            }
            blobCount = 0
            stage.run.update(dt)
            blobStage = blobCount
            if (bot?.fire) {
              eye.set(pos.x, pos.y + EYE, pos.z)
              dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
              act(false, 6)
            } else if ((fireHeld && locked() && stage.def.weapon === 'snow') || (actionHeld && !flying())) {
              aimCenter()
              act(false, 6)
            }
          }
        } else if (actionHeld || placeHeld || (mouseHeld >= 0 && locked())) {
          hubRepeat -= dt
          if (hubRepeat <= 0) {
            const putting = mouseHeld >= 0 ? mouseHeld === 2 : placing || placeHeld
            hubRepeat = mouseHeld >= 0 ? (putting ? 0.2 : 0.25) : 0.28
            aimCenter()
            act(putting, 6)
          }
        }
      }
    }

    const space = flying()
    const ring = preview ? null : ringOf()
    let bob = 0
    if (preview) {
      if (flyState) {
        flyState.elapsed += dt
        const raw = Math.min(1, flyState.elapsed / flyState.duration)
        // Al acercarse, la puerta 3D se abre de par en par y aparece su portal interior
        if (!flyState.openedDoor && raw >= 0.36) {
          flyState.openedDoor = true
          const state = states[flyState.day] ?? 'locked'
          if (state !== 'locked') {
            doorGoal[flyState.doorIndex] = OPEN_ANGLE
            if (state !== 'opened' && state !== 'done') {
              setState(flyState.day, 'opened')
            }
          }
        }
        const SPLIT = 0.68
        if (raw < SPLIT) {
          // Fase 1: descenso en arco cinematográfico hasta quedar frente a la puerta
          const u = raw / SPLIT
          const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
          flyPos.lerpVectors(flyState.startPos, flyState.midPos, ease)
          flyPos.y += Math.sin(u * Math.PI) * 4.5
          flyLook.lerpVectors(flyState.startLook, flyState.midLook, ease)
        } else {
          // Fase 2: empuje directo atravesando la puerta abierta hacia el portal
          const u = (raw - SPLIT) / (1 - SPLIT)
          const ease = u * u
          flyPos.lerpVectors(flyState.midPos, flyState.endPos, ease)
          flyLook.lerpVectors(flyState.midLook, flyState.endLook, ease)
        }
        camera.position.copy(flyPos)
        camera.lookAt(flyLook)
        pos.set(flyPos.x, Math.max(G, flyPos.y - 4), flyPos.z)
        const warpT = raw < SPLIT ? 0 : (raw - SPLIT) / (1 - SPLIT)
        const targetFov = baseFov + Math.pow(warpT, 1.8) * 26
        if (Math.abs(targetFov - camera.fov) > 0.05) {
          camera.fov = targetFov
          camera.updateProjectionMatrix()
        }
        if (raw >= 1) {
          const doneFly = flyState.resolve
          flyState = null
          doneFly()
        }
      } else {
        const progress = reducedMotion ? 0.04 : (time * 0.018) % 1
        sampleTour(progress, tourPos, tourLook)
        camera.position.copy(tourPos)
        camera.lookAt(tourLook)
        pos.set(tourPos.x, G, tourPos.z)
      }
      avatar.visible = false
      hand.visible = false
    } else {
      // Cámara con balanceo al andar, sacudidas y un poco más de campo de visión al correr
      stride += speedNow * dt * (reducedMotion ? 0 : 1)
      shake = Math.max(0, shake - dt * 1.8)
      bob = Math.sin(stride * 1.9) * 0.035
      const jolt = reducedMotion ? 0 : shake * 0.3
      const eyeY = EYE * grown() - crouch * 0.3
      camera.position.set(
        pos.x + (Math.random() - 0.5) * jolt,
        pos.y + eyeY + bob + (Math.random() - 0.5) * jolt,
        pos.z + (Math.random() - 0.5) * jolt
      )
      camera.rotation.set(pitch, yaw, 0)
      if (ring) {
        if (!ringShown) showRing()
        const v = ring.view
        camera.position.set(v.x + (Math.random() - 0.5) * jolt, v.y + (Math.random() - 0.5) * jolt, v.z + (Math.random() - 0.5) * jolt)
        camera.rotation.set(v.pitch, v.yaw, v.roll)
      } else if (space) {
        camera.position.set(
          FIELD.x + (Math.random() - 0.5) * jolt * 3,
          FIELD.y + shipDist,
          FIELD.z + shipDist * 0.1 + (Math.random() - 0.5) * jolt * 3
        )
        camera.rotation.set(-Math.PI / 2 + 0.1, 0, 0)
      } else if (view) {
        // La cámara se aleja del jugador hasta donde le dejen los bloques
        lookDir(camDir).multiplyScalar(view === 1 ? -1 : 1)
        p.set(pos.x, pos.y + eyeY + 0.15, pos.z)
        const far = CAM_DIST * grown()
        const room = raycast(p, camDir, far + 0.4) ? Math.max(0.2, hit.dist - 0.4) : far
        camDist = room < camDist ? room : camDist + (room - camDist) * Math.min(1, dt * 6)
        camera.position.addScaledVector(camDir, camDist)
        camera.position.y += 0.15 - bob
        if (view === 2) camera.rotation.set(-pitch, yaw + Math.PI, 0)
      }
      avatar.visible = !space && !ring && view > 0 && camDist > 0.9
      const fov = baseFov + (speedNow > 5.5 ? 7 : 0) + (warp > 0 ? (0.5 - warp) * 70 : 0)
      if (Math.abs(fov - camera.fov) > 0.05) {
        camera.fov += (fov - camera.fov) * Math.min(1, dt * 8)
        camera.updateProjectionMatrix()
      }
    }

    // Mano: golpe de espada, retroceso del lanzabolas o gesto de picar
    swing = Math.min(1, swing + dt * 5.5)
    const arc = Math.sin(swing * Math.PI)
    const sway = Math.sin(stride * 0.95) * 0.012
    const weapon = stage?.def.weapon
    // También en primera persona solo si proyecta sombra
    if (!preview && !space && (avatar.visible || shadows)) {
      const moveSpeed = Math.hypot(vel.x, vel.z)
      const goal = onGround ? Math.min(1, moveSpeed / 4.8) : inLiquid ? 0.5 : 0.35
      gait += (goal - gait) * Math.min(1, dt * 10)
      const cycle = onGround ? stride * 0.95 : time * (inLiquid ? 5 : 0)
      const walk = (onGround || inLiquid ? Math.sin(cycle) : 1) * gait * (reducedMotion ? 0 : 1)
      avatar.position.set(pos.x, pos.y + Math.abs(Math.sin(cycle)) * gait * 0.04, pos.z)
      avatar.scale.setScalar(grown())
      avatar.rotation.y = yaw + Math.PI
      head.rotation.x = -pitch * 0.6
      legL.rotation.x = walk * 0.75
      legR.rotation.x = -walk * 0.75
      armL.rotation.x = -walk * 0.75
      armL.rotation.z = -0.06
      armR.rotation.z = 0.06
      if (weapon === 'snow') armR.rotation.x = -Math.PI / 2 - pitch + arc * 0.25
      else if (weapon === 'sword') armR.rotation.x = -0.7 + arc * 0.5 - Math.sin(swing * Math.PI * 2) * 1.3
      else armR.rotation.x = (held.visible ? -0.45 : walk * 0.75) - arc * 1.1
      if (!stage && selfEmoteTimer > 0 && selfEmote) {
        selfEmoteTimer = Math.max(0, selfEmoteTimer - dt)
        const t = 2.6 - selfEmoteTimer
        const motion = opts.reducedMotion ? 0 : 1
        if (selfEmote === 'wave') {
          armR.rotation.x = -2.5
          armR.rotation.z = 0.35 + Math.sin(t * 14) * 0.45 * motion
        } else if (selfEmote === 'dance') {
          avatar.rotation.y += Math.sin(t * 7) * 0.55 * motion
          avatar.position.y += Math.abs(Math.sin(t * 10)) * 0.22 * motion
          armL.rotation.x = -1.6 + Math.sin(t * 10) * 0.7 * motion
          armR.rotation.x = -1.6 - Math.sin(t * 10) * 0.7 * motion
          armL.rotation.z = -0.45
          armR.rotation.z = 0.45
        } else if (selfEmote === 'celebrate') {
          avatar.position.y += Math.abs(Math.sin(t * 8)) * 0.45 * motion
          armL.rotation.x = -2.7
          armR.rotation.x = -2.7
          armL.rotation.z = -0.28
          armR.rotation.z = 0.28
        } else if (selfEmote === 'gg') {
          armR.rotation.x = -2.15
          armR.rotation.z = -0.15
        }
        if (selfEmoteTimer <= 0) selfEmote = null
      }
    }
    if (!preview) {
      if (weapon === 'sword') {
        hand.position.set(0.4 - arc * 0.3 + sway, -0.36 + bob * 0.4, -0.7)
        hand.rotation.set(-0.35 - arc * 1.5, -0.2, -0.35 + arc * 0.9)
        hand.scale.setScalar(0.6)
      } else if (weapon === 'snow') {
        hand.position.set(0.3 + sway, -0.26 + bob * 0.4, -0.5 + arc * 0.09)
        hand.rotation.set(arc * 0.2, 0.1, 0)
        hand.scale.setScalar(0.7)
      } else {
        hand.position.set(0.42 + sway, -0.4 + bob * 0.4 - arc * 0.12, -0.72 - arc * 0.15)
        hand.rotation.set(0.25 - arc * 0.8, 0.7, 0.08)
        hand.scale.setScalar(0.15)
      }
    }

    saveClock += dt
    if (saveClock > 3) {
      saveClock = 0
      if (dirty) persist()
    }
    skyClock += dt
    if (skyClock > 20) {
      skyClock = 0
      if (!ring) updateSky()
    }
    skyUniforms.uTime.value = time
    if (clouds.visible) clouds.position.x = 64 + ((time * 1.1) % CLOUD_PERIOD) - CLOUD_PERIOD * 0.5
    lamp.value.copy(lampBase).multiplyScalar(1 + Math.sin(time * 3.1) * 0.035)
    if (ring) lightRing(ring.view)
    stripes.offset.y = (time * 1.2) % 1

    // Un trozo del mundo por frame, el más cercano primero
    if (pending.size) {
      let best = -1
      let near = Infinity
      for (const ci of pending) {
        const dx = ((ci % CHUNKS_X) + 0.5) * CHUNK - pos.x
        const dz = (Math.floor(ci / CHUNKS_X) + 0.5) * CHUNK - pos.z
        const d = dx * dx + dz * dz
        if (d < near) {
          near = d
          best = ci
        }
      }
      pending.delete(best)
      buildChunk(best)
    }
    blobCount = stage ? blobStage : 0
    blob(pos.x, pos.y, pos.z, 0.42)
    if (!stage) peers.update(dt, time, blob, camera.position)

    if (bitsAlive > 0) {
      bits.visible = true
      bitsAlive -= dt
      for (let i = 0; i < BITS; i++) {
        if (bitLife[i] <= 0) continue
        bitLife[i] -= dt
        bitVel[i * 3 + 1] -= 16 * dt
        bitPos[i * 3] += bitVel[i * 3] * dt
        bitPos[i * 3 + 1] += bitVel[i * 3 + 1] * dt
        bitPos[i * 3 + 2] += bitVel[i * 3 + 2] * dt
        if (bitLife[i] <= 0) bitPos[i * 3 + 1] = -999
      }
      bitGeo.attributes.position.needsUpdate = true
      if (bitsAlive <= 0) bits.visible = false
    }

    outline.visible = false
    if (!stage) {
      if ((locked() || isMobile) && !paused && view !== 2) {
        aimCenter()
        if (raycast(eye, dir, 6) && !doorAt.has(at(hit.x, hit.y, hit.z))) {
          outline.visible = true
          outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
        }
      }

      for (let i = 0; i < GIFTS; i++) {
        beltPoint(time * BELT.speed + i * (BELT.length / GIFTS), point)
        m4.makeTranslation(point.x, 8, point.z)
        propBatch.setMatrixAt(giftBodyIds[i], m4)
        propBatch.setMatrixAt(giftRibbonIds[i], m4)
        blob(point.x, 8, point.z, 0.55)
      }

      q.setFromAxisAngle(UP, time * 2.4)
      for (let i = 0; i < world.coins.length; i++) {
        if (coinTaken[i]) continue
        const c = world.coins[i]
        const dx = c[0] - pos.x
        const dz = c[2] - pos.z
        propBatch.setMatrixAt(coinIds[i], m4.compose(p.set(c[0], c[1] + Math.sin(time * 2 + i) * 0.12, c[2]), q, one))
        if (dx * dx + dz * dz < 1296) blob(c[0], c[1], c[2], 0.28)
      }

      q.setFromAxisAngle(UP, -time * 1.6)
      for (let i = 0; i < world.relics.length; i++) {
        if (relicTaken[i]) continue
        const c = world.relics[i]
        const dx = c[0] - pos.x
        const dz = c[2] - pos.z
        scale.setScalar(1.1 + Math.sin(time * 4 + i) * 0.08)
        propBatch.setMatrixAt(relicIds[i], m4.compose(p.set(c[0], c[1] + Math.sin(time * 1.7 + i) * 0.18, c[2]), q, scale))
        if (dx * dx + dz * dz < 1296) blob(c[0], c[1] - 0.6, c[2], 0.4)
      }

      for (let i = 0; i < slots.length; i++) {
        const rattling = doorRattle[i] > 0
        if (!rattling && Math.abs(doorGoal[i] - doorAngle[i]) < 0.001) continue
        if (rattling) {
          doorRattle[i] = Math.max(0, doorRattle[i] - dt)
          doorAngle[i] = -Math.abs(Math.sin(doorRattle[i] * 22)) * 0.16 * (doorRattle[i] / 0.6)
        } else doorAngle[i] += (doorGoal[i] - doorAngle[i]) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4))
        writeDoor(i)
      }

      fx.planeBoost = Math.max(0, fx.planeBoost - dt)
      planeAngle += dt * (fx.planeBoost > 0 ? 1.5 : 0.3)
      planePos.set(SPOT.center[0] + Math.cos(planeAngle) * 30, 43 + Math.sin(time * 0.8), SPOT.center[2] - Math.sin(planeAngle) * 30)
      let planeRollX = -0.3
      if (fx.planeRoll >= 0) {
        fx.planeRoll += dt / 1.2
        planeRollX = -0.3 + Math.min(1, fx.planeRoll) * Math.PI * 2
        if (fx.planeRoll >= 1) fx.planeRoll = -1
      }
      q.setFromAxisAngle(UP, planeAngle + Math.PI / 2)
      q2.setFromAxisAngle(p.set(1, 0, 0), planeRollX)
      q.multiply(q2)
      propBatch.setMatrixAt(planeId, m4.compose(planePos, q, one))

      // Ibai asoma del regalo y sigue al jugador con la mirada
      fx.big = Math.max(0, fx.big - dt)
      let hop = 0
      if (fx.jump >= 0) {
        fx.jump += dt * 2.2
        hop = Math.sin(Math.min(1, fx.jump) * Math.PI) * 1.6
        if (fx.jump >= 1) fx.jump = -1
      }
      const size = fx.big > 0 ? 4.5 : 1.7
      ibaiScale += (size - ibaiScale) * Math.min(1, dt * 6)
      q.setFromAxisAngle(UP, Math.atan2(pos.x - SPOT.ibai[0], pos.z - SPOT.ibai[2]))
      propBatch.setMatrixAt(ibaiId, m4.compose(p.set(SPOT.ibai[0], SPOT.ibai[1] + Math.sin(time * 1.6) * 0.25 + hop, SPOT.ibai[2]), q, scale.setScalar(ibaiScale)))

      if (figureBatch && !(reducedMotion && figuresPlaced)) {
        for (let i = 0; i < slots.length; i++) placeFigure(i)
        figuresPlaced = true
      }

      const gp = galletinAt(time, galletinPose)
      galletin.visible = !!gp
      if (gp) {
        const ground = groundAt(gp.x, gp.z)
        const hop = reducedMotion ? 0 : gp.hop
        galletin.position.set(gp.x, ground + hop + 0.55 * gp.size, gp.z)
        galletin.quaternion.setFromAxisAngle(UP, gp.yaw)
        if (gp.flip && !reducedMotion) galletin.quaternion.multiply(q2.setFromAxisAngle(p.set(1, 0, 0), gp.flip))
        galletin.scale.setScalar(1.15 * Math.max(0.01, gp.size))
        blob(gp.x, ground, gp.z, 0.45 * gp.size)
        if (Math.hypot(pos.x - gp.x, pos.z - gp.z) < 1.6 && Math.abs(pos.y - ground) < 2) triggerOnce('galletin')
      } else galletin.position.y = -100

      // El yeti mira a quien entra en el iglú y da saltitos de alegría
      const near = Math.hypot(pos.x - SPOT.yeti[0], pos.z - SPOT.yeti[2]) < 4.6 && pos.y < SPOT.yeti[1] + 4
      if (near) triggerOnce('yeti')
      yeti.rotation.y = near ? Math.atan2(pos.x - SPOT.yeti[0], pos.z - SPOT.yeti[2]) : -Math.PI / 2
      yeti.position.y = SPOT.yeti[1] + (near && !reducedMotion ? Math.abs(Math.sin(time * 6)) * 0.3 : 0)
      yeti.scale.set(1.1, 1.1 * (1 + Math.sin(time * 2) * 0.03), 1.1)

      // El jurado se gira hacia quien pisa su isla y da saltitos con el 10 en alto
      const fan = Math.hypot(pos.x - SPOT.brunch[0], pos.z - SPOT.brunch[2]) < 7 && pos.y > G - 2
      let judgeTurn = ((fan ? Math.atan2(pos.x - SPOT.judge[0], pos.z - SPOT.judge[2]) : 0) - judge.rotation.y + Math.PI) % (Math.PI * 2) - Math.PI
      if (judgeTurn < -Math.PI) judgeTurn += Math.PI * 2
      judge.rotation.y += judgeTurn * Math.min(1, dt * 6)
      judge.position.y = SPOT.judge[1] + (fan && !reducedMotion ? Math.abs(Math.sin(time * 5)) * 0.22 : 0)
      blob(SPOT.judge[0], SPOT.judge[1], SPOT.judge[2], 0.45)

      // Streamers escondidos en sus habitaciones subterráneas: solo animar si el jugador está cerca del subsuelo
      if (pos.y < G + 2) {
        for (let i = 0; i < streamers.length; i++) {
          const s = streamers[i]
          const inRoom = Math.hypot(pos.x - s.spot[0], pos.z - s.spot[2]) < 5.2 && pos.y < G - 1.5
          if (inRoom) triggerOnce(s.id)
          const targetYaw = inRoom ? Math.atan2(pos.x - s.spot[0], pos.z - s.spot[2]) : Math.PI
          let sDiff = ((targetYaw - s.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI
          if (sDiff < -Math.PI) sDiff += Math.PI * 2
          s.group.rotation.y += sDiff * Math.min(1, dt * 8)
          const sHop = !reducedMotion && inRoom ? Math.abs(Math.sin(time * 8.5 + i)) * 0.14 : 0
          s.group.position.y = s.spot[1] + sHop
          s.group.scale.set(1.06, 1.06 * (1 + Math.sin(time * (inRoom ? 10 : 3.5) + i) * (inRoom ? 0.045 : 0.02)), 1.06)
          blob(s.spot[0], s.spot[1], s.spot[2], 0.5)
        }
      }

      // Papá Noel junto a la próxima puerta en abrirse: saluda y cuenta cuánto falta
      santa.visible = santaDay > 0
      if (santaDay > 0) {
        const dist = Math.hypot(pos.x - santaBase.x, pos.z - santaBase.z)
        const close = dist < 4.4 && Math.abs(pos.y - santaBase.y) < 3
        const look = dist < 10 && Math.abs(pos.y - santaBase.y) < 4
        if (santaTalkTimer > 0) santaTalkTimer = Math.max(0, santaTalkTimer - dt)
        if (santaCooldown > 0) santaCooldown = Math.max(0, santaCooldown - dt)
        if (dist > 7.5) santaCooldown = Math.min(santaCooldown, 1.5)
        if (close && santaCooldown <= 0) talkSanta()
        const targetYaw = look ? Math.atan2(pos.x - santaBase.x, pos.z - santaBase.z) : santaBaseYaw
        let diff = ((targetYaw - santa.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI
        if (diff < -Math.PI) diff += Math.PI * 2
        santa.rotation.y += diff * Math.min(1, dt * 6)
        const talking = santaTalkTimer > 0
        const hop = !reducedMotion && (talking || close) ? Math.abs(Math.sin(time * (talking ? 9 : 4.5))) * (talking ? 0.24 : 0.08) : 0
        santa.position.set(santaBase.x, santaBase.y + hop, santaBase.z)
        santaBody.scale.set(1.05, 1.05 * (1 + Math.sin(time * (talking ? 12 : 2.4)) * (talking ? 0.06 : 0.025)), 1.05)
        blob(santaBase.x, santaBase.y, santaBase.z, 0.55)
        santaBubble.visible = dist < 22
        if (santaBubble.visible) {
          const remaining = Math.max(0, santaUnlockAt - Date.now())
          paintSantaBubble(santaDay, remaining)
          santaBubble.position.y = 2.54 + (reducedMotion ? 0 : Math.sin(time * 2.5) * 0.06)
        }
        const bScale = talking ? 1.08 : 1
        santaBubble.scale.set(SANTA_BUBBLE_W * bScale, SANTA_BUBBLE_H * bScale, 1)
      }

      const dragonY = SPOT.dragon[1] + Math.sin(time * 1.4) * 0.3
      q.setFromAxisAngle(UP, Math.atan2(pos.x - SPOT.dragon[0], pos.z - SPOT.dragon[2]))
      propBatch.setMatrixAt(dragonId, m4.compose(p.set(SPOT.dragon[0], dragonY, SPOT.dragon[2]), q, scale.setScalar(1.5)))
      blob(SPOT.dragon[0], dragonY, SPOT.dragon[2], 1.5)

      if (fx.gold > 0) {
        fx.gold -= dt
        if (fx.gold <= 0) paintGifts(false)
      }
    }
    if (fx.disco > 0) {
      fx.disco -= dt
      if (fx.disco > 0) mat.color.setHSL((time * 0.6) % 1, 1, 0.62)
      else mat.color.set(0xffffff)
      matProp.color.copy(mat.color)
    }

    drawBlobs()
    renderShadows(now)
    renderer.render(scene, camera)
    if (!readyEmitted) {
      readyEmitted = true
      opts.onReady?.()
    }
  }

  // Solo se renderiza con la pestaña visible y la fábrica en pantalla
  let onScreen = true
  let running = false
  const sync = () => {
    const should = onScreen && !document.hidden
    if (should === running) return
    running = should
    lastPausedRender = last = performance.now()
    renderer.setAnimationLoop(should ? frame : null)
  }
  const onHide = () => {
    if (document.hidden) persist()
    sync()
  }
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    sync()
  })
  visibility.observe(root)

  canvas.addEventListener('webglcontextlost', onContextLost)
  document.addEventListener('visibilitychange', onHide)
  if (!preview) {
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('contextmenu', onMenu)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('pointerlockchange', onLockChange)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pagehide', persist)
  }
  sync()

  if (preview) {
    hand.visible = false
    avatar.visible = false
  } else {
    setHand()
    opts.onView?.(view)
    emitInventory()
  }
  syncFurniture()
  opts.onCoins(coinCount(), world.coins.length, false)

  return {
    setState,
    setNextDoor,
    getPose(): LocalPose {
      return {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        yaw,
        pitch,
        speed: speedNow,
        onGround,
        inLiquid,
        inStage: Boolean(stage),
      }
    },
    syncPeers(list: Map<number, RemotePeer>) {
      peers.syncPeers(list)
    },
    peerEmote(id: number, emote: EmoteId) {
      peers.triggerEmote(id, emote)
    },
    playEmote(emote: EmoteId) {
      if (stage) return
      selfEmote = emote
      selfEmoteTimer = 2.6
    },
    setStats(value: PlayerStats) {
      stats = { ...value }
    },
    trigger,
    leaveStage,
    goToDoor(day: number) {
      const i = byDay.get(day)
      if (i === undefined || stage || warp > 0) return
      doorAngle[i] = doorGoal[i]
      writeDoor(i)
      faceDoor(slots[i])
    },
    async enterDoor(day: number): Promise<boolean> {
      const i = byDay.get(day)
      if (i === undefined || preview || stage || warp > 0) return false
      const state = states[day] ?? 'locked'
      if (state === 'locked') return false
      if (state !== 'opened' && state !== 'done') {
        setState(day, 'opened')
        doorAngle[i] = OPEN_ANGLE
        writeDoor(i)
      }
      return enterStage(day)
    },
    flyToDoor(day: number, durationMs = 1080): Promise<void> {
      const i = byDay.get(day)
      if (i === undefined || !preview) return Promise.resolve()
      const slot = slots[i]
      onScreen = true
      sync()
      const startPos = camera.position.clone()
      const startLook = flyState ? flyLook.clone() : tourLook.clone()
      const midDist = 3.2 + slot.w * 0.35
      const midPos = new Vector3(slot.cx + slot.nx * midDist, slot.y + EYE + 0.2, slot.cz + slot.nz * midDist)
      const midLook = new Vector3(slot.cx - slot.nx * 0.8, slot.y + slot.h * 0.5, slot.cz - slot.nz * 0.8)
      const endPos = new Vector3(slot.cx - slot.nx * 0.9, slot.y + EYE - 0.05, slot.cz - slot.nz * 0.9)
      const endLook = new Vector3(slot.cx - slot.nx * 4.5, slot.y + slot.h * 0.5, slot.cz - slot.nz * 4.5)
      return new Promise((resolve) => {
        if (flyState) flyState.resolve()
        flyState = {
          day,
          doorIndex: i,
          openedDoor: false,
          startPos,
          startLook,
          midPos,
          midLook,
          endPos,
          endLook,
          elapsed: 0,
          duration: Math.max(0.4, durationMs / 1000),
          resolve,
        }
      })
    },
    retryStage() {
      if (stage) void enterStage(stage.def.day, ringDay === stage.def.day, stage.def)
    },
    // Solo para pruebas: piloto automático, velocidad del tiempo y lectura del estado
    debug: {
      drive(input: typeof bot) {
        bot = input
      },
      scale(value: number) {
        timeScale = value
      },
      solid: (x: number, y: number, z: number) => isSolid(get(Math.floor(x), Math.floor(y), Math.floor(z))),
      galletin: () => ({ visible: galletin.visible, x: galletin.position.x, y: galletin.position.y, z: galletin.position.z }),
      perf: () => ({
        isMobile,
        lowEnd,
        dpr,
        shadows,
        shadowSize,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }),
      state: () => ({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        onGround,
        hearts: stage?.hud.hearts ?? 0,
        over: stage?.over ?? false,
        route: stage?.def.route ?? [],
        kind: stage?.def.kind ?? '',
        peek: stage?.run.peek() ?? null,
      }),
    },
    // Solo para pruebas: coloca al jugador
    teleport(x: number, y: number, z: number, angle = 0) {
      pos.set(x, y, z)
      vel.set(0, 0, 0)
      yaw = angle
      pitch = 0
    },
    // Solo para pruebas: entra directamente en la fase de un día
    warpTo(day: number) {
      if (!byDay.has(day) || warp > 0) return
      warp = 0.5
      warpDay = day
      stages.preload(warpDay)
      opts.onStage({ type: 'warp', day })
    },
    setPaused(value: boolean) {
      paused = value
      if (!value) return
      keys.clear()
      touches.clear()
      stick.x = stick.y = 0
      opts.onStick(0, 0, 0, 0, false)
      jumpHeld = fireHeld = actionHeld = placeHeld = false
      Object.assign(pad, { x: 0, y: 0, lx: 0, ly: 0, run: false })
    },
    play() {
      paused = false
      if (matchMedia('(pointer: fine)').matches) lock()
    },
    release() {
      if (locked()) document.exitPointerLock()
    },
    jump(value: boolean) {
      jumpHeld = value
    },
    action(value: boolean) {
      actionHeld = value
      if (!value || paused || warp > 0 || flying()) return
      hubRepeat = 0.32
      aimCenter()
      act(stage ? false : placing, 6)
    },
    place(value: boolean) {
      placeHeld = value
      if (!value || paused || warp > 0 || stage) return
      hubRepeat = 0.32
      aimCenter()
      act(true, 6)
    },
    // Mando: palancas ya filtradas (y hacia delante positiva) y carrera
    setPad(x: number, y: number, lx: number, ly: number, run: boolean) {
      Object.assign(pad, { x, y, lx, ly, run })
    },
    lookBy(dx: number, dy: number) {
      if (paused || warp > 0) return
      look(dx, dy, 0.0055)
    },
    special() {
      if (!stage || paused) return
      aimCenter()
      act(true, 6)
    },
    cycleView() {
      setView(view + 1)
    },
    setPlacing(value: boolean) {
      placing = value
    },
    // Casilla de la barra (0-8)
    select: selectSlot,
    scrollHotbar(delta: number) {
      selectSlot(inv.selected + delta)
    },
    openInventory() {
      openCrafting(2)
    },
    // Pantalla de inventario: los ids de casilla son los de inventory.ts (0-35, rejilla 36-44 y resultado 45)
    inventory: {
      click: (id: number, button: 0 | 1) => changeInventory(() => inv.click(id, button)),
      shift: (id: number) => changeInventory(() => inv.shift(id)),
      swap: (id: number, bar: number) => changeInventory(() => inv.swap(id, bar)),
      collect: () => changeInventory(() => inv.collect()),
      spread: (ids: number[], button: 0 | 1) => changeInventory(() => inv.spread(ids, button)),
      fill: (index: number, max: boolean) => {
        let done = false
        changeInventory(() => (done = inv.fill(index, max)))
        return done
      },
      close() {
        changeInventory(() => inv.close())
        persist()
      },
    },
    // Recetas para el libro: casillas de 3 x 3 por filas y si necesitan la mesa de trabajo
    recipes() {
      const info = (type: number) => ({ type, name: BLOCKS[type].name, icon: iconOf(type) })
      return RECIPES.map((recipe) => ({
        group: recipe.group,
        out: { ...info(recipe.out), count: recipe.count },
        table: needsTable(recipe),
        cells: layout(recipe, 3)!.map((type) => (type ? info(type) : null)),
      }))
    },
    wipe() {
      wiped = true
      const coins = coinTaken.flatMap((taken, i) => (taken ? [i] : []))
      try {
        if (coins.length) {
          const data: Save = { v: SAVE_VERSION, p: [], sel: 0, coins, edits: [] }
          localStorage.setItem(SAVE_KEY, JSON.stringify(data))
        } else {
          localStorage.removeItem(SAVE_KEY)
        }
      } catch {}
    },
    dispose() {
      disposed = true
      figureAbort.abort()
      persist()
      renderer.setAnimationLoop(null)
      if (locked()) document.exitPointerLock()
      stage?.run.dispose()
      visibility.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('pointerlockchange', onLockChange)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pagehide', persist)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('contextmenu', onMenu)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      for (const chunk of hubChunks) chunk?.geometry.dispose()
      for (const chunk of stageChunks) chunk?.geometry.dispose()
      liquid?.geometry.dispose()
      stages.dispose()
      peers.dispose()
      for (const item of disposables) item.dispose()
      doorBatch.dispose()
      propBatch.dispose()
      figureBatch?.dispose()
      blobs.dispose()
      renderer.dispose()
    },
  }
}

export type Factory = Awaited<ReturnType<typeof createFactory>>
