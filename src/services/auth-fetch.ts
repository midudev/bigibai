// Supabase sólo respeta Sb-Forwarded-For con una clave secreta. Limitarla a las
// operaciones de Auth con cuota por IP, sin elevar el cliente SSR ni sus lecturas.
const FORWARDED_PATHS = new Set(['/auth/v1/otp', '/auth/v1/verify', '/auth/v1/token'])

export function createAuthFetch(projectUrl: string, clientIp: string | null, secret: string): typeof fetch {
  const origin = new URL(projectUrl).origin

  return async (input, init) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    if (url.origin !== origin || !url.pathname.startsWith('/auth/v1/')) {
      throw new Error('Destino de autenticación no permitido')
    }

    if (clientIp && request.method === 'POST' && FORWARDED_PATHS.has(url.pathname)) {
      // El SDK puede añadir la clave anon en Authorization. No debe suplantar la
      // clave del gateway ni sustituir un JWT de usuario.
      if (request.headers.get('authorization') === 'Bearer ' + request.headers.get('apikey')) {
        request.headers.delete('authorization')
      }
      request.headers.set('apikey', secret)
      request.headers.set('sb-forwarded-for', clientIp)
    }
    // Workers con esta fecha de compatibilidad sólo admite manual o follow.
    // Detener cualquier redirección antes de reenviar credenciales.
    const response = await fetch(request, { redirect: 'manual' })
    if (response.status >= 300 && response.status < 400) {
      throw new Error('Redirección inesperada en Supabase Auth')
    }
    return response
  }
}
