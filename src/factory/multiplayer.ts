// Cliente WebSocket para el Hub social de La Fábrica (Nivel 1: avatares, nombres, colores, emotes y salas)

export type EmoteId = 'wave' | 'dance' | 'celebrate' | 'gg'
export type HubStatus = 'offline' | 'connecting' | 'online'

export const EMOTES: { id: EmoteId; label: string; key: string; badge: string }[] = [
  { id: 'wave', label: 'Saludar', key: 'Z', badge: 'HOLA!' },
  { id: 'dance', label: 'Bailar', key: 'X', badge: 'FIESTA!' },
  { id: 'celebrate', label: 'Saltar', key: 'C', badge: 'VAMOS!' },
  { id: 'gg', label: 'GG', key: 'G', badge: 'GG!' },
]

export const PEER_COLORS = [
  { name: 'Azul Ibai', hex: '#2456b8', badge: '#6fa3e8' },
  { name: 'Rojo Navidad', hex: '#c8323c', badge: '#ff7b84' },
  { name: 'Dorado', hex: '#d99116', badge: '#ffd24a' },
  { name: 'Esmeralda', hex: '#1f8a58', badge: '#6ee7b7' },
  { name: 'Morado', hex: '#6c3cc4', badge: '#c4a6ff' },
  { name: 'Turquesa', hex: '#169696', badge: '#5eead4' },
  { name: 'Rosa', hex: '#c94b8c', badge: '#f9a8d4' },
  { name: 'Chocolate', hex: '#7a4428', badge: '#e0a97b' },
] as const

export interface LocalPose {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  speed: number
  onGround: boolean
  inLiquid: boolean
  inStage: boolean
}

export interface RemotePeer {
  id: number
  name: string
  color: number
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  speed: number
  onGround: boolean
  inLiquid: boolean
  inStage: boolean
  emote: EmoteId | null
  emoteAt: number
}

export interface HubRoomInfo {
  id: string
  shard: number
  label: string
  count: number
  max: number
}

export interface HubRoomsResponse {
  total: number
  maxPlayers: number
  maxShards: number
  suggestedShard: number
  rooms: HubRoomInfo[]
}

export interface HubState {
  status: HubStatus
  room: string
  label: string
  isPublic: boolean
  count: number
  total: number
  max: number
  selfId: number
  selfName: string
}

export async function fetchHubRooms(wsUrl: string, signal?: AbortSignal): Promise<HubRoomsResponse | null> {
  if (!wsUrl) return null
  let url: URL
  try {
    url = new URL(wsUrl, location.href)
    if (url.protocol === 'ws:') url.protocol = 'http:'
    if (url.protocol === 'wss:') url.protocol = 'https:'
    url.pathname = url.pathname.replace(/\/ws\/?$/, '/rooms')
    url.search = ''
  } catch {
    return null
  }
  try {
    const res = await fetch(url.toString(), { signal, cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as Partial<HubRoomsResponse>
    if (!Array.isArray(data.rooms)) return null
    return {
      total: Number(data.total) || 0,
      maxPlayers: Number(data.maxPlayers) || 28,
      maxShards: Number(data.maxShards) || 64,
      suggestedShard: Number(data.suggestedShard) || 1,
      rooms: data.rooms.map((r) => ({
        id: String(r.id || ''),
        shard: Number(r.shard) || 0,
        label: String(r.label || r.id || ''),
        count: Number(r.count) || 0,
        max: Number(r.max) || 28,
      })),
    }
  } catch {
    return null
  }
}

export interface HubClientOptions {
  wsUrl: string
  getPose: () => LocalPose | null
  onPeersChange: (peers: Map<number, RemotePeer>) => void
  onPeerEmote?: (peer: RemotePeer, emote: EmoteId) => void
  onStateChange: (state: HubState) => void
}

const FLAG_GROUND = 1
const FLAG_LIQUID = 2
const FLAG_STAGE = 4
const TICK_MS = 350 // ~2.85 Hz (alineado con POSE_BATCH_MS en el servidor)
const KEEPALIVE_MS = 25000
const HIDDEN_DISCONNECT_MS = 90000

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2)
  if (r < 0) r += Math.PI * 2
  return r - Math.PI
}

