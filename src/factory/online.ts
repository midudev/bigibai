// Cliente ligero y cacheado para consultar cuántos jugadores hay online en La Fábrica

const CLIENT_CACHE_MS = 20_000
const REFRESH_INTERVAL_MS = 45_000
const STORAGE_KEY = 'bigibai:factory-online:v1'

interface CachedCount {
  total: number
  at: number
}

type Listener = (total: number) => void

let memoryCache: CachedCount | null = null
let inFlight: Promise<number | null> | null = null
let activeUrl = ''
let refreshTimer: number | null = null
let visibilityBound = false
const listeners = new Set<Listener>()

export function getFactoryOnlineUrl(wsUrl?: string): string {
  const raw = wsUrl?.trim()
  if (raw) {
    try {
      const base = typeof location !== 'undefined' ? location.href : 'https://www.bigibai.com/'
      const url = new URL(raw, base)
      if (url.protocol === 'ws:') url.protocol = 'http:'
      if (url.protocol === 'wss:') url.protocol = 'https:'
      url.pathname = url.pathname.replace(/\/ws\/?$/, '/online')
      url.search = ''
      return raw.startsWith('/') ? url.pathname : url.toString()
    } catch {}
  }
  return import.meta.env.DEV ? 'http://localhost:8787/online' : '/factory-hub/online'
}

function readCached(): CachedCount | null {
  const now = Date.now()
  if (memoryCache && now - memoryCache.at < CLIENT_CACHE_MS) {
    return memoryCache
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedCount>
    if (typeof parsed.total === 'number' && typeof parsed.at === 'number' && now - parsed.at < CLIENT_CACHE_MS) {
      memoryCache = { total: Math.max(0, Math.floor(parsed.total)), at: parsed.at }
      return memoryCache
    }
  } catch {}
  return null
}

function writeCached(total: number) {
  const entry: CachedCount = { total, at: Date.now() }
  memoryCache = entry
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entry))
  } catch {}
}

function notify(total: number) {
  for (const listener of listeners) {
    listener(total)
  }
}

async function fetchOnlineCount(url: string, force = false): Promise<number | null> {
  if (!force) {
    const cached = readCached()
    if (cached) return cached.total
  }
  if (inFlight) return inFlight

  inFlight = (async () => {
    try {
      // La zona impone 4 h de caché de navegador; el recuento ya se cachea en sessionStorage
      const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
      if (!res.ok) return null
      const data = (await res.json()) as { total?: unknown }
      const total = Number(data?.total)
      if (!Number.isFinite(total) || total < 0) return null
      const normalized = Math.floor(total)
      writeCached(normalized)
      notify(normalized)
      return normalized
    } catch {
      return null
    } finally {
      inFlight = null
    }
  })()

  return inFlight
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible' && listeners.size > 0 && activeUrl) {
    void fetchOnlineCount(activeUrl)
  }
}

function ensurePolling(url: string) {
  activeUrl = url
  if (refreshTimer === null) {
    refreshTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || listeners.size === 0) return
      void fetchOnlineCount(activeUrl, true)
    }, REFRESH_INTERVAL_MS)
  }
  if (!visibilityBound) {
    visibilityBound = true
    document.addEventListener('visibilitychange', onVisibilityChange)
  }
}

function stopPollingIfIdle() {
  if (listeners.size > 0) return
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer)
    refreshTimer = null
  }
  if (visibilityBound) {
    visibilityBound = false
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}

export function subscribeFactoryOnline(url: string, listener: Listener): () => void {
  listeners.add(listener)
  ensurePolling(url)

  const cached = readCached()
  if (cached) {
    listener(cached.total)
  } else {
    void fetchOnlineCount(url)
  }

  return () => {
    listeners.delete(listener)
    stopPollingIfIdle()
  }
}
