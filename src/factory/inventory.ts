import { RECIPES, craftable, layout, match } from './crafting'

// Inventario con las reglas de Minecraft: 9 casillas de barra + 27 de mochila, pilas de 64,
// rejilla de 2 x 2 (o de 3 x 3 en la mesa de trabajo) y un objeto en la mano del cursor
export const STACK = 64
export const HOTBAR = 9
export const SLOTS = 36
// Ids de casilla: 0-35 inventario, 36-44 rejilla (3 x 3 por filas), 45 resultado y 46-72 el baúl o el almacén
export const GRID = 36
export const OUT = 45
export const BOX = 46
export const BOX_SLOTS = 27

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
export const pack = (item: Slot) => (item ? ([item.type, item.count] as [number, number]) : 0)
export const unpack = (value: unknown, valid: (type: number) => boolean): Slot => {
  if (!Array.isArray(value)) return null
  const [type, count] = value
  return valid(type) && Number.isInteger(count) && count > 0 ? { type, count: Math.min(count, STACK) } : null
}

export function createInventory(valid: (type: number) => boolean) {
  const slots: Slot[] = new Array(SLOTS).fill(null)
  const grid: Slot[] = new Array(9).fill(null)
  let size = 2
  let cursor: Slot = null
  let selected = 0
  // Baúl abierto (sus casillas, que guarda el motor) o almacén abierto (sus bloques, sin límite)
  let box: Slot[] | null = null
  let supply: number[] | null = null

  const inGrid = (i: number) => size === 3 || (i % 3 < 2 && i < 6)
  const isBox = (id: number) => id >= BOX && id < BOX + BOX_SLOTS
  // Casillas que se pueden tocar ahora: no las de la rejilla de 3 x 3 en la de 2 x 2 ni las del baúl cerrado
  const usable = (id: number) =>
    id < SLOTS || (id >= GRID && id < OUT ? !box && !supply && inGrid(id - GRID) : isBox(id) && !!box)
  const cell = (id: number): Slot => {
    if (id < SLOTS) return slots[id]
    if (id < OUT) return grid[id - GRID]
    if (box && isBox(id)) return box[id - BOX]
    const type = supply && isBox(id) ? supply[id - BOX] : 0
    return type ? { type, count: STACK } : null
  }
  const put = (id: number, item: Slot) => {
    const value = item && item.count > 0 ? item : null
    if (id < SLOTS) slots[id] = value
    else if (id < OUT) grid[id - GRID] = value
    else if (box && isBox(id)) box[id - BOX] = value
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
  const BOXES = Array.from({ length: BOX_SLOTS }, (_, i) => BOX + i)
  // Lo que sale del baúl, del almacén o de la rejilla entra por la derecha de la barra
  const INTO = [...[...BAR].reverse(), ...[...BAG].reverse()]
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
      box = supply = null
      size = next
      returnGrid(false)
    },
    // Abre un baúl con sus casillas o el almacén con sus bloques; la rejilla vuelve a la mochila
    openBox(items: Slot[]) {
      returnGrid(true)
      supply = null
      box = items
    },
    openSupply(types: number[]) {
      returnGrid(true)
      box = null
      supply = types
    },
    // Al cerrar, la rejilla y el cursor vuelven a la mochila; si está llena, se guardan en el baúl o en la rejilla
    close() {
      returnGrid(true)
      if (cursor) {
        let left = add(cursor.type, cursor.count)
        if (left && box) left = merge({ type: cursor.type, count: left }, BOXES)
        // Lo que no cabe y es del almacén vuelve a él
        if (left && !supply?.includes(cursor.type)) merge({ type: cursor.type, count: left }, Array.from({ length: 9 }, (_, i) => GRID + i))
      }
      cursor = null
      box = supply = null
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
      // Almacén: izquierdo saca una pila y derecho de uno en uno; lo que es suyo se le devuelve al soltarlo
      if (supply && isBox(id)) {
        const type = supply[id - BOX]
        if (!type) return
        if (cursor?.type === type && button === 1) cursor.count = Math.min(STACK, cursor.count + 1)
        else if (cursor) {
          if (supply.includes(cursor.type)) cursor = null
        } else cursor = { type, count: button === 0 ? STACK : 1 }
        return
      }
      if (!usable(id)) return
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
          merge(out, INTO)
          made++
        }
        return made
      }
      if (supply && isBox(id)) {
        const type = supply[id - BOX]
        if (type) merge({ type, count: STACK }, INTO)
        return type ? 1 : 0
      }
      if (!usable(id)) return 0
      const item = cell(id)
      if (!item) return 0
      put(id, null)
      const targets = isBox(id) ? INTO : box ? BOXES : id >= GRID ? [...BAG, ...BAR] : id < HOTBAR ? BAG : BAR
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
      if (supply && isBox(id)) {
        const type = supply[id - BOX]
        if (type && (!slots[bar] || slots[bar]!.type === type)) slots[bar] = { type, count: STACK }
        return
      }
      if (!usable(id)) return
      const item = cell(id)
      put(id, slots[bar])
      slots[bar] = item
    },
    // Doble clic: junta en el cursor todo lo del mismo bloque, empezando por las pilas incompletas
    collect() {
      if (!cursor) return
      const ids = [...ALL, ...Array.from({ length: 9 }, (_, i) => GRID + i), ...BOXES].filter(usable)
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
        if (id === OUT || !usable(id)) return false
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
        // Del almacén solo importa qué bloque hay en cada casilla
        box: box ? box.map(copy) : supply ? BOXES.map((id) => (supply![id - BOX] ? { type: supply![id - BOX], count: 1 } : null)) : null,
        supply: !!supply,
        cursor: copy(cursor),
        output: output(),
        selected,
      }
    },
    save(): InventorySave {
      return { slots: slots.map(pack), grid: grid.some(Boolean) ? grid.map(pack) : undefined, sel: selected }
    },
    load(data: Partial<InventorySave> | null, legacy?: [number, number][], legacySel?: number) {
      if (Array.isArray(data?.slots)) {
        data.slots.slice(0, SLOTS).forEach((value, i) => (slots[i] = unpack(value, valid)))
        data.grid?.slice(0, 9).forEach((value, i) => (grid[i] = unpack(value, valid)))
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
