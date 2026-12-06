import { RECIPES, craftable, layout, match } from './crafting'

// Inventario con las reglas de Minecraft: 9 casillas de barra + 27 de mochila, pilas de 64,
// rejilla de 2 x 2 (o de 3 x 3 en la mesa de trabajo) y un objeto en la mano del cursor
export const STACK = 64
export const HOTBAR = 9
export const SLOTS = 36
// Ids de casilla: 0-35 inventario, 36-44 rejilla (3 x 3 por filas), 45 resultado
export const GRID = 36
export const OUT = 45

export interface Item {
  type: number
  count: number
}
export type Slot = Item | null
export interface InventorySave {
  slots: ([number, number] | 0)[]
  grid?: ([number, number] | 0)[]
  sel: number
}

const copy = (item: Slot): Slot => (item ? { ...item } : null)

export function createInventory(valid: (type: number) => boolean) {
  const slots: Slot[] = new Array(SLOTS).fill(null)
  const grid: Slot[] = new Array(9).fill(null)
  let size = 2
  let cursor: Slot = null
  let selected = 0

  const inGrid = (i: number) => size === 3 || (i % 3 < 2 && i < 6)
  const cell = (id: number) => (id < SLOTS ? slots[id] : grid[id - GRID])
  const put = (id: number, item: Slot) => {
    const value = item && item.count > 0 ? item : null
    if (id < SLOTS) slots[id] = value
    else grid[id - GRID] = value
  }
  const types = () => {
    const cells: number[] = []
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push(grid[y * 3 + x]?.type ?? 0)
    return cells
  }
  const recipe = () => match(types(), size)
  const output = (): Slot => {
    const found = recipe()
    return found ? { type: found.out, count: found.count } : null
  }
  const consume = () => {
    for (let i = 0; i < 9; i++) {
      const item = grid[i]
      if (item && --item.count <= 0) grid[i] = null
    }
  }

  // Mete en las casillas dadas: primero completa pilas del mismo bloque y luego ocupa huecos
  const merge = (item: Item, ids: number[]) => {
    for (const id of ids) {
      const target = cell(id)
      if (!target || target.type !== item.type || target.count >= STACK) continue
      const moved = Math.min(item.count, STACK - target.count)
      target.count += moved
      item.count -= moved
      if (!item.count) return 0
    }
    for (const id of ids) {
      if (cell(id)) continue
      put(id, { type: item.type, count: Math.min(item.count, STACK) })
      item.count -= Math.min(item.count, STACK)
      if (!item.count) return 0
    }
    return item.count
  }
  const ALL = Array.from({ length: SLOTS }, (_, i) => i)
  const BAR = ALL.slice(0, HOTBAR)
  const BAG = ALL.slice(HOTBAR)
  // Lo recogido va primero a la casilla elegida, luego al resto de la barra y después a la mochila
  const add = (type: number, count: number) => merge({ type, count }, [selected, ...ALL.filter((i) => i !== selected)])
  const fits = (type: number, count: number) => {
    let room = 0
    for (const item of slots) room += !item ? STACK : item.type === type ? STACK - item.count : 0
    return room >= count
  }
  const total = (type: number) => {
    let sum = 0
    for (const item of [...slots, ...grid]) if (item?.type === type) sum += item.count
    return sum
  }

  const craftOnce = () => {
    const out = output()
    if (!out) return null
    consume()
    return out
  }

  // Devuelve la rejilla a la mochila; lo que no cabe se queda en su casilla
  const returnGrid = (all: boolean) => {
    for (let i = 0; i < 9; i++) {
      const item = grid[i]
      if (!item || (!all && inGrid(i))) continue
      const left = add(item.type, item.count)
      grid[i] = left ? { type: item.type, count: left } : null
    }
  }

  return {
    get size() {
      return size
    },
    get selected() {
      return selected
    },
    set selected(value: number) {
      selected = ((value % HOTBAR) + HOTBAR) % HOTBAR
    },
    get cursor() {
      return copy(cursor)
    },
    slot: (id: number) => (id === OUT ? output() : copy(cell(id))),
    held: () => copy(slots[selected]),
    total,
    output,
    recipe,
    add,
    fits,
    // Saca un bloque de la casilla elegida para ponerlo en el mundo
    take() {
      const item = slots[selected]
      if (!item) return 0
      if (--item.count <= 0) slots[selected] = null
      return item.type
    },
    // Abre la rejilla de 2 x 2 del inventario o la de 3 x 3 de la mesa
    open(next: 2 | 3) {
      size = next
      returnGrid(false)
    },
    // Al cerrar, la rejilla y el cursor vuelven a la mochila; si está llena, se guardan en la rejilla
    close() {
      returnGrid(true)
      if (!cursor) return
      const left = add(cursor.type, cursor.count)
      if (left) merge({ type: cursor.type, count: left }, Array.from({ length: 9 }, (_, i) => GRID + i))
      cursor = null
    },
    // Clic izquierdo (0) o derecho (1) sobre una casilla
    click(id: number, button: 0 | 1) {
      if (id === OUT) {
        const out = output()
        if (!out || (cursor && (cursor.type !== out.type || cursor.count + out.count > STACK))) return
        consume()
        if (cursor) cursor.count += out.count
        else cursor = out
        return
      }
      if (id >= GRID && !inGrid(id - GRID)) return
      const item = cell(id)
      if (!cursor) {
        if (!item) return
        if (button === 0) {
          cursor = item
          put(id, null)
        } else {
          const half = Math.ceil(item.count / 2)
          cursor = { type: item.type, count: half }
          item.count -= half
          put(id, item)
        }
        return
      }
      if (!item) {
        const moved = button === 0 ? cursor.count : 1
        put(id, { type: cursor.type, count: moved })
        cursor.count -= moved
      } else if (item.type === cursor.type) {
        const moved = Math.min(button === 0 ? cursor.count : 1, STACK - item.count)
        item.count += moved
        cursor.count -= moved
      } else {
        put(id, cursor)
        cursor = item
      }
      if (cursor && cursor.count <= 0) cursor = null
    },
    // Mayúsculas + clic: de la barra a la mochila y al revés; del resultado, fabrica todo lo que quepa
    shift(id: number) {
      if (id === OUT) {
        const first = recipe()
        let made = 0
        while (recipe() === first && first && fits(first.out, first.count)) {
          const out = craftOnce()!
          merge(out, [...[...BAR].reverse(), ...[...BAG].reverse()])
          made++
        }
        return made
      }
      const item = cell(id)
      if (!item) return 0
      put(id, null)
      const targets = id >= GRID ? [...BAG, ...BAR] : id < HOTBAR ? BAG : BAR
      const left = merge(item, targets)
      if (left) {
        const back = cell(id)
        if (back) back.count += left
        else put(id, { type: item.type, count: left })
      }
      return 1
    },
    // Tecla numérica sobre una casilla: la cambia por esa casilla de la barra
    swap(id: number, bar: number) {
      if (bar < 0 || bar >= HOTBAR || id === bar) return
      if (id === OUT) {
        if (slots[bar]) return
        const out = craftOnce()
        if (out) slots[bar] = out
        return
      }
      if (id >= GRID && !inGrid(id - GRID)) return
      const item = cell(id)
      put(id, slots[bar])
      slots[bar] = item
    },
    // Doble clic: junta en el cursor todo lo del mismo bloque, empezando por las pilas incompletas
    collect() {
      if (!cursor) return
      const ids = [...ALL, ...Array.from({ length: 9 }, (_, i) => GRID + i).filter((id) => inGrid(id - GRID))]
      for (const full of [false, true]) {
        for (const id of ids) {
          const item = cell(id)
          if (!item || item.type !== cursor.type || (item.count >= STACK) !== full) continue
          const moved = Math.min(item.count, STACK - cursor.count)
          cursor.count += moved
          item.count -= moved
          put(id, item)
          if (cursor.count >= STACK) return
        }
      }
    },
    // Arrastrar con un bloque en el cursor: el izquierdo lo reparte a partes iguales y el derecho deja uno en cada casilla
    spread(ids: number[], button: 0 | 1) {
      if (!cursor) return
      const targets = [...new Set(ids)].filter((id) => {
        if (id === OUT || (id >= GRID && !inGrid(id - GRID))) return false
        const item = cell(id)
        return !item || (item.type === cursor!.type && item.count < STACK)
      })
      if (!targets.length) return
      const each = button === 0 ? Math.floor(cursor.count / targets.length) : 1
      if (!each) return
      for (const id of targets) {
        if (!cursor || cursor.count <= 0) break
        const item = cell(id)
        const moved = Math.min(each, cursor.count, STACK - (item?.count ?? 0))
        if (item) item.count += moved
        else put(id, { type: cursor.type, count: moved })
        cursor.count -= moved
      }
      if (cursor.count <= 0) cursor = null
    },
    // Rueda del ratón o teclas 1-9
    scroll(delta: number) {
      selected = (((selected + delta) % HOTBAR) + HOTBAR) % HOTBAR
    },
    // Clic central: elige el bloque apuntado si está en la barra o lo trae desde la mochila
    pick(type: number) {
      const bar = slots.findIndex((item, i) => i < HOTBAR && item?.type === type)
      if (bar >= 0) {
        selected = bar
        return true
      }
      const bag = slots.findIndex((item, i) => i >= HOTBAR && item?.type === type)
      if (bag < 0) return false
      if (slots[selected]) {
        const empty = slots.findIndex((item, i) => i < HOTBAR && !item)
        if (empty >= 0) selected = empty
      }
      const item = slots[selected]
      slots[selected] = slots[bag]
      slots[bag] = item
      return true
    },
    // Libro de recetas: coloca los ingredientes en la rejilla, una vez o tantas como se pueda
    fill(index: number, max: boolean) {
      const found = RECIPES[index]
      const cells = found && layout(found, size)
      if (!found || !cells) return false
      returnGrid(true)
      if (grid.some(Boolean)) return false
      const have = (type: number) => slots.reduce((sum, item) => sum + (item?.type === type ? item.count : 0), 0)
      const times = Math.min(craftable(found, have), max ? STACK : 1)
      if (times < 1) return false
      cells.forEach((type, i) => {
        if (!type) return
        let need = times
        for (let s = SLOTS - 1; s >= 0 && need; s--) {
          const item = slots[s]
          if (item?.type !== type) continue
          const moved = Math.min(need, item.count)
          item.count -= moved
          need -= moved
          if (!item.count) slots[s] = null
        }
        grid[(Math.floor(i / size) * 3) + (i % size)] = { type, count: times }
      })
      return true
    },
    // Qué hay en cada casilla, para pintar la barra y el inventario
    view() {
      return {
        slots: slots.map(copy),
        grid: grid.map((item, i) => (inGrid(i) ? copy(item) : null)),
        size,
        cursor: copy(cursor),
        output: output(),
        selected,
      }
    },
    save(): InventorySave {
      const pack = (item: Slot) => (item ? ([item.type, item.count] as [number, number]) : 0)
      return { slots: slots.map(pack), grid: grid.some(Boolean) ? grid.map(pack) : undefined, sel: selected }
    },
    load(data: Partial<InventorySave> | null, legacy?: [number, number][], legacySel?: number) {
      const unpack = (value: unknown): Slot => {
        if (!Array.isArray(value)) return null
        const [type, count] = value
        return valid(type) && Number.isInteger(count) && count > 0 ? { type, count: Math.min(count, STACK) } : null
      }
      if (Array.isArray(data?.slots)) {
        data.slots.slice(0, SLOTS).forEach((value, i) => (slots[i] = unpack(value)))
        data.grid?.slice(0, 9).forEach((value, i) => (grid[i] = unpack(value)))
        selected = Number.isInteger(data.sel) ? ((data.sel! % HOTBAR) + HOTBAR) % HOTBAR : 0
        return
      }
      // Partidas de antes: un montón por bloque, que ahora se reparte en pilas de 64
      for (const value of legacy ?? []) {
        if (!Array.isArray(value) || !valid(value[0]) || !(value[1] > 0)) continue
        merge({ type: value[0], count: Math.floor(value[1]) }, ALL)
      }
      const sel = slots.findIndex((item, i) => i < HOTBAR && item?.type === legacySel)
      selected = Math.max(0, sel)
    },
  }
}

export type Inventory = ReturnType<typeof createInventory>