const poseBuf = new ArrayBuffer(20)
const poseView = new DataView(poseBuf)

function encodePose(pose: LocalPose): ArrayBuffer {
  const flags =
    (pose.onGround ? FLAG_GROUND : 0) | (pose.inLiquid ? FLAG_LIQUID : 0) | (pose.inStage ? FLAG_STAGE : 0)
  const speedByte = Math.max(0, Math.min(255, Math.round(pose.speed * 20)))
  const yawQ = Math.max(-32767, Math.min(32767, Math.round((wrapAngle(pose.yaw) / Math.PI) * 32767)))
  const pitchQ = Math.max(-32767, Math.min(32767, Math.round((pose.pitch / (Math.PI / 2)) * 32767)))
  poseView.setUint8(0, 1)
  poseView.setUint8(1, flags)
  poseView.setUint8(2, speedByte)
  poseView.setUint8(3, 0)
  poseView.setFloat32(4, pose.x, true)
  poseView.setFloat32(8, pose.y, true)
  poseView.setFloat32(12, pose.z, true)
  poseView.setInt16(16, yawQ, true)
  poseView.setInt16(18, pitchQ, true)
  return poseBuf
}

export function createFactoryHubClient(opts: HubClientOptions) {
  const peers = new Map<number, RemotePeer>()
  let ws: WebSocket | null = null
  let enabled = false
  let room = 'public'
  let requestedRoom = 'public'
  let color = 0
  let retryMs = 1200
  let retryTimer = 0
  let tickTimer = 0
  let hiddenTimer = 0
  let pausedForHidden = false
  let lastSentAt = 0
  let lastPose: LocalPose | null = null
  let state: HubState = {
    status: 'offline',
    room: 'public',
    label: 'Desconectado',
    isPublic: true,
    count: 1,
    total: 0,
    max: 28,
    selfId: 0,
    selfName: '',
  }

  const emitState = (patch: Partial<HubState>) => {
    const nextStatus = patch.status ?? state.status
    const nextCount = nextStatus === 'online' ? peers.size + 1 : 1
    const rawTotal = patch.total ?? state.total
    const nextTotal = nextStatus === 'online' ? Math.max(rawTotal, nextCount) : rawTotal
    state = { ...state, ...patch, count: nextCount, total: nextTotal }
    opts.onStateChange(state)
  }

  const clearHiddenTimer = () => {
    if (hiddenTimer) {
      window.clearTimeout(hiddenTimer)
      hiddenTimer = 0
    }
  }

  const clearTimers = () => {
    if (retryTimer) {
      window.clearTimeout(retryTimer)
      retryTimer = 0
    }
    if (tickTimer) {
      window.clearInterval(tickTimer)
      tickTimer = 0
    }
  }

  const closeSocket = () => {
    if (!ws) return
    const current = ws
    ws = null
    current.onopen = current.onmessage = current.onerror = current.onclose = null
    try {
      current.close(1000, 'Client disconnect')
    } catch {}
  }

  const sendPingIfDue = (now: number) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (now - lastSentAt < KEEPALIVE_MS) return
    lastSentAt = now
    try {
      // "ping" es auto-respondido por Cloudflare con "pong" sin despertar el Durable Object hibernado
      ws.send('ping')
    } catch {}
  }

  const sendPoseIfNeeded = (force = false) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (document.hidden && !force) return
    const now = performance.now()
    // Si estamos solos en la sala nadie nos ve: solo ping auto-respondido para dejar hibernar el DO
    if (!force && peers.size === 0) {
      sendPingIfDue(now)
      return
    }
    const pose = opts.getPose()
    if (!pose) {
      sendPingIfDue(now)
      return
    }
    // Dentro de una fase nadie en el hub ve el movimiento: solo avisar del cambio de estado o ping auto-respondido
    if (!force && pose.inStage && lastPose?.inStage) {
      sendPingIfDue(now)
      return
    }
    if (!force && lastPose) {
      const stoppedMoving = pose.speed < 0.05 && lastPose.speed >= 0.05
      const moved =
        Math.abs(pose.x - lastPose.x) > 0.08 ||
        Math.abs(pose.y - lastPose.y) > 0.08 ||
        Math.abs(pose.z - lastPose.z) > 0.08 ||
        Math.abs(wrapAngle(pose.yaw - lastPose.yaw)) > 0.12 ||
        Math.abs(pose.pitch - lastPose.pitch) > 0.15 ||
        pose.onGround !== lastPose.onGround ||
        pose.inLiquid !== lastPose.inLiquid ||
        pose.inStage !== lastPose.inStage ||
        stoppedMoving ||
        Math.abs(pose.speed - lastPose.speed) > 0.4
      if (!moved) {
        sendPingIfDue(now)
        return
      }
    }
    lastSentAt = now
    if (!lastPose) lastPose = { ...pose }
    else {
      lastPose.x = pose.x
      lastPose.y = pose.y
      lastPose.z = pose.z
      lastPose.yaw = pose.yaw
      lastPose.pitch = pose.pitch
      lastPose.speed = pose.speed
      lastPose.onGround = pose.onGround
      lastPose.inLiquid = pose.inLiquid
      lastPose.inStage = pose.inStage
    }
    try {
      ws.send(encodePose(pose))
    } catch {}
  }

  const applyPose = (id: number, flags: number, speed: number, view: DataView, offset: number) => {
    const peer = peers.get(id)
    if (!peer) return
    peer.x = view.getFloat32(offset, true)
    peer.y = view.getFloat32(offset + 4, true)
    peer.z = view.getFloat32(offset + 8, true)
    peer.yaw = (view.getInt16(offset + 12, true) / 32767) * Math.PI
    peer.pitch = (view.getInt16(offset + 14, true) / 32767) * (Math.PI / 2)
    peer.speed = speed / 20
    peer.onGround = Boolean(flags & FLAG_GROUND)
    peer.inLiquid = Boolean(flags & FLAG_LIQUID)
    peer.inStage = Boolean(flags & FLAG_STAGE)
  }

  const isPublicRoomKey = (value: string) => !value || value === 'public' || /^hub-\d+$/i.test(value)

  const scheduleReconnect = () => {
    if (!enabled || pausedForHidden || retryTimer) return
    // Con jitter: tras un despliegue del Hub no reconectan todos a la vez
    const wait = Math.round(retryMs * (0.5 + Math.random() * 1.5))
    retryMs = Math.min(15000, Math.round(retryMs * 1.6))
    retryTimer = window.setTimeout(() => {
      retryTimer = 0
      if (enabled && !pausedForHidden) {
        // Si era una sala pública, reconectar vía 'public' para que el servidor asigne en O(1) una sala con hueco
        openSocket(isPublicRoomKey(requestedRoom) ? 'public' : requestedRoom)
      }
    }, wait)
  }

  const openSocket = (targetRoom: string) => {
    clearTimers()
    closeSocket()
    peers.clear()
    opts.onPeersChange(peers)

    if (!enabled || !opts.wsUrl) {
      emitState({ status: 'offline', label: 'Sin conexión', selfId: 0 })
      return
    }
    if (document.hidden) {
      pausedForHidden = true
      emitState({ status: 'offline', label: 'En pausa', selfId: 0 })
      return
    }

    emitState({ status: 'connecting', room: targetRoom, label: 'Conectando…', selfId: 0 })

    let url: URL
    try {
      url = new URL(opts.wsUrl, location.href)
      if (url.protocol === 'http:') url.protocol = 'ws:'
      if (url.protocol === 'https:') url.protocol = 'wss:'
    } catch {
      emitState({ status: 'offline', label: 'URL no válida' })
      return
    }

    url.searchParams.set('room', targetRoom || 'public')
    url.searchParams.set('color', String(color))
    url.searchParams.set('v', '2')

    let socket: WebSocket
    try {
      socket = new WebSocket(url.toString())
    } catch {
      emitState({ status: 'offline', label: 'Desconectado' })
      scheduleReconnect()
      return
    }

    socket.binaryType = 'arraybuffer'
    ws = socket

    socket.onopen = () => {
      if (ws !== socket) return
      lastPose = null
      lastSentAt = performance.now()
      tickTimer = window.setInterval(() => sendPoseIfNeeded(false), TICK_MS)
    }

    socket.onmessage = (event) => {
      if (ws !== socket) return
      if (event.data instanceof ArrayBuffer) {
        const view = new DataView(event.data)
        if (view.byteLength < 2) return
        const type = view.getUint8(0)
        if (type === 1 && view.byteLength === 22) {
          applyPose(view.getUint16(2, true), view.getUint8(1), view.getUint8(20), view, 4)
        } else if (type === 2) {
          const count = view.getUint8(1)
          if (view.byteLength !== 2 + count * 20) return
          for (let offset = 2; offset < view.byteLength; offset += 20) {
            applyPose(view.getUint16(offset, true), view.getUint8(offset + 2), view.getUint8(offset + 3), view, offset + 4)
          }
        }
        return
      }

      if (typeof event.data !== 'string') return
      if (event.data === 'pong') return
      let msg: Record<string, any>
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }

      if (msg.t === 'full') {
        if (typeof msg.next === 'string' && msg.next) {
          room = msg.next
          if (isPublicRoomKey(requestedRoom)) requestedRoom = 'public'
          openSocket(msg.next)
        } else {
          enabled = false
          closeSocket()
          emitState({ status: 'offline', label: 'Sala llena' })
        }
        return
      }

      if (msg.t === 'welcome') {
        retryMs = 1200
        room = String(msg.room || targetRoom)
        peers.clear()
        const list = Array.isArray(msg.peers) ? msg.peers : []
        for (const p of list) {
          peers.set(p.id, {
            id: p.id,
            name: String(p.name || 'Jugador'),
            color: Number(p.color) || 0,
            x: Number(p.x) || 64.5,
            y: Number(p.y) || 8,
            z: Number(p.z) || 75.5,
            yaw: Number(p.yaw) || 0,
            pitch: Number(p.pitch) || 0,
            speed: (Number(p.speed) || 0) / 20,
            onGround: Boolean((Number(p.flags) || 1) & FLAG_GROUND),
            inLiquid: Boolean((Number(p.flags) || 0) & FLAG_LIQUID),
            inStage: Boolean((Number(p.flags) || 0) & FLAG_STAGE),
            emote: null,
            emoteAt: 0,
          })
        }
        opts.onPeersChange(peers)
        emitState({
          status: 'online',
          room: String(msg.room || targetRoom),
          label: String(msg.label || targetRoom),
          isPublic: Boolean(msg.isPublic),
          max: Number(msg.max) || 28,
          total: Number(msg.total) || peers.size + 1,
          selfId: Number(msg.id) || 0,
          selfName: String(msg.name || ''),
        })
        if (peers.size > 0) sendPoseIfNeeded(true)
        return
      }

      if (msg.t === 'stats' && typeof msg.total === 'number') {
        emitState({ total: msg.total })
        return
      }

      if (msg.t === 'join' && msg.peer) {
        const wasAlone = peers.size === 0
        const p = msg.peer
        peers.set(p.id, {
          id: p.id,
          name: String(p.name || 'Jugador'),
          color: Number(p.color) || 0,
          x: Number(p.x) || 64.5,
          y: Number(p.y) || 8,
          z: Number(p.z) || 75.5,
          yaw: Number(p.yaw) || 0,
          pitch: Number(p.pitch) || 0,
          speed: (Number(p.speed) || 0) / 20,
          onGround: Boolean((Number(p.flags) || 1) & FLAG_GROUND),
          inLiquid: Boolean((Number(p.flags) || 0) & FLAG_LIQUID),
          inStage: Boolean((Number(p.flags) || 0) & FLAG_STAGE),
          emote: null,
          emoteAt: 0,
        })
        opts.onPeersChange(peers)
        emitState({})
        if (wasAlone) sendPoseIfNeeded(true)
        return
      }

      if (msg.t === 'leave' && typeof msg.id === 'number') {
        if (peers.delete(msg.id)) {
          opts.onPeersChange(peers)
          emitState({})
        }
        return
      }

      if (msg.t === 'profile' && typeof msg.id === 'number') {
        const peer = peers.get(msg.id)
        if (!peer) return
        if (typeof msg.name === 'string') peer.name = msg.name
        if (typeof msg.color === 'number') peer.color = msg.color
        opts.onPeersChange(peers)
        return
      }

      if (msg.t === 'emote' && typeof msg.id === 'number' && typeof msg.e === 'string') {
        const peer = peers.get(msg.id)
        if (!peer) return
        peer.emote = msg.e as EmoteId
        peer.emoteAt = performance.now()
        opts.onPeerEmote?.(peer, peer.emote)
      }
    }

    socket.onerror = () => {
      // onclose se encarga de reconectar
    }

    socket.onclose = () => {
      if (ws !== socket) return
      ws = null
      clearTimers()
      peers.clear()
      opts.onPeersChange(peers)
      emitState({ status: 'offline', label: enabled && !pausedForHidden ? 'Reconectando…' : 'Desconectado', selfId: 0 })
      if (enabled && !pausedForHidden) scheduleReconnect()
    }
  }

  const onVisibilityChange = () => {
    if (!enabled) return
    if (document.hidden) {
      if (hiddenTimer || pausedForHidden) return
      hiddenTimer = window.setTimeout(() => {
        hiddenTimer = 0
        if (!enabled || !document.hidden) return
        pausedForHidden = true
        clearTimers()
        closeSocket()
        peers.clear()
        opts.onPeersChange(peers)
        emitState({ status: 'offline', label: 'En pausa', selfId: 0 })
      }, HIDDEN_DISCONNECT_MS)
    } else {
      clearHiddenTimer()
      if (pausedForHidden) {
        pausedForHidden = false
        retryMs = 1200
        openSocket(requestedRoom)
      }
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange)

  const onPageHide = () => {
    if (!enabled) return
    pausedForHidden = true
    clearHiddenTimer()
    clearTimers()
    closeSocket()
  }
  const onPageShow = (event: PageTransitionEvent) => {
    if (!event.persisted || !enabled || !pausedForHidden || document.hidden) return
    pausedForHidden = false
    retryMs = 1200
    openSocket(requestedRoom)
  }
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('pageshow', onPageShow)

  return {
    connect(config: { room?: string; color: number }) {
      enabled = true
      pausedForHidden = false
      clearHiddenTimer()
      requestedRoom = config.room?.trim() || 'public'
      room = requestedRoom
      color = config.color
      retryMs = 1200
      openSocket(requestedRoom)
    },
    updateColor(nextColor: number) {
      color = nextColor
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ t: 'profile', color }))
        } catch {}
      }
    },
    sendEmote(emote: EmoteId) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ t: 'emote', e: emote }))
        } catch {}
      }
    },
    disconnect() {
      enabled = false
      pausedForHidden = false
      clearHiddenTimer()
      clearTimers()
      closeSocket()
      peers.clear()
      opts.onPeersChange(peers)
      emitState({ status: 'offline', label: 'Desconectado', selfId: 0 })
    },
    getState: () => state,
    dispose() {
      enabled = false
      pausedForHidden = false
      clearHiddenTimer()
      clearTimers()
      closeSocket()
      peers.clear()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    },
  }
}

export type FactoryHubClient = ReturnType<typeof createFactoryHubClient>
