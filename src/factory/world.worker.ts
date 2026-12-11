import { buildFigures } from './figures'
import { buildDecor } from './decor'
import { buildPorches } from './doors'
import { CELLS, CHUNKS_COUNT, aimSunRays, createLighting, createMesher, createSunRays, scanRoof } from './terrain'
import { packGeometry } from './voxels'
import { D, W, generate } from './world'

export type WorldRequest =
  | { type: 'figures'; data: Uint8Array; rows: number }
  | { type: 'world'; lowEnd: boolean }
  | { type: 'terrain'; blocks: Uint8Array; sun: [number, number, number] }

self.onmessage = ({ data }: MessageEvent<WorldRequest>) => {
  const transfer: Transferable[] = []
  if (data.type === 'figures') {
    const figures = Array.from(buildFigures(data.data, data.rows), geo => packGeometry(geo, transfer))
    postMessage(figures, { transfer })
    return
  }
  if (data.type === 'world') {
    const world = generate()
    const porches = buildPorches(world.doors)
    const decor = buildDecor(world.blocks, world.lights, world.wheels, data.lowEnd)
    transfer.push(world.blocks.buffer)
    postMessage(
      {
        world,
        porches: packGeometry(porches.porches, transfer),
        porchBulbs: packGeometry(porches.bulbs, transfer),
        decor: packGeometry(decor.decor, transfer),
        decorBulbs: packGeometry(decor.bulbs, transfer),
      },
      { transfer }
    )
    return
  }
  const { blocks, sun } = data
  const lightVol = new Uint8Array(CELLS)
  createLighting()(blocks, lightVol, null)
  const roof = new Int8Array(W * D).fill(-1)
  const top = scanRoof(blocks, roof, 0)
  const rays = createSunRays()
  aimSunRays(rays, sun[0], sun[1], sun[2])
  const sunVol = new Uint8Array(CELLS)
  const mesh = createMesher()
  const chunks = Array.from({ length: CHUNKS_COUNT }, (_, ci) => {
    const arrays = mesh({ blocks, roof, top, snowCaps: true, sun: rays, sunVol }, ci)
    if (arrays) for (const array of Object.values(arrays)) transfer.push(array.buffer)
    return arrays
  })
  transfer.push(lightVol.buffer, roof.buffer, sunVol.buffer)
  postMessage({ lightVol, roof, top, sunVol, chunks }, { transfer })
}
