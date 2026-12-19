import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { z } from 'zod'
import { createAuthFetch } from '../src/services/auth-fetch'

const limit = mock(async () => true)
mock.module('../src/services/ratelimit', () => ({ checkRateLimit: limit, RATE_LIMIT_MESSAGE: 'limit' }))
const { POST: report } = await import('../src/pages/api/csp-report')
const rpc = mock()
const from = mock()
const getUserById = mock()
const couponKey = 'c'.repeat(32)
mock.module('astro:env/server', () => ({
  ADMIN_USERS_IDS: 'admin', TURNSTILE_SECRET_KEY: 'test',
  COUPON_HMAC_SECRET: couponKey, ENCRYPTION_SECRET: 'e'.repeat(32),
  SALT_KEY: 'test', EXPERIENCE_ENABLED: true,
}))
mock.module('../src/supabase-admin', () => ({ supabaseAdmin: { rpc, from, getUserById } }))
mock.module('../src/supabase', () => ({ createClient: mock() }))
mock.module('astro:schema', () => ({ z }))
mock.module('astro:actions', () => ({
  defineAction: config => config,
  ActionError: class extends Error {
    constructor({ code, message }) {
      super(message)
      this.code = code
    }
  },
}))
const { checkAdminSession } = await import('../src/utils/admin')
const { manageCoupon } = await import('../src/services/admin-coupons')
const { verifyTurnstile } = await import('../src/services/turnstile')
const { createRequestUserCache } = await import('../src/services/user-cache')
const { server } = await import('../src/actions/index')
const { POST: searchUser } = await import('../src/pages/api/admin/search-user')
const { POST: validateCoupon } = await import('../src/pages/api/admin/validate-coupon')
const achievements = await import('../src/pages/api/admin/user-achievements')

