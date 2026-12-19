// Cloudflare Worker + Durable Object (WebSocket Hibernation API) para el Hub social de La Fábrica
// 1 sala = 1 Durable Object (máx. 28 jugadores). Público se reparte automáticamente en hub-1..hub-64.

const MAX_PLAYERS = 28
const MAX_PUBLIC_SHARDS = 64
const MAX_COLOR = 7
const EMOTE_COOLDOWN_MS = 1100
const POSE_COOLDOWN_MS = 150
const PROFILE_COOLDOWN_MS = 1000
const POSE_BATCH_MS = 350
const POSE_ENTRY_BYTES = 20
const FLAG_STAGE = 4
// Si la sala está llena, un cliente sin mensajes ni pings durante 2 min (pestaña oculta o socket muerto) libera hueco
const IDLE_REAP_MS = 120_000
const SHARD_DECAY_MS = 60_000
const MAX_SHARD_PROBES = 16
const DIRECTORY_CACHE_MS = 3_000
// Margen amplio para no purgar salas que hibernan con jugadores quietos o dentro de una fase
const DIRECTORY_STALE_MS = 300_000
const ONLINE_CACHE_MS = 20_000
const ONLINE_BROWSER_TTL_S = 20
const ONLINE_EDGE_TTL_S = 30
const ONLINE_SWR_TTL_S = 60
const ONLINE_CACHE_KEY = 'https://factory-hub.internal/online'
const REPORT_THROTTLE_MS = 4_000
const STATS_REFRESH_MS = 30_000
// El cliente manda ~3 poses/s (5-10 en pestañas previas): por encima de esto es un script inundando la sala
const MAX_MESSAGES_PER_SECOND = 40
// Una misma IP no puede llenar una sala pública con bots; el resto de sus conexiones van a otra sala
const MAX_PEERS_PER_IP = 4
// Conexiones nuevas por IP y minuto. El binding CONNECT_LIMITER es aproximado (deja pasar ráfagas):
// el límite estricto lo lleva un Durable Object por IP
const MAX_CONNECTIONS_PER_MINUTE = 60
const VALID_EMOTES = new Set(['wave', 'dance', 'celebrate', 'gg'])

// Nombres aleatorios generados solo en servidor (seguros para todos los públicos)
const NAME_NOUNS = [
  'Duende',
  'Reno',
  'Elfo',
  'Turron',
  'Galleta',
  'Pingu',
  'Oso',
  'Estrella',
  'Regalo',
  'Trineo',
  'Cacao',
  'Bombom',
  'Choco',
  'Nieve',
  'Bola',
  'Cascabel',
  'Gorro',
  'Maza',
  'Polvoron',
  'Abeto',
]

const NAME_ADJS = [
  'Dulce',
  'Veloz',
  'Feliz',
  'Magico',
  'Dorado',
  'Alegre',
  'Saltarin',
  'Brilla',
  'Chispa',
  'Suave',
  'Listo',
  'Majo',
  'Fresco',
  'Festivo',
  'Pro',
  'Top',
]

// Tipos mínimos del runtime de Cloudflare Workers / Durable Objects para no exigir dependencias extra
interface Env {
  FACTORY_ROOM: DurableObjectNamespace
  CONNECT_GUARD: DurableObjectNamespace
  HUB_DIRECTORY: DurableObjectNamespace
  CONNECT_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ALLOWED_ORIGINS?: string
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown
  get(id: unknown): { fetch(request: Request): Promise<Response> }
}

interface HibernatingWebSocket extends WebSocket {
  accept(): void
  serializeAttachment(value: unknown): void
  deserializeAttachment(): unknown
}

interface DurableObjectState {
  acceptWebSocket(ws: WebSocket, tags?: string[]): void
  getWebSockets(tag?: string): HibernatingWebSocket[]
  setWebSocketAutoResponse?(maybeReqResp?: WebSocketRequestResponsePair): void
  getWebSocketAutoResponseTimestamp?(ws: WebSocket): Date | null
  waitUntil(promise: Promise<unknown>): void
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void
}

function getDefaultCache(): Cache | null {
  const storage = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches
  return storage?.default ?? null
}

declare class WebSocketPair {
  0: WebSocket
  1: HibernatingWebSocket
}

declare class WebSocketRequestResponsePair {
  constructor(request: string, response: string)
  readonly request: string
  readonly response: string
}

interface PeerAttachment {
  id: number
  ip: string
  name: string
  color: number
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  speed: number
  flags: number
  lastPoseAt: number
  lastSeenAt?: number
  lastEmoteAt: number
  lastProfileAt?: number
  batch?: boolean
  roomId?: string
}

function randomSafeName(usedNames: Set<string>): string {
  for (let attempt = 0; attempt < 12; attempt++) {
    const noun = NAME_NOUNS[Math.floor(Math.random() * NAME_NOUNS.length)]
    const adj = NAME_ADJS[Math.floor(Math.random() * NAME_ADJS.length)]
    const num = Math.floor(10 + Math.random() * 90)
    const candidate = `${noun}${adj}${num}`.slice(0, 16)
    if (!usedNames.has(candidate)) return candidate
  }
  return `Duende${Math.floor(1000 + Math.random() * 9000)}`
}

