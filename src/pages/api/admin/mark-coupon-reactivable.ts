import type { APIRoute } from 'astro'
import { supabaseAdmin } from '@/supabase-admin'
import { isAdmin } from '@/utils/admin'

export const POST: APIRoute = async ({ request, locals }) => {
  // Verificar autenticación
  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'No autenticado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Verificar que sea admin
  if (!isAdmin(locals.user.id)) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const body = await request.json()
    const { couponId } = body

    if (!couponId) {
      return new Response(JSON.stringify({ error: 'couponId es requerido' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Verificar que el cupón existe y obtener su estado actual
    const { data: coupon, error: fetchError } = await supabaseAdmin
      .from('coupons')
      .select('id, is_used, used_by, used_at')
      .eq('id', couponId)
      .maybeSingle()

    if (fetchError || !coupon) {
      console.error('Error al buscar cupón:', fetchError)
      return new Response(JSON.stringify({ error: 'Cupón no encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Validar que el cupón esté en un estado válido para ser reactivable
    // Solo permitir si está usado
    if (!coupon.is_used) {
      return new Response(
        JSON.stringify({
          error: 'Solo se pueden marcar como reactivables cupones que hayan sido usados',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    }

    // Marcar el cupón como reactivable
    const { data, error } = await supabaseAdmin
      .from('coupons')
      .update({ is_reactivable: true })
      .eq('id', couponId)
      .select('id, is_reactivable')
      .maybeSingle()

    if (error) {
      console.error('Error al marcar cupón como reactivable:', error)
      return new Response(JSON.stringify({ error: 'Error al actualizar el cupón' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!data) {
      return new Response(JSON.stringify({ error: 'Cupón no encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Cupón marcado como reactivable',
        coupon: data,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  } catch (error) {
    console.error('Error al marcar cupón como reactivable:', error)
    return new Response(JSON.stringify({ error: 'Error interno del servidor' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
