import { defineMiddleware, sequence } from 'astro:middleware'
import type { APIContext } from 'astro'
import type { JwtPayload } from '@supabase/supabase-js'
import { createClient } from '@/supabase'
import { createRequestUserCache } from '@/services/user-cache'
import { checkAdminSession } from '@/utils/admin'
import { CAMPAIGN } from '@/data/campaign'

const protectedRoutes = ['/dashboard', '/admin']
const redirectRoutes = ['/registro']
const publicRoutes = ['/aviso-legal', '/bases-legales', '/politica-de-cookies', '/privacidad', '/api/csp-report', '/api/auth/signin', '/api/auth/callback', '/api/auth/signout', '/video/reel-ibai.mp4']

const UNLOCK_DOORS_PARAM = 'abrir'
const UNLOCK_DOORS_COOKIE = 'puertas-abiertas'
const UNLOCK_OFF_VALUES = new Set(['0', 'false', 'off'])

// www.bigibai.com (de `site` en astro.config.mjs). El dominio raíz redirige aquí
const CANONICAL_HOST = new URL(import.meta.env.SITE).hostname
const APEX_HOST = CANONICAL_HOST.replace(/^www\./, '')
const SENSITIVE_PATH = /^\/(?:admin|dashboard|api\/(?:admin|auth)|auth\/confirmar|_actions)(?:\/|$)/

// Los estáticos reciben las mismas cabeceras desde public/_headers
const SECURITY_HEADERS = {
  'X-DNS-Prefetch-Control': 'on',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Mantener la política activa. Medir por separado la compatibilidad con el router,
  // Turnstile y los scripts versionados de Map.astro antes de exigir script-src.
  'Reporting-Endpoints': 'csp="/api/csp-report"',
  'Content-Security-Policy-Report-Only':
    "script-src 'self' https://challenges.cloudflare.com https://unpkg.com/leaflet@1.9.4/dist/leaflet.js https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js https://unpkg.com/supercluster@8.0.1/dist/supercluster.min.js; script-src-attr 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; report-uri /api/csp-report; report-to csp",
  'Content-Security-Policy':
    "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src-attr 'none'; upgrade-insecure-requests",
}
// Sin includeSubDomains (ni preload, que lo exige) mientras el seguimiento de clics de Mailgun use
// http://email.bigibai.com: con él, los enlaces de los emails de acceso fallarían por HTTPS
const HSTS_HEADER = 'max-age=63072000'

// Rutas que no necesitan verificación de autenticación
function shouldSkipAuth(pathname: string): boolean {
  // Skip rutas públicas que nunca necesitan auth
  return publicRoutes.includes(pathname)
}

// ?abrir desbloquea todas las puertas y se guarda en una cookie; ?abrir=off vuelve al modo normal
function resolveUnlockAllDoors(context: APIContext): boolean {
  const param = context.url.searchParams.get(UNLOCK_DOORS_PARAM)

  if (param !== null) {
    if (UNLOCK_OFF_VALUES.has(param.toLowerCase())) {
      context.cookies.delete(UNLOCK_DOORS_COOKIE, { path: '/' })
      return false
    }

    context.cookies.set(UNLOCK_DOORS_COOKIE, '1', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: !import.meta.env.DEV,
    })
    return true
  }

  return context.cookies.get(UNLOCK_DOORS_COOKIE)?.value === '1'
}

// La web solo ofrece enlace mágico y Google, pero la API de Supabase Auth también acepta altas con
// contraseña (y sin confirmar el email). Sin esto, alguien podría registrar el email de otra
// persona con una contraseña suya y entrar después en su cuenta cuando ella participe
function isPasswordSession(amr: JwtPayload['amr'] = []): boolean {
  return amr.some((entry) => (typeof entry === 'string' ? entry : entry.method) === 'password')
}

function setSecurityHeaders(response: Response, url: URL) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }
  if (url.protocol === 'https:') response.headers.set('Strict-Transport-Security', HSTS_HEADER)

  // Solo se indexa el dominio canónico (no workers.dev ni previews)
  if (url.hostname !== CANONICAL_HOST) response.headers.set('X-Robots-Tag', 'noindex')

  // El HTML depende de la sesión: que ninguna caché compartida lo guarde
  if (SENSITIVE_PATH.test(url.pathname)) {
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    response.headers.set('X-Robots-Tag', 'noindex')
  } else if (!response.headers.has('Cache-Control')) {
    response.headers.set('Cache-Control', 'private, no-cache')
  }
}

