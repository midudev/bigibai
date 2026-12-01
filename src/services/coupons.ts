import { supabaseAdmin } from '@/supabase-admin'

const requestCounts = new WeakMap<App.Locals, Promise<number>>()

export async function countUserCoupons(userId: string): Promise<number | undefined> {
  const { count, error } = await supabaseAdmin
    .from('coupons')
    .select('id', { count: 'exact', head: true })
    .eq('used_by', userId)
    .eq('is_used', true)

  if (error) console.error('[COUPON_COUNT_ERROR]', { userId, error })

  return count ?? undefined
}

// Una sola consulta por petición aunque la pidan la página y la cabecera
export function getUserCouponCount(locals: App.Locals): Promise<number> {
  if (!locals.user) return Promise.resolve(0)

  let count = requestCounts.get(locals)
  if (!count) {
    count = countUserCoupons(locals.user.id).then((total) => total ?? 0)
    requestCounts.set(locals, count)
  }
  return count
}
