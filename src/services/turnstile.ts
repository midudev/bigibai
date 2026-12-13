import { TURNSTILE_SECRET_KEY } from 'astro:env/server'
import type { TurnstileAction } from '@/utils/turnstile'

// En desarrollo se usa la pareja de claves de prueba de Cloudflare.
const SECRET_KEY = import.meta.env.DEV ? '1x0000000000000000000000000000000AA' : TURNSTILE_SECRET_KEY
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * Valida con Cloudflare el token del widget. Cada token solo se puede validar una vez
 */
export async function verifyTurnstile(token: string, ip: string, action: TurnstileAction): Promise<boolean> {
  if (!SECRET_KEY) {
    console.error('[TURNSTILE] Falta TURNSTILE_SECRET_KEY')
    return false
  }

  const body = new URLSearchParams({ secret: SECRET_KEY, response: token })
  if (ip !== 'unknown') body.set('remoteip', ip)

  try {
    const response = await fetch(SITEVERIFY_URL, { method: 'POST', body })
    if (!response.ok) return false
    const result = await response.json<{ success: boolean; hostname?: string; action?: string }>()
    if (result?.success !== true) return false
    // Las claves de prueba devuelven un dominio y una acción simulados.
    if (import.meta.env.DEV) return true
    return result.action === action &&
      (result.hostname === 'www.bigibai.com' || result.hostname === 'bigibai.com')
  } catch {
    console.error('[TURNSTILE] Error al validar el token')
    return false
  }
}
