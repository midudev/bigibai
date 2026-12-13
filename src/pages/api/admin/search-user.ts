import type { APIRoute } from 'astro'
import { supabaseAdmin } from '@/supabase-admin'

export const POST: APIRoute = async ({ request, locals }) => {
  // Verificar autenticación
  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'No autenticado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Verificar que sea admin
  if (!locals.adminVerified) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Mantener emails e identificadores fuera de la URL y los registros de acceso.
  const body = await request.json<{ query?: unknown }>().catch(() => null)
  const query = typeof body?.query === 'string' ? body.query.trim() : ''

  if (!query || query.length > 255) {
    return Response.json({ error: 'Email o ID no válido' }, { status: 400 })
  }

  try {
    let userId: string | null = null

    // Detectar si es un UUID (ID de usuario) o un email
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const isUUID = uuidRegex.test(query)

    if (isUUID) {
      // Si es un UUID, usarlo directamente
      userId = query
    } else {
      // Si no es UUID, asumir que es un email y buscar el usuario
      const { data: foundUserId, error: rpcError } = await supabaseAdmin.rpc(
        'get_user_id_by_email',
        {
          p_email: query,
        }
      )

      if (rpcError) {
        console.error('Error al buscar usuario por email')
        return new Response(JSON.stringify({ error: 'Error al buscar usuario' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      userId = foundUserId
    }

    if (!userId) {
      return new Response(JSON.stringify({ error: 'Usuario no encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Obtener los detalles completos del usuario y sus cupones en paralelo
    const [
      { data: userResponse, error: userError },
      { data: coupons, error: couponsError },
    ] = await Promise.all([
      supabaseAdmin.getUserById(userId),
      supabaseAdmin
        .from('coupons')
        .select('id, used_at')
        .eq('used_by', userId)
        .eq('is_used', true)
        .order('used_at', { ascending: false }),
    ])

    if (userError || !userResponse.user) {
      console.error('Error al obtener detalles del usuario')
      return new Response(JSON.stringify({ error: 'Error al obtener detalles del usuario' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const user = userResponse.user

    if (couponsError) {
      console.error('Error al obtener cupones')
      return Response.json({ error: 'Error al consultar los cupones' }, { status: 500 })
    }

    // Preparar la respuesta con la información del usuario
    const metadata = user.user_metadata ?? {}
    const userData = {
      id: user.id,
      email: user.email,
      name:
        metadata.full_name ||
        metadata.name ||
        metadata.display_name ||
        (metadata.first_name && metadata.last_name
          ? `${metadata.first_name} ${metadata.last_name}`
          : null) ||
        metadata.first_name ||
        metadata.last_name ||
        null,
      provider: user.app_metadata?.provider || null,
      created_at: user.created_at,
      email_confirmed_at: user.email_confirmed_at,
      last_sign_in_at: user.last_sign_in_at,
      coupons: (coupons ?? []).map(({ id, used_at }) => ({ id, used_at })),
    }

    return new Response(JSON.stringify(userData), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    console.error('Error al buscar usuario')
    return new Response(JSON.stringify({ error: 'Error interno del servidor' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
