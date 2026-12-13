import type { APIRoute } from 'astro'
import { checkRateLimit } from '@/services/ratelimit'

const MAX_BYTES = 16 * 1024
const directives = new Set(['script-src', 'script-src-elem', 'script-src-attr', 'worker-src'])

// Los informes pueden incluir la URL de acceso completa, código y referrer.
// Conservar sólo categorías cerradas. No registrar nunca el cuerpo ni texto libre.
export const POST: APIRoute = async ({ request }) => {
  const type = request.headers.get('content-type')?.split(';')[0].trim()
  if (type !== 'application/csp-report' && type !== 'application/reports+json') {
    return new Response(null, { status: 415 })
  }

  const size = Number(request.headers.get('content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_BYTES || request.headers.has('content-encoding')) {
    return new Response(null, { status: 413 })
  }

  if (!(await checkRateLimit('cspReport', 'reports'))) return new Response(null, { status: 204 })

  const payload = await request.json<Record<string, unknown>>().catch(() => null)
  const reports = Array.isArray(payload) ? payload : [{ body: payload?.['csp-report'] }]
  for (const report of reports) {
    const body = report?.body
    const directive = body?.effectiveDirective ?? body?.['effective-directive']
    if (typeof directive !== 'string' || !directives.has(directive)) continue
    const blocked = body.blockedURL ?? body['blocked-uri']
    const source = blocked === 'inline' || blocked === 'eval' ? blocked : 'resource'
    console.warn('[CSP_REPORT]', { directive, source })
    break
  }
  return new Response(null, { status: 204 })
}
