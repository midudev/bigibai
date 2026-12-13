import { createHmac, timingSafeEqual } from 'node:crypto'
import type { AstroCookies } from 'astro'
import { COUPON_HMAC_SECRET, ENCRYPTION_SECRET } from 'astro:env/server'

const COOKIE_NAME = 'bb_uc'
const TTL_SECONDS = 60 * 10 // 10 minutos
const SIGNATURE_CONTEXT = 'user-cache:v1:'

export type UserAchievementsMap = Record<string, { created_at: string }>

interface UserCachePayload {
  u: string
  c?: number
  a?: string[]
  e: number
}

export interface RequestUserCache {
  getCouponCount(): number | undefined
  setCouponCount(count: number): void
  getAchievements(): UserAchievementsMap | undefined
  setAchievements(achievements: UserAchievementsMap): void
  addAchievement(achievementId: string): void
  clear(): void
}

// Desactivar la caché entre peticiones si no hay una clave de firma independiente.
const signingSecret = COUPON_HMAC_SECRET || ENCRYPTION_SECRET

function sign(payloadB64: string): string | null {
  if (!signingSecret || signingSecret.length < 32) return null
  return createHmac('sha256', signingSecret)
    .update(SIGNATURE_CONTEXT + payloadB64)
    .digest('base64url')
}

function verifySignature(payloadB64: string, sig: string): boolean {
  const expected = sign(payloadB64)
  if (!expected) return false
  const expectedBuf = Buffer.from(expected)
  const actualBuf = Buffer.from(sig)
  if (expectedBuf.length !== actualBuf.length) return false
  return timingSafeEqual(expectedBuf, actualBuf)
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000)
}

function readUserCache(cookies: AstroCookies, userId: string): UserCachePayload | null {
  const raw = cookies.get(COOKIE_NAME)?.value
  if (!raw) return null

  const dot = raw.indexOf('.')
  if (dot <= 0 || dot === raw.length - 1) return null

  const payloadB64 = raw.slice(0, dot)
  const sig = raw.slice(dot + 1)
  if (!verifySignature(payloadB64, sig)) return null

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<UserCachePayload>
    if (parsed.u !== userId) return null
    if (typeof parsed.e !== 'number' || parsed.e <= nowSeconds()) return null
    if (parsed.c !== undefined && (typeof parsed.c !== 'number' || !Number.isInteger(parsed.c) || parsed.c < 0)) {
      return null
    }
    if (parsed.a !== undefined && (!Array.isArray(parsed.a) || !parsed.a.every((id) => typeof id === 'string'))) {
      return null
    }
    return {
      u: parsed.u,
      ...(parsed.c !== undefined ? { c: parsed.c } : {}),
      ...(parsed.a !== undefined ? { a: parsed.a } : {}),
      e: parsed.e,
    }
  } catch {
    return null
  }
}

function writeUserCache(cookies: AstroCookies, payload: UserCachePayload): void {
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = sign(payloadB64)
  if (!signature) return
  const value = `${payloadB64}.${signature}`

  try {
    cookies.set(COOKIE_NAME, value, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: !import.meta.env.DEV,
      maxAge: TTL_SECONDS,
    })
  } catch {
    // Si la respuesta ya empezó a enviarse (streaming), se omite la escritura en esta petición
  }
}

export function clearUserCache(cookies: AstroCookies): void {
  try {
    cookies.delete(COOKIE_NAME, { path: '/' })
  } catch {
    // Ignorar si la respuesta ya empezó a enviarse
  }
}

export function createRequestUserCache(cookies: AstroCookies, userId: string): RequestUserCache {
  let state = readUserCache(cookies, userId)

  const persist = (patch: Partial<Pick<UserCachePayload, 'c' | 'a'>>) => {
    state = {
      ...(state ?? { u: userId, e: 0 }),
      ...patch,
      u: userId,
      e: nowSeconds() + TTL_SECONDS,
    }
    writeUserCache(cookies, state)
  }

  return {
    getCouponCount() {
      return state?.c
    },
    setCouponCount(count: number) {
      persist({ c: count })
    },
    getAchievements() {
      if (!state?.a) return undefined
      return Object.fromEntries(state.a.map((id) => [id, { created_at: '' }]))
    },
    setAchievements(achievements: UserAchievementsMap) {
      const ids = Object.keys(achievements).filter((id) => Boolean(achievements[id]))
      persist({ a: ids })
    },
    addAchievement(achievementId: string) {
      if (!state?.a) return
      if (state.a.includes(achievementId)) return
      persist({ a: [...state.a, achievementId] })
    },
    clear() {
      state = null
      clearUserCache(cookies)
    },
  }
}
