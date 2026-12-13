import { checkRateLimit, RATE_LIMIT_MESSAGE } from '@/services/ratelimit'
import { verifyTurnstile } from '@/services/turnstile'
import { countUserCoupons } from '@/services/coupons'
import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions'
import { z } from 'astro:schema'
import { supabaseAdmin } from '@/supabase-admin'
import { createClient } from '@/supabase'
import { hashCoupon } from '@/utils/crypto'
import { checkActiveSession } from '@/utils/admin'
import { isValidCouponFormat, normalizeCoupon } from '@/utils/coupon'
import { emailSchema } from '@/validations/email'
import { grantAchievement } from '@/utils/achievements'
import { getCampaignPhase } from '@/utils/campaign'
import { CAMPAIGN } from '@/data/campaign'

// IP real del cliente. Cloudflare sobrescribe `cf-connecting-ip` en cada petición; x-forwarded-for
// y x-real-ip los puede mandar cualquiera y servirían para saltarse el rate limit por IP
function getClientIp(ctx: ActionAPIContext): string {
  return ctx.request.headers.get('cf-connecting-ip') || ctx.clientAddress || 'unknown'
}

// En IPv6 un mismo cliente suele disponer de un bloque /64 completo: agrupamos por prefijo /64
// para que rotar la parte de host no reinicie el contador de rate limit
function getRateLimitIpKey(ip: string): string {
  const clean = ip.trim().toLowerCase().split('%')[0]
  if (!clean.includes(':')) return clean

  // IPv4 mapeada en IPv6 (::ffff:192.0.2.1)
  if (clean.startsWith('::ffff:') && clean.includes('.')) {
    return clean.slice(7)
  }

  const halves = clean.split('::')
  if (halves.length > 2) return clean

  const left = halves[0] ? halves[0].split(':') : []
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = 8 - (left.length + right.length)
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return clean

  const groups = [...left, ...Array<string>(missing).fill('0'), ...right]
  if (groups.length !== 8) return clean

  return `${groups
    .slice(0, 4)
    .map((group) => group.padStart(4, '0'))
    .join(':')}::/64`
}

const COUPON_ERRORS: Record<string, string> = {
  invalid: 'Este cupón no es válido',
  used: 'Este cupón ya ha sido utilizado previamente',
  same_user: 'Ya has usado este cupón en tu cuenta anteriormente',
  duplicate: 'Este cupón ya ha sido reutilizado el máximo de veces permitidas',
}

const MAGIC_LINK_COOLDOWN_SECONDS = 60

// Supabase impone una espera de 60 s entre enlaces al mismo correo
// («For security purposes, you can only request this after N seconds»)
function getSupabaseRetryAfterSeconds(error: {
  status?: number
  code?: string
  message?: string
}): number | null {
  const match = error.message?.match(/after\s+(\d+)\s+seconds?/i)
  if (match) {
    const seconds = Number.parseInt(match[1], 10)
    if (Number.isFinite(seconds) && seconds > 0) return seconds
  }

  if (
    error.status === 429 ||
    error.code === 'over_email_send_rate_limit' ||
    error.code === 'over_request_rate_limit'
  ) {
    return MAGIC_LINK_COOLDOWN_SECONDS
  }

  return null
}

function formatMagicLinkCooldownMessage(seconds: number): string {
  return seconds === 1
    ? 'Espera 1 segundo antes de pedir otro enlace.'
    : `Espera ${seconds} segundos antes de pedir otro enlace.`
}

async function assertAchievementRateLimit(userId: string) {
  if (await checkRateLimit('achievementUser', userId)) return
  console.warn('[RATE_LIMIT_BLOCK_ACHIEVEMENT]')
  throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: RATE_LIMIT_MESSAGE })
}