function sanitizeColor(raw: string | null): number {
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n <= MAX_COLOR ? n : Math.floor(Math.random() * (MAX_COLOR + 1))
}

function sanitizePrivateCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12)
}

interface ParsedRoom {
  id: string
  label: string
  isPublic: boolean
  shard: number
  auto: boolean
}

function parseRoom(raw: string | null): ParsedRoom {
  const value = (raw ?? '').trim()
  if (!value || value.toLowerCase() === 'public') {
    return { id: 'hub-1', label: 'Pública 1', isPublic: true, shard: 1, auto: true }
  }
  const publicMatch = /^hub-(\d+)$/i.exec(value)
  if (publicMatch) {
    const shard = Math.min(MAX_PUBLIC_SHARDS, Math.max(1, Number(publicMatch[1]) || 1))
    return { id: `hub-${shard}`, label: `Pública ${shard}`, isPublic: true, shard, auto: false }
  }
  const code = sanitizePrivateCode(value)
  if (code.length >= 2) {
    return { id: `priv-${code}`, label: code, isPublic: false, shard: 0, auto: false }
  }
  return { id: 'hub-1', label: 'Pública 1', isPublic: true, shard: 1, auto: true }
}

interface HubRoomSummary {
  id: string
  shard: number
  label: string
  count: number
  max: number
}

interface DirectorySnapshot {
  total: number
  maxPlayers: number
  maxShards: number
  suggestedShard: number
  rooms: HubRoomSummary[]
}

// Pista por isolate del shard público activo y caché corta del directorio global
let activePublicShard = 1
let activeShardResetAt = 0
let cachedDirectory: DirectorySnapshot | null = null
let cachedDirectoryAt = 0
let cachedOnlineTotal: number | null = null
let cachedOnlineAt = 0

async function getDirectorySnapshot(env: Env, force = false): Promise<DirectorySnapshot | null> {
  const now = Date.now()
  if (!force && cachedDirectory && now - cachedDirectoryAt < DIRECTORY_CACHE_MS) {
    return cachedDirectory
  }
  try {
    const dir = env.HUB_DIRECTORY.get(env.HUB_DIRECTORY.idFromName('global'))
    const res = await dir.fetch(new Request('https://directory/rooms'))
    if (!res.ok) return cachedDirectory
    const data = (await res.json()) as DirectorySnapshot
    cachedDirectory = data
    cachedDirectoryAt = now
    cachedOnlineTotal = data.total
    cachedOnlineAt = now
    if (data.suggestedShard >= 1 && data.suggestedShard <= MAX_PUBLIC_SHARDS) {
      activePublicShard = data.suggestedShard
      activeShardResetAt = now
    }
    return data
  } catch {
    return cachedDirectory
  }
}

// Conteo global cacheado en memoria por isolate (sin compartir promesas de I/O entre peticiones)
async function getOnlineTotal(env: Env): Promise<number> {
  const now = Date.now()
  if (cachedOnlineTotal !== null && now - cachedOnlineAt < ONLINE_CACHE_MS) {
    return cachedOnlineTotal
  }
  if (cachedDirectory && now - cachedDirectoryAt < ONLINE_CACHE_MS) {
    cachedOnlineTotal = cachedDirectory.total
    cachedOnlineAt = cachedDirectoryAt
    return cachedDirectory.total
  }

  try {
    const dir = env.HUB_DIRECTORY.get(env.HUB_DIRECTORY.idFromName('global'))
    const res = await dir.fetch(new Request('https://directory/online'))
    if (!res.ok) return cachedOnlineTotal ?? 0
    const data = (await res.json()) as { total?: number }
    const total = Math.max(0, Math.floor(Number(data.total) || 0))
    cachedOnlineTotal = total
    cachedOnlineAt = Date.now()
    return total
  } catch {
    return cachedOnlineTotal ?? 0
  }
}

function rejectAllFull(): Response {
  const pair = new WebSocketPair()
  const client = pair[0]
  const server = pair[1]
  server.accept()
  server.send(JSON.stringify({ t: 'full', room: `hub-${MAX_PUBLIC_SHARDS}`, next: null }))
  server.close(4001, 'Room full')
  return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: WebSocket })
}

function forwardToRoom(request: Request, env: Env, room: ParsedRoom, ip: string): Promise<Response> {
  const stub = env.FACTORY_ROOM.get(env.FACTORY_ROOM.idFromName(room.id))
  const nextUrl = new URL(request.url)
  nextUrl.searchParams.set('roomId', room.id)
  nextUrl.searchParams.set('roomLabel', room.label)
  nextUrl.searchParams.set('isPublic', room.isPublic ? '1' : '0')
  nextUrl.searchParams.set('shard', String(room.shard))
  nextUrl.searchParams.set('auto', room.auto ? '1' : '0')
  nextUrl.searchParams.set('ip', ip)
  return stub.fetch(new Request(nextUrl.toString(), request))
}

