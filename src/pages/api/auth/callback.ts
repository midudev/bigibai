import { createClient } from '@/supabase'
import { type APIRoute } from 'astro'
import { CAMPAIGN } from '@/data/campaign'

const allowedPaths = ['/dashboard', '/registro', '/fabrica', '/']
const CODE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/

// Función para validar si una ruta es segura
function isSafeRedirect(path: string): boolean {
  // Premios (/premios/N) y casillas antiguas (/casilla-N-diciembre, que redirigen a la fábrica)
  if (/^\/(premios\/[1-9]\d?|casilla-[1-9]\d?-diciembre)$/.test(path)) {
    return true
  }
  // Permitir rutas explícitamente permitidas
  return allowedPaths.includes(path)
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
  if (!CODE_PATTERN.test(code)) {
    return redirect('/registro?error=auth_failed')
  }

  // Los enlaces del email llegan con type=otp: sin esto se podría seguir entrando con uno
  // pedido directamente a la API de Supabase
  if (providerType === 'otp' && !CAMPAIGN.emailSignInEnabled) {
    return redirect('/registro?error=email_disabled')
  }

  const supabase = createClient({ request, cookies })

  try {
    const verifyCodePromise =
      providerType === 'otp'
        ? supabase.auth.verifyOtp({
            token_hash: code,
            type: 'email',
          })
        : supabase.auth.exchangeCodeForSession(code)

    const { data, error } = await verifyCodePromise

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
      // Las cookies se guardan automáticamente por el storage personalizado
      return redirect(safePath)
    }
  } catch (error) {
    console.error('[AUTH_CALLBACK_UNEXPECTED_ERROR]', {
      type: providerType,
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
    })
    return redirect(`/registro?error=auth_failed`)
  }

  return redirect(safePath)
}
