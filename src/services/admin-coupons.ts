import type { APIRoute } from 'astro'
import { supabaseAdmin } from '@/supabase-admin'

type Operation = 'delete_duplicate' | 'mark_reactivable' | 'reset'

const failures: Record<string, [number, string]> = {
  not_found: [404, 'Cupón no encontrado'],
  original_not_found: [404, 'Cupón original no encontrado'],
  not_duplicate: [400, 'Este cupón no es un duplicado'],
  unused: [400, 'El cupón no ha sido usado'],
  has_duplicate: [409, 'Elimina el segundo uso antes de modificar el original'],
}

export function manageCoupon(operation: Operation): APIRoute {
  return async ({ request, locals }) => {
    if (!locals.user) return Response.json({ error: 'No autenticado' }, { status: 401 })
    if (!locals.adminVerified) return Response.json({ error: 'No autorizado' }, { status: 403 })

    const key = operation === 'delete_duplicate' ? 'duplicateCouponId' : 'couponId'
    const body = await request.json<Record<string, unknown>>().catch(() => null)
    const value = body?.[key]
    if (
      (typeof value !== 'string' && (typeof value !== 'number' || !Number.isSafeInteger(value))) ||
      !/^[1-9]\d{0,18}$/.test(String(value)) ||
      BigInt(value) > 9223372036854775807n
    ) {
      return Response.json({ error: 'Identificador de cupón inválido' }, { status: 400 })
    }

    try {
      const { data, error } = await supabaseAdmin.rpc('manage_coupon', {
        p_coupon_id: String(value),
        p_action: operation,
      })
      if (error || data?.status !== 'ok') {
        if (!error && Object.hasOwn(failures, data?.status)) {
          const [status, message] = failures[data.status]
          return Response.json({ error: message }, { status })
        }
        throw new Error('manage_coupon')
      }

      if (operation === 'delete_duplicate') {
        return Response.json({
          success: true,
          message: 'Cupón duplicado eliminado y original reactivado correctamente',
          deletedCouponId: value,
          reactivatedCouponId: data.id,
        })
      }
      const mark = operation === 'mark_reactivable'
      return Response.json({
        success: true,
        message: mark ? 'Cupón marcado como reactivable' : 'Cupón reseteado correctamente',
        coupon: mark ? { id: data.id, is_reactivable: true } : { id: data.id },
      })
    } catch {
      console.error('[ADMIN_COUPON_ERROR]', { operation })
      return Response.json({ error: 'Error al actualizar el cupón' }, { status: 500 })
    }
  }
}
