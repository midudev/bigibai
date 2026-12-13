import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { createAuthFetch } from '../src/services/auth-fetch'

const limit = mock(async () => true)
mock.module('../src/services/ratelimit', () => ({ checkRateLimit: limit }))
const { POST: report } = await import('../src/pages/api/csp-report')
const rpc = mock()
mock.module('astro:env/server', () => ({ ADMIN_USERS_IDS: 'admin' }))
mock.module('../src/supabase-admin', () => ({ supabaseAdmin: { rpc } }))
const { checkAdminSession } = await import('../src/utils/admin')
const { manageCoupon } = await import('../src/services/admin-coupons')

afterEach(() => {
  mock.restore()
  rpc.mockReset()
})

test('la sesión administrativa se vuelve a verificar y falla de forma cerrada', async () => {
  const log = spyOn(console, 'error').mockImplementation(() => {})
  expect(await checkAdminSession('user', 's')).toBe('regular')
  expect(await checkAdminSession('admin', undefined)).toBe('revoked')
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: false })
  expect(await checkAdminSession('admin', 's')).toBe('active')
  expect(rpc).toHaveBeenCalledWith('admin_session_active', { p_user_id: 'admin', p_session_id: 's' })
  expect(await checkAdminSession('admin', 's')).toBe('revoked')
  rpc.mockResolvedValueOnce({ error: 'private' }).mockRejectedValueOnce(new Error('private'))
  expect(await checkAdminSession('admin', 's')).toBe('unavailable')
  expect(await checkAdminSession('admin', 's')).toBe('unavailable')
  expect(JSON.stringify(log.mock.calls)).not.toContain('private')
})

test('las tres operaciones de administración exigen una sesión verificada', async () => {
  const request = () => new Request('https://example.test', {
    method: 'POST', body: JSON.stringify({ couponId: '23', duplicateCouponId: '23' }),
  })
  for (const action of ['delete_duplicate', 'mark_reactivable', 'reset']) {
    const handler = manageCoupon(action)
    const locals = { user: { id: 'admin' }, adminVerified: false }
    expect((await handler({ request: request(), locals: {} })).status).toBe(401)
    expect((await handler({ request: request(), locals })).status).toBe(403)
    locals.adminVerified = true
    rpc.mockResolvedValueOnce({ data: { status: 'ok', id: 21 } })
    const response = await handler({ request: request(), locals })
    expect(response.status).toBe(200)
    expect(rpc).toHaveBeenLastCalledWith('manage_coupon', { p_action: action, p_coupon_id: '23' })
  }
  expect(rpc).toHaveBeenCalledTimes(3)
})

test('la clave de reenvío sólo se usa para los POST de Auth con cuota por IP', async () => {
  const calls = []
  const transport = spyOn(globalThis, 'fetch').mockImplementation(async (request, init) => {
    calls.push(new Request(request, init))
    return new Response()
  })
  const origin = 'https://example.test'
  const authFetch = createAuthFetch(origin, '192.0.2.1', 'secret')
  const headers = { apikey: 'public', authorization: 'Bearer public' }
  for (const path of ['token', 'otp', 'verify']) {
    await authFetch(origin + '/auth/v1/' + path, { method: 'POST', headers })
    const sent = calls.at(-1).headers
    expect(calls.at(-1).redirect).toBe('manual')
    expect(sent.get('apikey')).toBe('secret')
    expect(sent.get('sb-forwarded-for')).toBe('192.0.2.1')
    expect(sent.has('authorization')).toBeFalse()
  }
  await authFetch(origin + '/auth/v1/user', { headers })
  expect(calls.at(-1).headers.get('apikey')).toBe('public')
  expect(calls.at(-1).headers.has('sb-forwarded-for')).toBeFalse()
  await expect(authFetch(origin + '/rest/v1/')).rejects.toThrow()
  await expect(authFetch('https://other.test/auth/v1/token')).rejects.toThrow()
  expect(calls).toHaveLength(4)
  transport.mockResolvedValueOnce(Response.redirect('https://other.test', 302))
  await expect(authFetch(origin + '/auth/v1/otp', { method: 'POST', headers })).rejects.toThrow()
})

test('CSP acepta ambos formatos y descarta URLs, query strings y texto libre', async () => {
  const log = spyOn(console, 'warn').mockImplementation(() => {})
  const send = async (type, payload) => {
    const body = JSON.stringify(payload)
    const headers = { 'content-type': type, 'content-length': String(body.length) }
    return report({ request: new Request('https://example.test', { method: 'POST', headers, body }) })
  }
  const url = 'https://example.test/auth/confirmar?code=private'
  expect((await send('application/csp-report', {
    'csp-report': { 'effective-directive': 'script-src', 'document-uri': url, 'blocked-uri': url },
  })).status).toBe(204)
  expect((await send('application/reports+json', [
    { body: { effectiveDirective: 'script-src-elem', blockedURL: 'inline', sample: url } },
  ])).status).toBe(204)
  expect((await send('application/json', {})).status).toBe(415)
  expect((await send('application/csp-report', 'a'.repeat(17000))).status).toBe(413)
  limit.mockResolvedValueOnce(false)
  expect((await send('application/csp-report', {
    'csp-report': { 'effective-directive': 'script-src', 'blocked-uri': 'eval' },
  })).status).toBe(204)
  expect(log.mock.calls).toEqual([
    ['[CSP_REPORT]', { directive: 'script-src', source: 'resource' }],
    ['[CSP_REPORT]', { directive: 'script-src-elem', source: 'inline' }],
  ])
})

test('la política de scripts es la misma en SSR y estáticos y cubre los scripts del mapa', async () => {
  const headers = await Bun.file('public/_headers').text()
  const middleware = await Bun.file('src/middleware/index.ts').text()
  const map = await Bun.file('src/components/Map.astro').text()
  const policy = headers.match(/Content-Security-Policy-Report-Only: (.+)/)[1]
  expect(middleware).toContain('"' + policy + '"')
  expect(policy).toContain("script-src 'self' https://challenges.cloudflare.com")
  expect(policy).not.toContain("'unsafe-inline'")
  expect(policy).not.toContain("'unsafe-eval'")
  for (const [url] of map.matchAll(/https:\/\/unpkg\.com\/[^'"]+\.js/g)) {
    expect(policy).toContain(url)
  }
})
