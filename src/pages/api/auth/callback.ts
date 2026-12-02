import { createClient } from '@/supabase'
import { clearUserCache } from '@/services/user-cache'
import { AUTH_CODE_PATTERN, isSafeRedirect } from '@/utils/auth'
import { type APIRoute } from 'astro'
import { CAMPAIGN } from '@/data/campaign'

async function completeAuth({
  code,
  providerType,
  safePath,
  request,
  cookies,
  redirect,
}: {
  code: string
  providerType: string
  safePath: string
  request: Request
  cookies: Parameters<APIRoute>[0]['cookies']
  redirect: Parameters<APIRoute>[0]['redirect']
}) {
  const supabase = createClient({ request, cookies })

  try {
    const { data, error } =
      providerType === 'otp'
        ? await supabase.auth.verifyOtp({
            token_hash: code,
            type: 'email',
          })
        : await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      // Si ya hay sesión (doble clic, o el enlace se abre otra vez después de entrar) no hace falta
      // mostrar un error
      const {
        data: { user },
      } = await supabase.auth.getUser()

      // Campos sueltos: el objeto de error entero no se ve en los logs del Worker. Nunca el código
      console.error('[AUTH_CALLBACK_ERROR]', {
        type: providerType,
        code: error.code,
        status: error.status,
        name: error.name,
        message: error.message,
        alreadySignedIn: Boolean(user),
      })

      if (user) return redirect(safePath)

      // otp_expired: el enlace caducó, ya se usó o se anuló al pedir otro (solo vale el último)
      return redirect(
        providerType === 'otp' && error.code === 'otp_expired'
          ? '/registro?error=link_expired'
          : '/registro?error=auth_failed'
      )
    }

    if (data.session) {
      clearUserCache(cookies)
      // Las cookies se guardan automáticamente por el storage personalizado
      return redirect(safePath)
    }
  } catch (error) {
    console.error('[AUTH_CALLBACK_UNEXPECTED_ERROR]', {
      type: providerType,
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
    })
    return redirect('/registro?error=auth_failed')
  }

  return redirect(safePath)
}

export const GET: APIRoute = async ({ request, url, cookies, redirect }) => {
  if (!CAMPAIGN.signInEnabled) return redirect('/registro')

  const code = url.searchParams.get('code')
  const next = url.searchParams.get('next') || '/dashboard'
  const safePath = isSafeRedirect(next) ? next : '/dashboard'
  const providerType = url.searchParams.get('type') || 'google'

  if (!code) {
    return redirect('/registro?error=no_code')
  }

  // Código PKCE (UUID) o token_hash del email: lo que no tenga esa forma no llega a Supabase Auth
  if (!AUTH_CODE_PATTERN.test(code)) {
    return redirect('/registro?error=auth_failed')
  }

  // Los enlaces del email llegan con type=otp: no consumimos el token en GET porque los escáneres
  // de correo (Safe Links, antivirus, vistas previas) lo queman antes de que el usuario haga clic
  if (providerType === 'otp') {
    if (!CAMPAIGN.emailSignInEnabled) {
      return redirect('/registro?error=email_disabled')
    }

    // Si ya tiene sesión activa en este navegador, evitamos el paso intermedio
    const supabase = createClient({ request, cookies })
    const { data } = await supabase.auth.getClaims()
    if (data?.claims) {
      return redirect(safePath)
    }

    const confirmUrl = new URL('/auth/confirmar', url)
    confirmUrl.searchParams.set('code', code)
    if (safePath !== '/dashboard') confirmUrl.searchParams.set('next', safePath)
    return redirect(confirmUrl.pathname + confirmUrl.search)
  }

  return completeAuth({ code, providerType, safePath, request, cookies, redirect })
}

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!CAMPAIGN.signInEnabled) return redirect('/registro')

  const formData = await request.formData().catch(() => null)
  const code = typeof formData?.get('code') === 'string' ? String(formData.get('code')) : ''
  const next = typeof formData?.get('next') === 'string' ? String(formData.get('next')) : '/dashboard'
  const providerType =
    typeof formData?.get('type') === 'string' ? String(formData.get('type')) : 'otp'
  const safePath = isSafeRedirect(next) ? next : '/dashboard'

  if (!code) {
    return redirect('/registro?error=no_code')
  }

  if (!AUTH_CODE_PATTERN.test(code)) {
    return redirect('/registro?error=auth_failed')
  }

  if (providerType === 'otp' && !CAMPAIGN.emailSignInEnabled) {
    return redirect('/registro?error=email_disabled')
  }

  return completeAuth({ code, providerType, safePath, request, cookies, redirect })
}