async function assignPublicRoom(request: Request, env: Env, ip: string): Promise<Response> {
  const dir = await getDirectorySnapshot(env)
  const now = Date.now()
  let startShard = dir?.suggestedShard ?? activePublicShard
  if (!dir && activePublicShard > 1 && now - activeShardResetAt >= SHARD_DECAY_MS) {
    activeShardResetAt = now
    startShard = 1
  } else if (activeShardResetAt === 0) {
    activeShardResetAt = now
  }

  let shard = startShard
  let fullByPlayers = 0
  let skippedByIp = false
  let wrapped = false
  const visited = new Set<number>()

  for (let probe = 0; probe < MAX_SHARD_PROBES; probe++) {
    if (visited.has(shard)) break
    visited.add(shard)

    const candidate: ParsedRoom = {
      id: `hub-${shard}`,
      label: `Pública ${shard}`,
      isPublic: true,
      shard,
      auto: true,
    }
    const response = await forwardToRoom(request, env, candidate, ip)
    if (response.status !== 409) {
      if (response.status === 101 && !skippedByIp) {
        activePublicShard = shard
      }
      return response
    }

    const reason = response.headers.get('x-full-reason')
    if (reason === 'ip') {
      skippedByIp = true
      shard = shard < MAX_PUBLIC_SHARDS ? shard + 1 : 1
    } else {
      cachedDirectoryAt = 0
      fullByPlayers++
      const step = fullByPlayers <= 4 ? 1 : Math.min(8, 1 << (fullByPlayers - 4))
      let next = shard + step
      if (next > MAX_PUBLIC_SHARDS) {
        if (!wrapped && startShard > 1) {
          wrapped = true
          next = 1
        } else {
          break
        }
      }
      shard = next
      if (!skippedByIp) activePublicShard = shard
    }
  }

  return rejectAllFull()
}

function isOriginAllowed(request: Request, env: Env): boolean {
  if (!env.ALLOWED_ORIGINS) return true
  // Los navegadores siempre mandan Origin al abrir un WebSocket
  const origin = request.headers.get('Origin')
  if (!origin) return false
  const allowed = env.ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return allowed.includes('*') || allowed.includes(origin)
}

async function allowConnection(env: Env, ip: string): Promise<boolean> {
  const { success } = await env.CONNECT_LIMITER.limit({ key: ip })
  if (!success) return false
  try {
    const guard = env.CONNECT_GUARD.get(env.CONNECT_GUARD.idFromName(ip))
    const response = await guard.fetch(new Request('https://guard/'))
    return response.status === 204
  } catch {
    return false
  }
}