export const server = {
  sendMagicLink: defineAction({
    input: z.object({
      email: emailSchema,
      // Token de Turnstile (src/services/turnstile.ts)
      captchaToken: z.string().min(1).max(2048),
    }),
    async handler({ email, captchaToken }, ctx) {
      if (!CAMPAIGN.signInEnabled || !CAMPAIGN.emailSignInEnabled) {
        throw new ActionError({
          code: 'FORBIDDEN',
          message: 'El acceso por email está desactivado temporalmente',
        })
      }

      const ip = getClientIp(ctx)
      const rateLimitIp = getRateLimitIpKey(ip)

      const rateLimited = (bucket: 'email' | 'ip') => {
        console.warn('[RATE_LIMIT_BLOCK_MAGIC_LINK]', { bucket })
        return new ActionError({ code: 'TOO_MANY_REQUESTS', message: RATE_LIMIT_MESSAGE })
      }

      // La IP se cuenta antes del CAPTCHA (cada validación es una petición a Cloudflare) y el email
      // después: si no, cualquiera podría dejar sin enlace a otra persona pidiendo uno para su email
      // cada minuto, sin resolver el desafío
      if (!(await checkRateLimit('magicLinkIp', rateLimitIp))) throw rateLimited('ip')

      if (!(await verifyTurnstile(captchaToken, ip, 'magic_link'))) {
        throw new ActionError({
          code: 'FORBIDDEN',
          message:
            'No hemos podido comprobar que no eres un robot. Recarga la página e inténtalo de nuevo.',
        })
      }

      if (!(await checkRateLimit('magicLinkEmail', email))) throw rateLimited('email')

      try {
        const supabase = createClient({ request: ctx.request, cookies: ctx.cookies })

        // Enviar el magic link usando Supabase Auth
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${ctx.url.origin}/api/auth/callback`,
          },
        })

        if (error) {
          const retryAfter = getSupabaseRetryAfterSeconds(error)
          if (retryAfter !== null) {
            console.warn('[RATE_LIMIT_BLOCK_MAGIC_LINK]', {
              bucket: 'supabase',
            })
            throw new ActionError({
              code: 'TOO_MANY_REQUESTS',
              message: formatMagicLinkCooldownMessage(retryAfter),
            })
          }

          console.error('[MAGIC_LINK_ERROR]')

          // No revelar si el email existe o no por seguridad
          throw new ActionError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Error al enviar el enlace mágico. Inténtalo de nuevo más tarde.',
          })
        }

        return {
          success: true,
          message: '¡Revisa tu email! Te hemos enviado un enlace para iniciar sesión',
          retryAfter: MAGIC_LINK_COOLDOWN_SECONDS,
        }
      } catch (error) {
        if (error instanceof ActionError) {
          throw error
        }

        console.error('[MAGIC_LINK_UNEXPECTED_ERROR]')

        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error inesperado al procesar la solicitud',
        })
      }
    },
  }),

  validateCoupon: defineAction({
    input: z.object({
      coupon: z
        .string({
          error: (issue) => issue.input === undefined ? 'El código del cupón es requerido' : 'El código del cupón debe ser un texto',
        })
        .trim()
        .min(1, 'El código del cupón no puede estar vacío')
        .max(15, 'El código del cupón es demasiado largo'),
      // Token de Turnstile (src/services/turnstile.ts)
      captchaToken: z.string().min(1).max(2048),
    }),
    async handler({ coupon, captchaToken }, ctx) {
      // El periodo de registro lo marca la configuración de la campaña (src/data/campaign.ts)
      const phase = getCampaignPhase(ctx.locals.now)

      if (phase !== 'registration') {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message:
            phase === 'upcoming'
              ? 'El registro de calendarios todavía no está abierto'
              : 'El plazo para validar cupones ha finalizado',
        })
      }

      const user = ctx.locals.user

      if (!user) {
        throw new ActionError({
          code: 'UNAUTHORIZED',
          message: 'Debes iniciar sesión para validar cupones',
        })
      }

      const ip = getClientIp(ctx)
      const rateLimitIp = getRateLimitIpKey(ip)

      // Rate limiting para validación de cupones (por IP y por usuario), antes del CAPTCHA
      const [byIp, byUser] = await Promise.all([
        checkRateLimit('couponIp', rateLimitIp),
        checkRateLimit('couponUser', user.id),
      ])

      const failed = (!byIp && 'ip') || (!byUser && 'user') || null

      if (failed) {
        console.warn('[RATE_LIMIT_BLOCK_COUPON]', { bucket: failed })

        throw new ActionError({
          code: 'TOO_MANY_REQUESTS',
          message: RATE_LIMIT_MESSAGE,
        })
      }

      // Normalizar y validar formato del cupón antes de llamar a Cloudflare Turnstile
      const normalizedCoupon = normalizeCoupon(coupon)

      if (!isValidCouponFormat(normalizedCoupon)) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: 'El formato del cupón debe ser XXXX-XXXX-XXXX (solo letras y números)',
        })
      }

      if (!(await verifyTurnstile(captchaToken, ip, 'redeem_coupon'))) {
        throw new ActionError({
          code: 'FORBIDDEN',
          message:
            'No hemos podido comprobar que no eres un robot. Recarga la página e inténtalo de nuevo.',
        })
      }

      // El middleware ya ha comprobado la sesión de los administradores en esta petición.
      if (!ctx.locals.adminVerified) {
        const session = await checkActiveSession(user.id, ctx.locals.sessionId)
        if (session === 'unavailable') {
          throw new ActionError({
            code: 'SERVICE_UNAVAILABLE',
            message: 'No se pudo verificar tu sesión. Inténtalo de nuevo más tarde.',
          })
        }
        if (session !== 'active') {
          throw new ActionError({
            code: 'UNAUTHORIZED',
            message: 'Tu sesión ha caducado. Vuelve a iniciar sesión para validar el cupón.',
          })
        }
      }

      try {
        const couponHash = hashCoupon(normalizedCoupon)

        const { data: result, error } = await supabaseAdmin.rpc('redeem_coupon', {
          p_hash: couponHash,
          p_user_id: user.id,
          p_ip: ip,
        })

        if (error || result !== 'ok') {
          if (!error && typeof result === 'string' && Object.hasOwn(COUPON_ERRORS, result)) {
            throw new ActionError({ code: 'BAD_REQUEST', message: COUPON_ERRORS[result] })
          }
          console.error('[COUPON_REDEMPTION_ERROR]')
          throw new ActionError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Error al procesar el cupón',
          })
        }

        const totalCoupons = await countUserCoupons(user.id)
        if (totalCoupons !== undefined) {
          ctx.locals.userCache?.setCouponCount(totalCoupons)
        } else {
          ctx.locals.userCache?.clear()
        }

        // Grant achievement based on total coupons redeemed
        const achievementId = totalCoupons === 1 ? 'calendar-redeemed'
          : totalCoupons === 2 ? 'calendar-two'
          : totalCoupons === 5 ? 'calendar-lover'
          : undefined

        let achievementResult

        if (achievementId) {
          achievementResult = await grantAchievement(user.id, achievementId)
          if (achievementResult?.success) {
            ctx.locals.userCache?.addAchievement(achievementId)
          }
        }

        return {
          success: true,
          message: '¡Cupón validado correctamente!',
          totalCoupons,
          achievement: achievementResult?.success && achievementResult?.new ? achievementResult.achievement : undefined,
        }
      } catch (error) {
        if (error instanceof ActionError) {
          throw error
        }

        console.error('[COUPON_VALIDATION_ERROR]')

        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al validar el cupón',
        })
      }
    },
  }),

  grantClickerAchievement: defineAction({
    input: z.object({
      achievementId: z.enum(['clicker-level-1', 'clicker-level-5']).optional().default('clicker-level-1'),
    }),
    async handler({ achievementId }, ctx) {
      const user = ctx.locals.user
      if (!user) {
        throw new ActionError({
          code: 'UNAUTHORIZED',
          message: 'Debes iniciar sesión',
        })
      }

      await assertAchievementRateLimit(user.id)

      const result = await grantAchievement(user.id, achievementId)
      if (!result.success) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error al guardar el logro',
        })
      }

      ctx.locals.userCache?.addAchievement(achievementId)

      return { 
        success: true, 
        new: result.new,
        achievement: result.new && result.achievement ? result.achievement : undefined,
      }
    },
  }),
}
