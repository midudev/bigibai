import type { BufferGeometry } from 'three'
import type { Models, StageCtx, StageRuntime } from './actors'
import type { StageDef } from './stages'

type Start = (ctx: StageCtx, def: StageDef) => StageRuntime
type Bundle = { buildStage: typeof import('./stages').buildStage; start: Start }

// La caché solo guarda código y modelos compartidos. Cada intento crea su propia fase.
export function createStageLoader() {
  const pending = new Map<number, Promise<Bundle>>()
  const preloaded = new Set<number>()
  const hands: Partial<Record<'sword' | 'snow', BufferGeometry>> = {}
  let heldModels: typeof import('./stages').heldModels
  let models: Models | undefined
  let disposeModels: typeof import('./actors').disposeModels | undefined
  let disposeShips: (() => void) | undefined

  async function prepare(day: number): Promise<Bundle> {
    const stages = await import('./stages')
    const { buildStage, stagePlan } = stages
    heldModels = stages.heldModels
    const plan = stagePlan(day)
    if (plan.kind === 'run') {
      const { createRunner } = await import('./runner')
      return { buildStage, start: createRunner }
    }
    if (plan.kind === 'ships') {
      const ships = await import('./shmup')
      disposeShips = ships.disposeShmupModels
      return { buildStage, start: ships.createShmup }
    }
    const [ground, bosses, boxing] = await Promise.all([
      import('./actors'),
      plan.boss ? import('./bosses') : undefined,
      plan.boss === 'glove' ? import('./boxing') : undefined,
    ])
    disposeModels = ground.disposeModels
    return {
      buildStage,
      start: (ctx, def) => ground.createGround(ctx, def, models ??= ground.buildModels(), bosses, boxing?.createBoxing),
    }
  }

  function load(day: number) {
    let promise = pending.get(day)
    if (!promise) {
      promise = prepare(day).catch(error => {
        pending.delete(day)
        throw error
      })
      pending.set(day, promise)
    }
    return promise
  }

  return {
    load,
    preload(day: number) {
      // Un fallo de precarga no debe bloquear la entrada al volver a intentarlo.
      if (preloaded.has(day)) return
      preloaded.add(day)
      void load(day).catch(() => {})
    },
    held(weapon: 'sword' | 'snow') {
      return hands[weapon] ??= heldModels[weapon]()
    },
    dispose() {
      if (models) disposeModels?.(models)
      disposeShips?.()
      for (const geo of Object.values(hands)) geo.dispose()
      pending.clear()
    },
  }
}