export default {
  async fetch(request: Request, env: Env, ctx?: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/health' || url.pathname === '/factory-hub/health') {
      return new Response('ok', {
        headers: { 'content-type': 'text/plain', 'access-control-allow-origin': '*' },
      })
    }

    if (url.pathname === '/online' || url.pathname === '/factory-hub/online') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } })
      }
      const origin = request.headers.get('Origin')
      if (origin && !isOriginAllowed(request, env)) {
        return new Response('Forbidden origin', { status: 403 })
      }

      const corsHeader = origin
        ? origin
        : !env.ALLOWED_ORIGINS || env.ALLOWED_ORIGINS.includes('*')
          ? '*'
          : null
      const cacheControl = `public, max-age=${ONLINE_BROWSER_TTL_S}, s-maxage=${ONLINE_EDGE_TTL_S}, stale-while-revalidate=${ONLINE_SWR_TTL_S}`

      const cache = getDefaultCache()
      const cacheKey = new Request(ONLINE_CACHE_KEY, { method: 'GET' })
      if (cache) {
        try {
          const hit = await cache.match(cacheKey)
          if (hit) {
            const headers = new Headers(hit.headers)
            if (corsHeader) headers.set('access-control-allow-origin', corsHeader)
            if (origin) headers.set('vary', 'Origin')
            if (request.method === 'HEAD') {
              const cancel = hit.body?.cancel().catch(() => {})
              if (cancel && ctx) ctx.waitUntil(cancel)
              return new Response(null, { status: hit.status, headers })
            }
            return new Response(hit.body, { status: hit.status, headers })
          }
        } catch {}
      }

      const total = await getOnlineTotal(env)
      const body = JSON.stringify({ total })
      const edgeHeaders: Record<string, string> = {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': cacheControl,
      }
      if (cache) {
        const toCache = new Response(body, { headers: edgeHeaders })
        const putPromise = cache.put(cacheKey, toCache).catch(() => {})
        if (ctx) ctx.waitUntil(putPromise)
        else await putPromise
      }

      const responseHeaders: Record<string, string> = { ...edgeHeaders }
      if (corsHeader) responseHeaders['access-control-allow-origin'] = corsHeader
      if (origin) responseHeaders.vary = 'Origin'
      return new Response(request.method === 'HEAD' ? null : body, { headers: responseHeaders })
    }

    if (url.pathname === '/rooms' || url.pathname === '/factory-hub/rooms') {
      const origin = request.headers.get('Origin')
      if (origin && !isOriginAllowed(request, env)) {
        return new Response('Forbidden origin', { status: 403 })
      }
      const snapshot = (await getDirectorySnapshot(env)) ?? {
        total: 0,
        maxPlayers: MAX_PLAYERS,
        maxShards: MAX_PUBLIC_SHARDS,
        suggestedShard: 1,
        rooms: [{ id: 'hub-1', shard: 1, label: 'Pública 1', count: 0, max: MAX_PLAYERS }],
      }
      const headers: Record<string, string> = {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=3',
      }
      if (origin) headers['access-control-allow-origin'] = origin
      else if (!env.ALLOWED_ORIGINS || env.ALLOWED_ORIGINS.includes('*')) headers['access-control-allow-origin'] = '*'
      return new Response(JSON.stringify(snapshot), { headers })
    }

    if (url.pathname !== '/ws' && url.pathname !== '/factory-hub/ws') {
      return new Response('Not found', { status: 404 })
    }

    if (!isOriginAllowed(request, env)) {
      return new Response('Forbidden origin', { status: 403 })
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 })
    }

    const ip = request.headers.get('cf-connecting-ip') || 'unknown'
    if (!(await allowConnection(env, ip))) {
      return new Response('Too many connections', { status: 429, headers: { 'retry-after': '60' } })
    }

    const room = parseRoom(url.searchParams.get('room'))
    if (room.auto) {
      return assignPublicRoom(request, env, ip)
    }
    return forwardToRoom(request, env, room, ip)
  },
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export class FactoryRoom {
  private ctx: DurableObjectState
  private env: Env
  // Caché en memoria de los peers activos para evitar deserialize/serializeAttachment en cada pose
  private peersCache = new Map<HibernatingWebSocket, PeerAttachment>()
  private lastPersisted = new Map<HibernatingWebSocket, number>()
  private messageWindows = new Map<HibernatingWebSocket, { start: number; count: number }>()
  private hydrated = false
  private poseOut = new ArrayBuffer(22)
  private poseOutView = new DataView(this.poseOut)
  private batchBuf = new ArrayBuffer(2 + MAX_PLAYERS * POSE_ENTRY_BYTES)
  private batchView = new DataView(this.batchBuf)
  private dirtyPoses = new Set<PeerAttachment>()
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private roomId = ''
  private isPublic = true
  private shard = 0
  private globalTotal = 0
  private lastReportedAt = 0
  private lastReportedCount = -1
  private reportTimer: ReturnType<typeof setTimeout> | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx
    this.env = env
    // Responde "pong" a "ping" en el edge sin despertar el Durable Object hibernado ni sumar duración facturable
    if (typeof WebSocketRequestResponsePair !== 'undefined') {
      this.ctx.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair('ping', 'pong'))
    }
  }

  private setRoomMeta(roomId: string, isPublic: boolean, shard: number) {
    this.roomId = roomId
    this.isPublic = isPublic
    this.shard = shard
  }

  private ensureHydrated() {
    if (this.hydrated) return
    this.hydrated = true
    for (const ws of this.ctx.getWebSockets()) {
      const data = ws.deserializeAttachment() as PeerAttachment | null
      if (data && typeof data.id === 'number') {
        this.peersCache.set(ws, data)
        if (!this.roomId && data.roomId) {
          const isPublic = data.roomId.startsWith('hub-')
          const shard = isPublic ? Number(data.roomId.slice(4)) || 0 : 0
          this.setRoomMeta(data.roomId, isPublic, shard)
        }
      }
    }
  }

  private scheduleDirectoryReport(immediate = false) {
    if (!this.roomId) return
    if (immediate) {
      if (this.reportTimer) {
        clearTimeout(this.reportTimer)
        this.reportTimer = null
      }
      this.ctx.waitUntil(this.reportDirectory())
      return
    }
    if (this.reportTimer) return
    this.reportTimer = setTimeout(() => {
      this.reportTimer = null
      this.ctx.waitUntil(this.reportDirectory())
    }, REPORT_THROTTLE_MS)
  }

  private async reportDirectory() {
    if (!this.roomId) return
    const count = this.peersCache.size
    this.lastReportedAt = Date.now()
    this.lastReportedCount = count
    try {
      const dir = this.env.HUB_DIRECTORY.get(this.env.HUB_DIRECTORY.idFromName('global'))
      const res = await dir.fetch(
        new Request('https://directory/report', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            roomId: this.roomId,
            isPublic: this.isPublic,
            shard: this.shard,
            count,
          }),
        })
      )
      if (!res.ok) return
      const payload = (await res.json()) as { total?: number }
      if (typeof payload.total === 'number') {
        const nextTotal = Math.max(payload.total, this.peersCache.size)
        if (nextTotal !== this.globalTotal) {
          this.globalTotal = nextTotal
          if (this.peersCache.size > 0) {
            this.broadcast(JSON.stringify({ t: 'stats', total: this.globalTotal }))
          }
        }
      }
    } catch {}
  }

  // Tras hidratar, todos los sockets aceptados están en la caché: uno que no está ya se ha ido
  private getPeer(ws: HibernatingWebSocket): PeerAttachment | null {
    this.ensureHydrated()
    return this.peersCache.get(ws) ?? null
  }

  private isFlooding(ws: HibernatingWebSocket, now: number): boolean {
    const bucket = this.messageWindows.get(ws)
    if (!bucket || now - bucket.start >= 1000) {
      this.messageWindows.set(ws, { start: now, count: 1 })
      return false
    }
    bucket.count++
    return bucket.count > MAX_MESSAGES_PER_SECOND
  }

  private kick(ws: HibernatingWebSocket, code: number, reason: string) {
    this.removePeer(ws)
    try {
      ws.close(code, reason)
    } catch {}
  }

  private getPeers(): { ws: HibernatingWebSocket; data: PeerAttachment }[] {
    this.ensureHydrated()
    const list: { ws: HibernatingWebSocket; data: PeerAttachment }[] = []
    for (const [ws, data] of this.peersCache) list.push({ ws, data })
    return list
  }

  private nextPeerId(existing: { data: PeerAttachment }[]): number {
    const used = new Set(existing.map((p) => p.data.id))
    for (let id = 1; id < 65000; id++) {
      if (!used.has(id)) return id
    }
    return 1
  }

  private broadcast(payload: string | ArrayBuffer, exclude?: WebSocket) {
    this.ensureHydrated()
    for (const ws of this.peersCache.keys()) {
      if (ws !== exclude) this.send(ws, payload)
    }
  }

  private reapIdlePeers(now: number) {
    this.ensureHydrated()
    const stale: HibernatingWebSocket[] = []
    for (const [ws, data] of this.peersCache) {
      const lastAuto = this.ctx.getWebSocketAutoResponseTimestamp?.(ws)?.getTime() ?? 0
      const lastSeen = Math.max(data.lastSeenAt ?? 0, data.lastPoseAt, lastAuto)
      if (lastSeen > 0 && now - lastSeen >= IDLE_REAP_MS) {
        stale.push(ws)
      }
    }
    for (const ws of stale) {
      this.kick(ws, 4000, 'Idle timeout')
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const roomId = url.searchParams.get('roomId') || 'hub-1'
    const roomLabel = url.searchParams.get('roomLabel') || 'Pública 1'
    const isPublic = url.searchParams.get('isPublic') === '1'
    const shard = Number(url.searchParams.get('shard') || '1')
    const auto = url.searchParams.get('auto') === '1'
    const ip = url.searchParams.get('ip') || 'unknown'
    this.setRoomMeta(roomId, isPublic, shard)

    const now = Date.now()
    let existing = this.getPeers()
    let sameIp = isPublic ? existing.filter(({ data }) => data.ip === ip).length : 0
    if (existing.length >= MAX_PLAYERS || sameIp >= MAX_PEERS_PER_IP) {
      this.reapIdlePeers(now)
      existing = this.getPeers()
      sameIp = isPublic ? existing.filter(({ data }) => data.ip === ip).length : 0
    }

    if (existing.length >= MAX_PLAYERS || sameIp >= MAX_PEERS_PER_IP) {
      if (auto) {
        if (existing.length >= MAX_PLAYERS && now - this.lastReportedAt >= REPORT_THROTTLE_MS) {
          this.scheduleDirectoryReport(true)
        }
        return new Response(null, {
          status: 409,
          headers: { 'x-full-reason': existing.length >= MAX_PLAYERS ? 'players' : 'ip' },
        })
      }
      const pair = new WebSocketPair()
      const client = pair[0]
      const server = pair[1]
      // Con la API de hibernación, como los demás: el runtime gestiona el cierre
      this.ctx.acceptWebSocket(server)
      const next = isPublic && shard < MAX_PUBLIC_SHARDS ? `hub-${shard + 1}` : null
      server.send(JSON.stringify({ t: 'full', room: roomId, next }))
      server.close(4001, 'Room full')
      return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: WebSocket })
    }

    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]

    const id = this.nextPeerId(existing)
    const usedNames = new Set(existing.map((p) => p.data.name))
    const peer: PeerAttachment = {
      id,
      ip,
      name: randomSafeName(usedNames),
      color: sanitizeColor(url.searchParams.get('color')),
      x: 64.5,
      y: 8,
      z: 75.5,
      yaw: 0,
      pitch: 0,
      speed: 0,
      flags: 1,
      lastPoseAt: 0,
      lastSeenAt: now,
      lastEmoteAt: 0,
      batch: url.searchParams.get('v') === '2',
      roomId,
    }

    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(peer)
    this.peersCache.set(server, peer)
    this.lastPersisted.set(server, now)

    const nextCount = this.peersCache.size
    const optimisticTotal = Math.max(this.globalTotal + (this.globalTotal > 0 ? 1 : 0), nextCount)
    this.globalTotal = optimisticTotal

    // Bienvenida al recién llegado con la lista de jugadores actuales (coordenadas redondeadas a 2 decimales)
    server.send(
      JSON.stringify({
        t: 'welcome',
        id,
        name: peer.name,
        room: roomId,
        label: roomLabel,
        isPublic,
        max: MAX_PLAYERS,
        total: optimisticTotal,
        peers: existing.map(({ data }) => ({
          id: data.id,
          name: data.name,
          color: data.color,
          x: round2(data.x),
          y: round2(data.y),
          z: round2(data.z),
          yaw: round2(data.yaw),
          pitch: round2(data.pitch),
          speed: data.speed,
          flags: data.flags,
        })),
      })
    )

    // Avisar al resto de la sala
    this.broadcast(
      JSON.stringify({
        t: 'join',
        peer: {
          id: peer.id,
          name: peer.name,
          color: peer.color,
          x: peer.x,
          y: peer.y,
          z: peer.z,
          yaw: peer.yaw,
          pitch: peer.pitch,
          speed: peer.speed,
          flags: peer.flags,
        },
      }),
      server
    )

    // Reportar inmediatamente al directorio si es el primer jugador, llena la sala o nunca se ha reportado
    const urgent = nextCount === 1 || nextCount >= MAX_PLAYERS || this.lastReportedCount < 0
    this.scheduleDirectoryReport(urgent)

    return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: WebSocket })
  }

  webSocketMessage(ws: HibernatingWebSocket, message: string | ArrayBuffer) {
    const peer = this.getPeer(ws)
    if (!peer) return

    const now = Date.now()
    if (this.isFlooding(ws, now)) return this.kick(ws, 1008, 'Too many messages')
    peer.lastSeenAt = now
    if (now - this.lastReportedAt >= STATS_REFRESH_MS) {
      this.scheduleDirectoryReport(true)
    }

    // Trama binaria de posición (20 bytes cliente -> 22 bytes servidor o lote v2)
    if (message instanceof ArrayBuffer) {
      if (message.byteLength !== 20) return this.kick(ws, 1003, 'Invalid frame')
      if (now - peer.lastPoseAt < POSE_COOLDOWN_MS) return

      const view = new DataView(message)
      const type = view.getUint8(0)
      if (type !== 1) return

      const flags = view.getUint8(1)
      const speed = view.getUint8(2)
      const x = view.getFloat32(4, true)
      const y = view.getFloat32(8, true)
      const z = view.getFloat32(12, true)
      const yawQ = view.getInt16(16, true)
      const pitchQ = view.getInt16(18, true)

      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return
      if (x < -16 || x > 144 || y < -20 || y > 80 || z < -16 || z > 144) return

      const yaw = (yawQ / 32767) * Math.PI
      const pitch = (pitchQ / 32767) * (Math.PI / 2)
      const wasInStage = (peer.flags & FLAG_STAGE) !== 0
      const isInStage = (flags & FLAG_STAGE) !== 0
      const changed =
        peer.x !== x ||
        peer.y !== y ||
        peer.z !== z ||
        peer.yaw !== yaw ||
        peer.pitch !== pitch ||
        peer.speed !== speed ||
        peer.flags !== flags

      peer.lastPoseAt = now
      // Keepalive sin movimiento: renueva lastSeenAt pero no reenvía tramas inútiles a toda la sala
      if (!changed) return

      peer.x = x
      peer.y = y
      peer.z = z
      peer.yaw = yaw
      peer.pitch = pitch
      peer.speed = speed
      peer.flags = flags
      // Solo persistir attachment periódicamente para sobrevivir a hibernación sin serializar 280 veces/s
      if (now - (this.lastPersisted.get(ws) ?? 0) >= 2500) {
        this.lastPersisted.set(ws, now)
        ws.serializeAttachment(peer)
      }

      // Al salir de una fase vuelve a ver el hub: mandar instantánea con la posición actual del resto
      if (wasInStage && !isInStage) {
        this.sendRoomSnapshot(ws, peer)
      }

      // Dentro de una fase nadie en el hub ve su avatar: solo avisar de la entrada/salida
      if (wasInStage && isInStage) return

      this.sendLegacyPose(ws, peer, yawQ, pitchQ)
      if (this.peersCache.size > 1) {
        this.dirtyPoses.add(peer)
        this.flushTimer ??= setTimeout(() => this.flushPoses(), POSE_BATCH_MS)
      }
      return
    }

    // Mensajes JSON poco frecuentes: emotes y cambio de perfil (y fallback para ping si no pasó por auto-response)
    if (typeof message !== 'string' || message.length > 256) return this.kick(ws, 1009, 'Message too big')
    if (message === 'ping') {
      this.send(ws, 'pong')
      return
    }
    let data: Record<string, unknown>
    try {
      data = JSON.parse(message)
    } catch {
      return this.kick(ws, 1003, 'Invalid message')
    }
    if (!data || typeof data !== 'object') return

    if (data.t === 'emote' && typeof data.e === 'string' && VALID_EMOTES.has(data.e)) {
      if (now - peer.lastEmoteAt < EMOTE_COOLDOWN_MS) return
      peer.lastEmoteAt = now
      ws.serializeAttachment(peer)
      this.broadcast(JSON.stringify({ t: 'emote', id: peer.id, e: data.e }), ws)
      return
    }

    if (data.t === 'profile') {
      const nextColor = typeof data.color === 'number' ? sanitizeColor(String(data.color)) : peer.color
      if (nextColor === peer.color || now - (peer.lastProfileAt ?? 0) < PROFILE_COOLDOWN_MS) return
      peer.color = nextColor
      peer.lastProfileAt = now
      ws.serializeAttachment(peer)
      this.broadcast(JSON.stringify({ t: 'profile', id: peer.id, color: peer.color }), ws)
    }
  }

  // Pestañas cargadas antes de las tramas agrupadas
  private sendLegacyPose(from: HibernatingWebSocket, peer: PeerAttachment, yawQ: number, pitchQ: number) {
    const out = this.poseOutView
    let ready = false
    for (const [ws, data] of this.peersCache) {
      if (ws === from || data.batch || (data.flags & FLAG_STAGE) !== 0) continue
      if (!ready) {
        ready = true
        out.setUint8(0, 1)
        out.setUint8(1, peer.flags)
        out.setUint16(2, peer.id, true)
        out.setFloat32(4, peer.x, true)
        out.setFloat32(8, peer.y, true)
        out.setFloat32(12, peer.z, true)
        out.setInt16(16, yawQ, true)
        out.setInt16(18, pitchQ, true)
        out.setUint8(20, peer.speed)
        out.setUint8(21, 0)
      }
      this.send(ws, this.poseOut)
    }
  }

  private encodeBatch(list: Iterable<PeerAttachment>, count: number): Uint8Array<ArrayBuffer> {
    const capped = Math.min(count, MAX_PLAYERS)
    const view = this.batchView
    view.setUint8(0, 2)
    view.setUint8(1, capped)
    let offset = 2
    let written = 0
    for (const peer of list) {
      if (written >= capped) break
      view.setUint16(offset, peer.id, true)
      view.setUint8(offset + 2, peer.flags)
      view.setUint8(offset + 3, peer.speed)
      view.setFloat32(offset + 4, peer.x, true)
      view.setFloat32(offset + 8, peer.y, true)
      view.setFloat32(offset + 12, peer.z, true)
      view.setInt16(offset + 16, Math.round((peer.yaw / Math.PI) * 32767), true)
      view.setInt16(offset + 18, Math.round((peer.pitch / (Math.PI / 2)) * 32767), true)
      offset += POSE_ENTRY_BYTES
      written++
    }
    return new Uint8Array(this.batchBuf, 0, 2 + written * POSE_ENTRY_BYTES)
  }

  private sendRoomSnapshot(targetWs: HibernatingWebSocket, self: PeerAttachment) {
    const visible: PeerAttachment[] = []
    for (const [ws, data] of this.peersCache) {
      if (ws !== targetWs && (data.flags & FLAG_STAGE) === 0) visible.push(data)
    }
    if (!visible.length) return
    if (self.batch) {
      this.send(targetWs, this.encodeBatch(visible, visible.length))
      return
    }
    const out = this.poseOutView
    for (const peer of visible) {
      out.setUint8(0, 1)
      out.setUint8(1, peer.flags)
      out.setUint16(2, peer.id, true)
      out.setFloat32(4, peer.x, true)
      out.setFloat32(8, peer.y, true)
      out.setFloat32(12, peer.z, true)
      out.setInt16(16, Math.round((peer.yaw / Math.PI) * 32767), true)
      out.setInt16(18, Math.round((peer.pitch / (Math.PI / 2)) * 32767), true)
      out.setUint8(20, peer.speed)
      out.setUint8(21, 0)
      this.send(targetWs, this.poseOut)
    }
  }

  // Trama 2: [2, n] y n entradas de 20 bytes (id, flags, speed, x, y, z, yaw, pitch)
  private flushPoses() {
    this.flushTimer = null
    const count = this.dirtyPoses.size
    if (!count) return

    const solePeer = count === 1 ? this.dirtyPoses.values().next().value : null
    const frame = this.encodeBatch(this.dirtyPoses, count)
    this.dirtyPoses.clear()

    for (const [ws, data] of this.peersCache) {
      if (!data.batch || data === solePeer || (data.flags & FLAG_STAGE) !== 0) continue
      this.send(ws, frame)
    }
  }

  private send(ws: HibernatingWebSocket, payload: string | ArrayBuffer | Uint8Array<ArrayBuffer>) {
    try {
      ws.send(payload)
    } catch {
      this.removePeer(ws)
      try {
        ws.close(1011, 'Send failed')
      } catch {}
    }
  }

  webSocketClose(ws: HibernatingWebSocket) {
    this.removePeer(ws)
  }

  webSocketError(ws: HibernatingWebSocket) {
    this.removePeer(ws)
  }

  private removePeer(ws: HibernatingWebSocket) {
    const peer = this.getPeer(ws)
    const prevCount = this.peersCache.size
    this.peersCache.delete(ws)
    this.lastPersisted.delete(ws)
    this.messageWindows.delete(ws)
    if (!peer) return
    this.dirtyPoses.delete(peer)
    if (this.peersCache.size <= 1 && this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
      this.dirtyPoses.clear()
    }
    this.broadcast(JSON.stringify({ t: 'leave', id: peer.id }), ws)
    const nextCount = this.peersCache.size
    const urgent = nextCount === 0 || (prevCount >= MAX_PLAYERS && nextCount < MAX_PLAYERS)
    this.scheduleDirectoryReport(urgent)
  }
}

