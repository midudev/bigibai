export type PadFamily = 'xbox' | 'playstation' | 'generic'

// Botones del mapeo estándar de la Gamepad API
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const
export type PadButton = keyof typeof PAD

export const padFamily = (id: string): PadFamily => {
  const s = id.toLowerCase()
  if (/054c|playstation|dualshock|dualsense|sony/.test(s)) return 'playstation'
  if (/045e|xbox|xinput|microsoft/.test(s)) return 'xbox'
  return 'generic'
}

const XBOX: Record<PadButton, string> = {
  A: 'A',
  B: 'B',
  X: 'X',
  Y: 'Y',
  LB: 'LB',
  RB: 'RB',
  LT: 'LT',
  RT: 'RT',
  BACK: 'View',
  START: 'Menu',
  L3: 'LS',
  R3: 'RS',
  UP: '↑',
  DOWN: '↓',
  LEFT: '←',
  RIGHT: '→',
}

export const padLabels = (family: PadFamily, id = ''): Record<PadButton, string> => {
  if (family === 'xbox') return XBOX
  if (family === 'generic') return { ...XBOX, BACK: 'Select', START: 'Start' }
  return {
    ...XBOX,
    A: '✕',
    B: '○',
    X: '□',
    Y: '△',
    LB: 'L1',
    RB: 'R1',
    LT: 'L2',
    RT: 'R2',
    BACK: /dualsense|0ce6|0df2/i.test(id) ? 'Create' : 'Share',
    START: 'Options',
    L3: 'L3',
    R3: 'R3',
  }
}

export interface PadFrame {
  move: { x: number; y: number }
  look: { x: number; y: number }
  // Dirección de menú con repetición al mantenerla
  nav: [number, number] | null
  active: boolean
  held: (button: number) => boolean
  pressed: (button: number) => boolean
  released: (button: number) => boolean
}

const DEAD = 0.18
const shape = (x: number, y: number, power: number) => {
  const mag = Math.hypot(x, y)
  if (mag < DEAD) return { x: 0, y: 0 }
  const k = Math.min(1, (mag - DEAD) / (1 - DEAD)) ** power / mag
  return { x: x * k, y: y * k }
}

export const createGamepad = (opts: {
  onFrame: (pad: PadFrame) => void
  onChange: (family: PadFamily | null, id: string) => void
}) => {
  let raf = 0
  let index = -1
  let prev: boolean[] = []
  let now: boolean[] = []
  let navKey = ''
  let navAt = 0
  const list = () => [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g?.connected)
  const frame: PadFrame = {
    move: { x: 0, y: 0 },
    look: { x: 0, y: 0 },
    nav: null,
    active: false,
    held: (b) => !!now[b],
    pressed: (b) => !!now[b] && !prev[b],
    released: (b) => !now[b] && !!prev[b],
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
    if (index < 0) return
    index = -1
    prev = now = []
    opts.onChange(null, '')
  }
  const tick = (time: number) => {
    raf = requestAnimationFrame(tick)
    const pads = list()
    // Manda el último mando que se toca
    const touched = pads.find((g) => g.index !== index && g.buttons.some((b) => b.pressed))
    let pad = touched ?? pads.find((g) => g.index === index)
    if (!pad) pad = pads.find((g) => g.mapping === 'standard') ?? pads[0]
    if (!pad) return stop()
    if (pad.index !== index) {
      index = pad.index
      prev = []
      opts.onChange(padFamily(pad.id), pad.id)
    }
    now = pad.buttons.map((b, i) => b.pressed || b.value > (i === PAD.LT || i === PAD.RT ? 0.3 : 0.5))
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes
    frame.move = shape(lx, -ly, 1)
    frame.look = shape(rx, ry, 1.8)
    let dx = (now[PAD.RIGHT] ? 1 : 0) - (now[PAD.LEFT] ? 1 : 0)
    let dy = (now[PAD.DOWN] ? 1 : 0) - (now[PAD.UP] ? 1 : 0)
    if (!dx && !dy && Math.max(Math.abs(lx), Math.abs(ly)) > 0.55) {
      if (Math.abs(lx) > Math.abs(ly)) dx = Math.sign(lx)
      else dy = Math.sign(ly)
    }
    const key = dx || dy ? `${dx},${dy}` : ''
    frame.nav = null
    if (key && (key !== navKey || time >= navAt)) {
      frame.nav = [dx, dy]
      navAt = time + (key !== navKey ? 380 : 140)
    }
    navKey = key
    frame.active = now.some(Boolean) || !!(frame.move.x || frame.move.y || frame.look.x || frame.look.y)
    try {
      opts.onFrame(frame)
    } finally {
      prev = now
    }
  }
  const start = () => {
    if (!raf && list().length) raf = requestAnimationFrame(tick)
  }
  window.addEventListener('gamepadconnected', start)
  start()
  return {
    rumble(ms: number, strength = 0.6) {
      const pad = list().find((g) => g.index === index)
      pad?.vibrationActuator
        ?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 })
        .catch(() => {})
    },
  }
}

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])'
const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

export const focusables = (scope: HTMLElement) => [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible)

// Navegación espacial: salta al control más cercano en la dirección pulsada
export const moveFocus = (scope: HTMLElement, dx: number, dy: number) => {
  const items = focusables(scope)
  const current = document.activeElement as HTMLElement | null
  if (!current || !items.includes(current)) {
    const main = items.find((el) => el.classList.contains('pixel-btn--main')) ?? items[0]
    return main?.focus()
  }
  const from = current.getBoundingClientRect()
  const cx = from.left + from.width / 2
  const cy = from.top + from.height / 2
  let best: HTMLElement | null = null
  let bestScore = Infinity
  for (const el of items) {
    if (el === current) continue
    const r = el.getBoundingClientRect()
    const gap = dx > 0 ? r.left - from.right : dx < 0 ? from.left - r.right : dy > 0 ? r.top - from.bottom : from.top - r.bottom
    if (gap < -4) continue
    const apart = dx
      ? Math.max(0, r.top - from.bottom, from.top - r.bottom)
      : Math.max(0, r.left - from.right, from.left - r.right)
    const offset = dx ? Math.abs(r.top + r.height / 2 - cy) : Math.abs(r.left + r.width / 2 - cx)
    const score = Math.max(0, gap) + apart * 3 + offset * 0.1
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  best?.focus()
}
