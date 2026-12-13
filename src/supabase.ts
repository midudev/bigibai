import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import type { AstroCookies } from 'astro'
import { createAuthFetch } from '@/services/auth-fetch'
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, SUPABASE_SECRET_KEY } from 'astro:env/server'

export function createClient({ request, cookies }: { request: Request; cookies: AstroCookies }) {
  // Supabase Auth limita por IP y todas las peticiones del Worker le llegan desde la misma IP de
  // Cloudflare: sin esto, los límites serían compartidos por toda la web
  const clientIp = request.headers.get('cf-connecting-ip')

  const { auth } = createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, {
    global: { fetch: createAuthFetch(PUBLIC_SUPABASE_URL, clientIp, SUPABASE_SECRET_KEY) },
    cookies: {
      getAll() {
        return parseCookieHeader(request.headers.get('Cookie') ?? '')
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookies.set(name, value, {
            ...options,
            // 1 week. maxAge 0 es como borra Supabase las cookies al cerrar sesión: se respeta
            maxAge: options.maxAge === 0 ? 0 : 60 * 60 * 24 * 7,
            // Supabase solo se usa en el servidor: el JS de la página no necesita leer la sesión,
            // así que un XSS no podría robarla
            httpOnly: true,
            secure: !import.meta.env.DEV,
          })
        })
      },
    },
  })

  // No exponer la API de datos ni auth.admin a los consumidores de este cliente.
  return {
    auth: {
      getClaims: auth.getClaims.bind(auth),
      getUser: auth.getUser.bind(auth),
      signInWithOAuth: auth.signInWithOAuth.bind(auth),
      signInWithOtp: auth.signInWithOtp.bind(auth),
      verifyOtp: auth.verifyOtp.bind(auth),
      exchangeCodeForSession: auth.exchangeCodeForSession.bind(auth),
      signOut: auth.signOut.bind(auth),
    },
  }
}