// bigibai.com -> www.bigibai.com (lo que hacía Vercel)
const canonicalHost = defineMiddleware((context, next) => {
  if (context.url.hostname !== APEX_HOST) return next()

  const url = new URL(context.url)
  url.hostname = CANONICAL_HOST
  return context.redirect(url.toString(), 308)
})

// Las antiguas páginas de cada casilla ahora son puertas de la fábrica
const LEGACY_DOOR_PATH = /^\/casilla-(\d{1,2})-diciembre\/?$/i

const legacyDoors = defineMiddleware((context, next) => {
  const match = LEGACY_DOOR_PATH.exec(context.url.pathname)
  if (!match) return next()

  const url = new URL('/fabrica', context.url)
  url.search = context.url.search
  const day = Number(match[1])
  if (day >= 1 && day <= CAMPAIGN.totalDays) url.searchParams.set('puerta', String(day))
  return context.redirect(url.pathname + url.search, 301)
})

// Sin barra final (excepto "/"): misma URL que el canonical y el sitemap
const canonicalTrailingSlash = defineMiddleware((context, next) => {
  const { pathname } = context.url
  if (
    (context.request.method !== 'GET' && context.request.method !== 'HEAD') ||
    pathname === '/' ||
    !pathname.endsWith('/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_actions/')
  ) {
    return next()
  }

  const url = new URL(context.url)
  url.pathname = pathname.replace(/\/+$/, '') || '/'
  return context.redirect(url.toString(), 308)
})

const blockFormActions = defineMiddleware((context, next) => {
  if (context.request.method === 'POST' && context.url.searchParams.has('_action')) {
    return new Response(null, { status: 404 })
  }
  return next()
})

const securityHeaders = defineMiddleware(async (context, next) => {
  const url = context.url
  const response = await next()

  try {
    setSecurityHeaders(response, url)
    return response
  } catch {
    // Algunas respuestas (p. ej. Response.redirect) tienen las cabeceras inmutables
    const copy = new Response(response.body, response)
    setSecurityHeaders(copy, url)
    return copy
  }
})

const auth = defineMiddleware(async (context, next) => {
  const { pathname } = context.url

  context.locals.now = new Date()
  context.locals.unlockAllDoors = false
  context.locals.adminVerified = false

  // Skip auth check para rutas que no lo necesitan
  if (shouldSkipAuth(pathname)) {
    return next()
  }

  const supabase = createClient({
    request: context.request,
    cookies: context.cookies,
  })

  // Las cuentas normales mantienen la verificación local del JWT con el JWKS en caché.
  const { data } = await supabase.auth.getClaims()
  let claims = data?.claims

  if (claims && (isPasswordSession(claims.amr) || claims.is_anonymous)) {
    await supabase.auth.signOut({ scope: 'local' })
    claims = undefined
  }

  if (claims) {
    const session = await checkAdminSession(claims.sub, claims.session_id)
    if (session === 'unavailable') {
      return Response.json({ error: 'No se pudo verificar la sesión' }, {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      })
    }
    if (session === 'revoked') claims = undefined
    context.locals.adminVerified = session === 'active'
  }

  const user = claims
    ? { id: claims.sub, email: claims.email, user_metadata: claims.user_metadata ?? {} }
    : null

  // Solo los administradores pueden desbloquear todas las puertas con ?abrir
  if (context.locals.adminVerified) {
    context.locals.unlockAllDoors = resolveUnlockAllDoors(context)
  }

  // Verificar si es una ruta protegida (incluye rutas que empiezan con /admin)
  const isProtectedRoute = protectedRoutes.includes(pathname)

  if (!user && isProtectedRoute) {
    return context.redirect('/registro')
  }

  if (user && redirectRoutes.includes(pathname)) {
    return context.redirect('/dashboard')
  }

  context.locals.user = user
  context.locals.sessionId = claims?.session_id
  if (user) {
    context.locals.userCache = createRequestUserCache(context.cookies, user.id)
  }

  return next()
})

export const onRequest = sequence(
  securityHeaders,
  canonicalHost,
  legacyDoors,
  canonicalTrailingSlash,
  blockFormActions,
  auth,
)
