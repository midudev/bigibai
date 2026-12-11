import type { ChunkArrays } from './terrain'
import type { PackedGeometry } from './voxels'
import type { generate } from './world'
import type { WorldRequest } from './world.worker'

export interface BuiltWorld {
  world: ReturnType<typeof generate>
  porches: PackedGeometry
  porchBulbs: PackedGeometry
  decor: PackedGeometry
  decorBulbs: PackedGeometry
}
export interface BuiltTerrain {
  lightVol: Uint8Array
  roof: Int8Array
  top: number
  sunVol: Uint8Array
  chunks: (ChunkArrays | null)[]
}

// El mundo se genera y se malla fuera del hilo principal; si el worker falla, el motor lo hace como siempre
export function startWorldWorker(lowEnd: boolean) {
  let worker: Worker | null
  try {
    worker = new Worker(new URL('./world.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return null
  }
  const ask = <T>(message: WorldRequest, transfer: Transferable[] = []) =>
    new Promise<T | null>((resolve) => {
      const current = worker
      if (!current) return resolve(null)
      const finish = (value: T | null) => {
        clearTimeout(timer)
        current.removeEventListener('message', onMessage)
        current.removeEventListener('error', onError)
        resolve(value)
      }
      const onMessage = (event: MessageEvent<T>) => finish(event.data)
      const onError = (event: Event) => {
        event.preventDefault()
        finish(null)
      }
      const timer = setTimeout(() => finish(null), 10000)
      current.addEventListener('message', onMessage)
      current.addEventListener('error', onError)
      current.postMessage(message, transfer)
    })
  return {
    world: ask<BuiltWorld>({ type: 'world', lowEnd }),
    terrain(blocks: Uint8Array, sun: [number, number, number]) {
      const copy = blocks.slice()
      return ask<BuiltTerrain>({ type: 'terrain', blocks: copy, sun }, [copy.buffer])
    },
    figures(data: Uint8Array, rows: number) {
      return ask<PackedGeometry[]>({ type: 'figures', data, rows })
    },
    dispose() {
      worker?.terminate()
      worker = null
    },
  }
}