// Directorio global ligero en memoria: lleva el conteo de cada sala activa para enrutar en O(1),
// mostrar el total global de jugadores online y listar las salas públicas en el modal SALAS
export class HubDirectory {
  private rooms = new Map<string, { isPublic: boolean; shard: number; count: number; updatedAt: number }>()

  private prune(now: number) {
    for (const [id, entry] of this.rooms) {
      if (entry.count <= 0 || now - entry.updatedAt > DIRECTORY_STALE_MS) {
        this.rooms.delete(id)
      }
    }
  }

  private totalCount(): number {
    let total = 0
    for (const entry of this.rooms.values()) total += entry.count
    return total
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const now = Date.now()

    if (request.method === 'POST' && url.pathname === '/report') {
      try {
        const body = (await request.json()) as {
          roomId?: string
          isPublic?: boolean
          shard?: number
          count?: number
        }
        if (typeof body.roomId === 'string' && body.roomId) {
          const count = Math.max(0, Math.min(MAX_PLAYERS, Number(body.count) || 0))
          if (count === 0) {
            this.rooms.delete(body.roomId)
          } else {
            this.rooms.set(body.roomId, {
              isPublic: Boolean(body.isPublic),
              shard: Number(body.shard) || 0,
              count,
              updatedAt: now,
            })
          }
        }
      } catch {}
      this.prune(now)
      return new Response(JSON.stringify({ total: this.totalCount() }), {
        headers: { 'content-type': 'application/json' },
      })
    }

    if (url.pathname === '/online') {
      this.prune(now)
      return new Response(JSON.stringify({ total: this.totalCount() }), {
        headers: { 'content-type': 'application/json' },
      })
    }

    this.prune(now)
    const byShard = new Map<number, number>()
    let maxActiveShard = 0
    for (const entry of this.rooms.values()) {
      if (entry.isPublic && entry.shard >= 1 && entry.shard <= MAX_PUBLIC_SHARDS) {
        byShard.set(entry.shard, entry.count)
        if (entry.shard > maxActiveShard) maxActiveShard = entry.shard
      }
    }

    let suggestedShard = 1
    for (let s = 1; s <= MAX_PUBLIC_SHARDS; s++) {
      if ((byShard.get(s) ?? 0) < MAX_PLAYERS) {
        suggestedShard = s
        break
      }
    }

    const rooms: HubRoomSummary[] = []
    let hasOpenRoom = false
    for (let s = 1; s <= maxActiveShard; s++) {
      const count = byShard.get(s) ?? 0
      if (count === 0) continue
      if (count < MAX_PLAYERS) hasOpenRoom = true
      rooms.push({
        id: `hub-${s}`,
        shard: s,
        label: `Pública ${s}`,
        count,
        max: MAX_PLAYERS,
      })
    }

    // Siempre ofrecer al menos una sala pública disponible para poder entrar
    if (!hasOpenRoom) {
      const alreadyListed = rooms.some((r) => r.shard === suggestedShard)
      if (!alreadyListed && (byShard.get(suggestedShard) ?? 0) < MAX_PLAYERS) {
        rooms.push({
          id: `hub-${suggestedShard}`,
          shard: suggestedShard,
          label: `Pública ${suggestedShard}`,
          count: 0,
          max: MAX_PLAYERS,
        })
        rooms.sort((a, b) => a.shard - b.shard)
      }
    }

    const snapshot: DirectorySnapshot = {
      total: this.totalCount(),
      maxPlayers: MAX_PLAYERS,
      maxShards: MAX_PUBLIC_SHARDS,
      suggestedShard,
      rooms,
    }
    return new Response(JSON.stringify(snapshot), {
      headers: { 'content-type': 'application/json' },
    })
  }
}

// Ventana fija de un minuto en memoria: si el objeto se descarga por inactividad, la ventana ya pasó
export class ConnectGuard {
  private windowStart = 0
  private count = 0

  fetch(): Response {
    const now = Date.now()
    if (now - this.windowStart >= 60_000) {
      this.windowStart = now
      this.count = 0
    }
    this.count++
    return new Response(null, { status: this.count > MAX_CONNECTIONS_PER_MINUTE ? 429 : 204 })
  }
}
