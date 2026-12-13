import { ADMIN_USERS_IDS } from 'astro:env/server'
import { supabaseAdmin } from '@/supabase-admin'

const ADMIN_IDS = new Set(ADMIN_USERS_IDS.split(',').map((id) => id.trim()).filter(Boolean))

// Sólo se invoca con los claims firmados de getClaims. No cachear entre peticiones.
export async function checkAdminSession(userId: string, sessionId: string | undefined) {
  if (!ADMIN_IDS.has(userId)) return 'regular'
  if (!sessionId) return 'revoked'

  try {
    const { data, error } = await supabaseAdmin.rpc('admin_session_active', {
      p_user_id: userId,
      p_session_id: sessionId,
    })
    if (!error && typeof data === 'boolean') return data ? 'active' : 'revoked'
  } catch {
    // Si Auth no está disponible, tampoco se conceden permisos por el JWT local.
  }
  console.error('[ADMIN_SESSION_CHECK_ERROR]')
  return 'unavailable'
}
