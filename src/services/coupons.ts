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

// Una sola consulta por petición (y cacheada en cookie firmada entre peticiones)
export function getUserCouponCount(locals: App.Locals): Promise<number> {
  if (!locals.user) return Promise.resolve(0)

  const cached = locals.userCache?.getCouponCount()
  if (cached !== undefined) return Promise.resolve(cached)

  let count = requestCounts.get(locals)
  if (!count) {
    count = countUserCoupons(locals.user.id).then((total) => {
      if (total !== undefined) {
        locals.userCache?.setCouponCount(total)
        return total
      }
      return 0
    })
    requestCounts.set(locals, count)
  }
  return count
}
