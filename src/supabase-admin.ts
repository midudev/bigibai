import { createClient } from '@supabase/supabase-js'
import { PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } from 'astro:env/server'

// Un solo cliente para todas las peticiones del isolate: que nunca guarde ni refresque una sesión,
// o las consultas de un usuario podrían acabar hechas con la de otro
const client = createClient(PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

type Rpc =
  | 'admin_session_active'
  | 'redeem_coupon'
  | 'manage_coupon'
  | 'get_user_id_by_email'
  | 'grant_achievement'
  | 'total_unique_users_with_coupons'
  | 'avg_coupons_per_user'

// La clave sigue siendo privilegiada. Mantener el cliente completo dentro de este
// módulo y canalizar las escrituras de cupones exclusivamente por las transacciones.
export const supabaseAdmin = {
  from(table: 'coupons' | 'user_achievements') {
    const query = client.from(table)
    return { select: query.select.bind(query) }
  },
  saveAchievements(userId: string, achievements: Record<string, unknown>) {
    return client.from('user_achievements').upsert({ user_id: userId, achievements })
  },
  getUserById(id: string) {
    return client.auth.admin.getUserById(id)
  },
  rpc(name: Rpc, args?: Record<string, string>) {
    return client.rpc(name, args)
  },
}