afterEach(() => {
  mock.restore()
  rpc.mockReset()
  from.mockReset()
  getUserById.mockReset()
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

test('ningún componente emite scripts inline ni Astro incrusta chunks JS en el HTML', async () => {
  const glob = new Bun.Glob('src/**/*.astro')
  for await (const file of glob.scan('.')) {
    const content = await Bun.file(file).text()
    expect(content).not.toMatch(/<script\b[^>]*\b(?:is:inline|define:vars)\b/)
  }

  const astroConfig = await Bun.file('astro.config.mjs').text()
  expect(astroConfig).toContain('assetsInlineLimit')
})

const challenge = { success: true, hostname: 'www.bigibai.com', action: 'redeem_coupon' }

test('Turnstile exige una respuesta válida para el dominio y la operación esperados', async () => {
  const transport = spyOn(globalThis, 'fetch')
  const verify = (payload, action = 'redeem_coupon', status = 200) => {
    transport.mockResolvedValueOnce(Response.json(payload, { status }))
    return verifyTurnstile('token', 'unknown', action)
  }
  expect(await verify(challenge)).toBeTrue()
  expect(await verify({ ...challenge, hostname: 'bigibai.com', action: 'magic_link' }, 'magic_link')).toBeTrue()
  expect(await verify(challenge, 'magic_link')).toBeFalse()
  expect(await verify({ ...challenge, hostname: 'other.example' })).toBeFalse()
  expect(await verify({ ...challenge, action: undefined })).toBeFalse()
  expect(await verify({ ...challenge, success: false })).toBeFalse()
  expect(await verify(challenge, 'redeem_coupon', 503)).toBeFalse()
})

test('el canje exige una sesión vigente del titular antes de escribir', async () => {
  spyOn(console, 'error').mockImplementation(() => {})
  const transport = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(challenge))
  const redeem = sessionId => server.validateCoupon.handler(
    { coupon: 'ABCD-EFGH-1234', captchaToken: 'token' },
    {
      request: new Request('https://example.test'),
      locals: { user: { id: 'user' }, sessionId, now: new Date('2026-12-01T12:00Z') },
    }
  )
  transport.mockResolvedValueOnce(Response.json({ ...challenge, action: 'magic_link' }))
  await expect(redeem('s')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  await expect(redeem(undefined)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  expect(rpc).not.toHaveBeenCalled()

  rpc.mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ error: 'unavailable' })
  await expect(redeem('s')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(redeem('s')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' })
  expect(rpc.mock.calls).toEqual(Array(2).fill([
    'admin_session_active', { p_user_id: 'user', p_session_id: 's' },
  ]))

  rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: 'ok' })
  const count = { select: () => count, eq: () => count, count: 3 }
  from.mockReturnValueOnce(count)
  expect(await redeem('s')).toMatchObject({ success: true, totalCoupons: 3 })
  expect(rpc.mock.calls.slice(2).map(([name]) => name)).toEqual(['admin_session_active', 'redeem_coupon'])
})

test('las consultas y los cambios de logros del panel requieren una sesión administrativa', async () => {
  for (const handler of [searchUser, validateCoupon, achievements.GET, achievements.POST]) {
    expect((await handler({ locals: {} })).status).toBe(401)
    const locals = { user: { id: 'admin' }, adminVerified: false }
    expect((await handler({ locals })).status).toBe(403)
  }
  expect(rpc).not.toHaveBeenCalled()
  expect(from).not.toHaveBeenCalled()
  expect(getUserById).not.toHaveBeenCalled()
})

test('el panel omite los hashes y las IP incluso al consultar el segundo uso', async () => {
  const adminRequest = body => ({
    locals: { user: { id: 'admin' }, adminVerified: true },
    request: new Request('https://example.test', { method: 'POST', body: JSON.stringify(body) }),
  })
  const row = { id: 1, hash: 'private', used_ip: 'private', used_at: 'date', is_used: true, used_by: 'user' }
  const maybeSingle = mock()
    .mockResolvedValueOnce({ data: row })
    .mockResolvedValueOnce({ data: { ...row, id: 2 } })
    .mockResolvedValueOnce({ data: { ...row, is_used: false } })
  const query = {
    select: mock(() => query), eq: () => query, maybeSingle,
    order: async () => ({ data: [row] }),
  }
  from.mockReturnValue(query)
  getUserById.mockResolvedValue({ data: { user: { id: 'user' } } })
  const lookup = () => validateCoupon(adminRequest({ coupon: 'ABCD-EFGH-1234' }))
  const used = await (await lookup()).json()
  expect(used.duplicate_usage.id).toBe(2)
  expect(JSON.stringify(used)).not.toContain('private')
  expect(await (await lookup()).json()).toEqual({ id: 1, is_used: false })
  maybeSingle.mockResolvedValueOnce({ data: row }).mockResolvedValueOnce({ error: 'unavailable' })
  expect((await lookup()).status).toBe(500)

  rpc.mockResolvedValueOnce({ data: 'user' })
  const result = await searchUser(adminRequest({ query: 'person@example.test' }))
  expect((await result.json()).coupons).toEqual([{ id: 1, used_at: 'date' }])
  expect((await searchUser(adminRequest({ query: {} }))).status).toBe(400)
  for (const [columns] of query.select.mock.calls) expect(columns).not.toMatch(/hash|used_ip/)
})

test('la caché solo acepta la firma de la cookie y el usuario correspondiente', () => {
  let value
  const cookies = {
    get: () => ({ value }),
    set: (_, next) => { value = next },
  }
  const cache = (id = 'user') => createRequestUserCache(cookies, id)
  cache().setCouponCount(3)
  expect(cache().getCouponCount()).toBe(3)
  expect(cache('other').getCouponCount()).toBeUndefined()
  const [payload] = value.split('.')
  const oldSignature = createHmac('sha256', couponKey).update('user-cache:v1:' + payload).digest('base64url')
  value = payload + '.' + oldSignature
  expect(cache().getCouponCount()).toBeUndefined()
})

test('los dos enlaces de acceso de cada plantilla excluyen el seguimiento de clics', async () => {
  for (const name of ['confirm-signup', 'magic-link']) {
    const html = await Bun.file('supabase/templates/' + name + '.html').text()
    const links = html.match(/<a\b[^>]*\.TokenHash[^>]*>/g)
    expect(links).toHaveLength(2)
    for (const link of links) expect(link).toContain('disable-tracking="true"')
  }
})
