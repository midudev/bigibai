import { createClient } from '@/supabase'
import { clearUserCache } from '@/services/user-cache'
import type { APIRoute } from 'astro'

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const supabase = createClient({ request, cookies })

  const { error } = await supabase.auth.signOut()
  if (error) {
    return new Response('No se pudo cerrar la sesión', { status: 500 })
  }

  clearUserCache(cookies)

  return redirect('/')
}
