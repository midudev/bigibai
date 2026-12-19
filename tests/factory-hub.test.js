import { expect, test } from 'bun:test'
import worker from '../workers/factory-hub/src/index'

test('/factory-hub/online no comparte promesas de I/O entre peticiones concurrentes', async () => {
  const resolvers = []
  let fetchCalls = 0

  const env = {
    HUB_DIRECTORY: {
      idFromName: () => 'global',
      get: () => ({
        fetch: () => {
          fetchCalls++
          return new Promise((resolve) => {
            resolvers.push(() => resolve(Response.json({ total: 42 })))
          })
        },
      }),
    },
  }

  const req1 = new Request('https://www.bigibai.com/factory-hub/online')
  const req2 = new Request('https://www.bigibai.com/factory-hub/online')

  const p1 = worker.fetch(req1, env)
  const p2 = worker.fetch(req2, env)

  // Cada petición concurrente debe lanzar su propio I/O en su contexto (sin reutilizar promesas globales)
  expect(fetchCalls).toBe(2)

  resolvers[0]()
  const r1 = await p1
  expect(r1.status).toBe(200)
  expect(await r1.json()).toEqual({ total: 42 })

  resolvers[1]()
  const r2 = await p2
  expect(r2.status).toBe(200)
  expect(await r2.json()).toEqual({ total: 42 })

  // La siguiente petición dentro del TTL reutiliza el número en caché sin volver a llamar al DO
  const r3 = await worker.fetch(new Request('https://www.bigibai.com/factory-hub/online'), env)
  expect(fetchCalls).toBe(2)
  expect(r3.status).toBe(200)
  expect(await r3.json()).toEqual({ total: 42 })
})

test('/factory-hub/online tolera errores de caché y responde HEAD sin dejar cuerpos abiertos', async () => {
  const originalCaches = globalThis.caches
  let cancelled = false

  try {
    globalThis.caches = {
      default: {
        match: async () => ({
          status: 200,
          headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
          body: {
            cancel: async () => {
              cancelled = true
            },
          },
        }),
        put: async () => {
          throw new Error('cache write failed')
        },
      },
    }

    const waitUntilPromises = []
    const ctx = { waitUntil: (p) => waitUntilPromises.push(p) }
    const res = await worker.fetch(
      new Request('https://www.bigibai.com/factory-hub/online', { method: 'HEAD' }),
      {},
      ctx,
    )
    await Promise.all(waitUntilPromises)
    expect(res.status).toBe(200)
    expect(res.body).toBeNull()
    expect(cancelled).toBeTrue()
  } finally {
    globalThis.caches = originalCaches
  }
})
