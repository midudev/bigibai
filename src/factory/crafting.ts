import { B } from './world'

// Con forma: filas de la rejilla, cada letra es un bloque de key y el espacio, hueco. Sin forma: items en cualquier sitio
export interface Recipe {
  group: string
  out: number
  count: number
  shape?: string[]
  key?: Record<string, number>
  items?: number[]
}

const M = B.WOOD
export const RECIPES: Recipe[] = [
  { group: 'Bloques', out: B.WOOD, count: 4, items: [B.TIMBER] },
  { group: 'Bloques', out: B.WOOD, count: 1, items: [B.GREEN] },
  { group: 'Bloques', out: B.CREAM, count: 3, shape: ['MMM'], key: { M } },
  { group: 'Bloques', out: B.COAL, count: 1, items: [B.WOOD, B.WOOD] },
  { group: 'Bloques', out: B.ICE, count: 1, shape: ['NN', 'NN'], key: { N: B.SNOW } },
  { group: 'Bloques', out: B.GLASS, count: 4, shape: ['HH', 'HH'], key: { H: B.ICE } },
  { group: 'Bloques', out: B.CHOC_LIGHT, count: 2, items: [B.CHOC, B.SNOW] },
  { group: 'Bloques', out: B.PINK, count: 2, items: [B.SNOW, B.RED] },
  { group: 'Bloques', out: B.PURPLE, count: 2, items: [B.RED, B.ROOF_BLUE] },
  { group: 'Bloques', out: B.GOLD, count: 1, shape: ['CC', 'CC'], key: { C: B.COAL } },
  { group: 'Útiles', out: B.BENCH, count: 1, shape: ['MM', 'MM'], key: { M } },
  { group: 'Útiles', out: B.DOOR, count: 3, shape: ['MM', 'MM', 'MM'], key: { M } },
  { group: 'Útiles', out: B.GLOW, count: 4, shape: ['C', 'M'], key: { C: B.COAL, M } },
  { group: 'Útiles', out: B.BOUNCE, count: 1, shape: ['GGG', 'A A'], key: { G: B.PINK, A: B.STEEL_LIGHT } },
  { group: 'Útiles', out: B.GIFT, count: 1, shape: ['PPP', 'PLP', 'PPP'], key: { P: B.CREAM, L: B.RED } },
  { group: 'Muebles', out: B.CHEST, count: 1, shape: ['MMM', 'M M', 'MMM'], key: { M } },
  { group: 'Muebles', out: B.TABLE, count: 1, shape: ['MMM', 'M M'], key: { M } },
  { group: 'Muebles', out: B.CHAIR, count: 2, shape: ['M  ', 'MMM', 'M M'], key: { M } },
  { group: 'Muebles', out: B.NIGHTSTAND, count: 1, shape: ['MFM', 'MMM'], key: { M, F: B.GLOW } },
  { group: 'Muebles', out: B.SHELF, count: 1, shape: ['MMM', 'PPP', 'MMM'], key: { M, P: B.CREAM } },
  { group: 'Decoración', out: B.TEAL, count: 1, shape: [' H ', 'HFH', ' H '], key: { H: B.ICE, F: B.GLOW } },
  { group: 'Decoración', out: B.CANDY, count: 4, shape: ['LP', 'PL'], key: { L: B.RED, P: B.CREAM } },
  { group: 'Decoración', out: B.GINGER, count: 4, shape: ['XGX'], key: { X: B.CHOC_LIGHT, G: B.PINK } },
  { group: 'Decoración', out: B.BAUBLE, count: 2, shape: ['L', 'C'], key: { L: B.RED, C: B.GLASS } },
  { group: 'Decoración', out: B.TURRON, count: 2, items: [B.GINGER, B.GOLD] },
  { group: 'Decoración', out: B.STAR, count: 1, shape: [' O ', 'OFO', ' O '], key: { O: B.GOLD, F: B.GLOW } },
]

// Celdas de la receta en una rejilla de size x size, empezando por la esquina de arriba a la izquierda
export function layout(recipe: Recipe, size: number): number[] | null {
  const cells = new Array<number>(size * size).fill(0)
  if (recipe.items) {
    if (recipe.items.length > size * size) return null
    recipe.items.forEach((type, i) => (cells[i] = type))
    return cells
  }
  const shape = recipe.shape!
  if (shape.length > size || shape.some((row) => row.length > size)) return null
  shape.forEach((row, y) => [...row].forEach((ch, x) => (cells[y * size + x] = ch === ' ' ? 0 : recipe.key![ch])))
  return cells
}

export const needsTable = (recipe: Recipe) => !layout(recipe, 2)

// Qué receta forma la rejilla: las de forma valen en cualquier posición y también reflejadas
export function match(cells: number[], size: number): Recipe | null {
  let x0 = size
  let y0 = size
  let x1 = -1
  let y1 = -1
  const filled: number[] = []
  cells.forEach((type, i) => {
    if (!type) return
    const x = i % size
    const y = Math.floor(i / size)
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
    filled.push(type)
  })
  if (!filled.length) return null
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  const sorted = filled.sort((a, b) => a - b).join()
  for (const recipe of RECIPES) {
    if (recipe.items) {
      if ([...recipe.items].sort((a, b) => a - b).join() === sorted) return recipe
      continue
    }
    const shape = recipe.shape!
    const width = Math.max(...shape.map((row) => row.length))
    if (shape.length !== h || width !== w) continue
    const fits = (mirror: boolean) =>
      shape.every((row, y) => {
        for (let x = 0; x < w; x++) {
          const ch = row[mirror ? w - 1 - x : x] ?? ' '
          if ((ch === ' ' ? 0 : recipe.key![ch]) !== cells[(y0 + y) * size + x0 + x]) return false
        }
        return true
      })
    if (fits(false) || fits(true)) return recipe
  }
  return null
}

// Cuántas veces se puede hacer con lo que hay
export function craftable(recipe: Recipe, have: (type: number) => number) {
  const need = new Map<number, number>()
  for (const type of recipe.items ?? layout(recipe, 3)!.filter(Boolean)) need.set(type, (need.get(type) ?? 0) + 1)
  return Math.min(...[...need].map(([type, amount]) => Math.floor(have(type) / amount)))
}
