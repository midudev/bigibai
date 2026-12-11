import { BufferAttribute, BufferGeometry, Color, DataUtils, Matrix4, Vector3 } from 'three'

type Vec3 = [number, number, number]

export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class Voxels {
  private pos: number[] = []
  private nrm: number[] = []
  private col: number[] = []
  private uv: number[] = []
  private color = new Color()
  private v = new Vector3()
  private n = new Vector3()
  private rand: () => number
  xf: Matrix4 | null = null

  constructor(seed = 1) {
    this.rand = mulberry32(seed)
  }

  private pushQuad(
    x0: number, y0: number, z0: number, u0: number, v0: number,
    x1: number, y1: number, z1: number, u1: number, v1: number,
    x2: number, y2: number, z2: number, u2: number, v2: number,
    x3: number, y3: number, z3: number, u3: number, v3: number,
    nx: number, ny: number, nz: number,
    r: number, g: number, b: number, emissive: number
  ) {
    if (this.xf) {
      const m = this.xf
      this.n.set(nx, ny, nz).transformDirection(m)
      nx = this.n.x
      ny = this.n.y
      nz = this.n.z
      this.v.set(x0, y0, z0).applyMatrix4(m)
      this.pos.push(this.v.x, this.v.y, this.v.z)
      this.v.set(x1, y1, z1).applyMatrix4(m)
      this.pos.push(this.v.x, this.v.y, this.v.z)
      this.v.set(x2, y2, z2).applyMatrix4(m)
      this.pos.push(this.v.x, this.v.y, this.v.z)
      this.v.set(x3, y3, z3).applyMatrix4(m)
      this.pos.push(this.v.x, this.v.y, this.v.z)
    } else {
      this.pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3)
    }
    this.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz)
    this.col.push(r, g, b, emissive, r, g, b, emissive, r, g, b, emissive, r, g, b, emissive)
    this.uv.push(u0, v0, u1, v1, u2, v2, u3, v3)
  }

  // Cara alineada con los ejes sin asignar arrays temporales ni calcular producto vectorial
  alignedQuad(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    x3: number, y3: number, z3: number,
    nx: number, ny: number, nz: number,
    u: number, v: number,
    hex: number, shade = 1, emissive = 0
  ) {
    this.color.set(hex)
    const r = this.color.r * shade
    const g = this.color.g * shade
    const b = this.color.b * shade
    this.pushQuad(
      x0, y0, z0, u, v,
      x1, y1, z1, u, v,
      x2, y2, z2, u, v,
      x3, y3, z3, u, v,
      nx, ny, nz, r, g, b, emissive
    )
  }

  quad(verts: Vec3[], uvs: [number, number][], hex: number, shade = 1, emissive = 0) {
    this.color.set(hex)
    const r = this.color.r * shade
    const g = this.color.g * shade
    const b = this.color.b * shade
    const ax = verts[1][0] - verts[0][0]
    const ay = verts[1][1] - verts[0][1]
    const az = verts[1][2] - verts[0][2]
    const bx = verts[2][0] - verts[0][0]
    const by = verts[2][1] - verts[0][1]
    const bz = verts[2][2] - verts[0][2]
    let nx = ay * bz - az * by
    let ny = az * bx - ax * bz
    let nz = ax * by - ay * bx
    const len = Math.hypot(nx, ny, nz) || 1
    nx /= len
    ny /= len
    nz /= len
    this.pushQuad(
      verts[0][0], verts[0][1], verts[0][2], uvs[0][0], uvs[0][1],
      verts[1][0], verts[1][1], verts[1][2], uvs[1][0], uvs[1][1],
      verts[2][0], verts[2][1], verts[2][2], uvs[2][0], uvs[2][1],
      verts[3][0], verts[3][1], verts[3][2], uvs[3][0], uvs[3][1],
      nx, ny, nz, r, g, b, emissive
    )
  }

  // Caja desde su esquina mínima. glow: sin sombreado, para luces y huecos iluminados
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: number,
    { jitter = 0.05, glow = false } = {}
  ) {
    const x1 = x + w
    const y1 = y + h
    const z1 = z + d
    const k = 1 + (this.rand() - 0.5) * 2 * jitter
    const s = glow ? 1 : k
    const em = glow ? 2 : 0
    this.color.set(hex)
    const r = this.color.r * s
    const g = this.color.g * s
    const b = this.color.b * s
    const ux0 = x * 0.5
    const ux1 = x1 * 0.5
    const uy0 = y * 0.5
    const uy1 = y1 * 0.5
    const uz0 = z * 0.5
    const uz1 = z1 * 0.5

    // +X
    this.pushQuad(x1, y, z1, uz1, uy0, x1, y, z, uz0, uy0, x1, y1, z, uz0, uy1, x1, y1, z1, uz1, uy1, 1, 0, 0, r, g, b, em)
    // -X
    this.pushQuad(x, y, z, uz0, uy0, x, y, z1, uz1, uy0, x, y1, z1, uz1, uy1, x, y1, z, uz0, uy1, -1, 0, 0, r, g, b, em)
    // +Y
    this.pushQuad(x, y1, z1, ux0, uz1, x1, y1, z1, ux1, uz1, x1, y1, z, ux1, uz0, x, y1, z, ux0, uz0, 0, 1, 0, r, g, b, em)
    // -Y
    this.pushQuad(x, y, z, ux0, uz0, x1, y, z, ux1, uz0, x1, y, z1, ux1, uz1, x, y, z1, ux0, uz1, 0, -1, 0, r, g, b, em)
    // +Z
    this.pushQuad(x, y, z1, ux0, uy0, x1, y, z1, ux1, uy0, x1, y1, z1, ux1, uy1, x, y1, z1, ux0, uy1, 0, 0, 1, r, g, b, em)
    // -Z
    this.pushQuad(x1, y, z, ux1, uy0, x, y, z, ux0, uy0, x, y1, z, ux0, uy1, x1, y1, z, ux1, uy1, 0, 0, -1, r, g, b, em)
  }

  // Caja centrada en (cx, cz) y apoyada en y
  cbox(cx: number, y: number, cz: number, w: number, h: number, d: number, hex: number, opts = {}) {
    this.box(cx - w / 2, y, cz - d / 2, w, h, d, hex, opts)
  }

  // Solo para decorados estáticos de caras axiales. Agrupar antes de crear las
  // geometrías evita construir y transferir dos mallas completas en Float32.
  static sectors(sources: Voxels[], size: number) {
    const groups = new Map<number, number[]>()
    let base = 0
    for (const source of sources) {
      for (let i = 0; i < source.pos.length; i += 12) {
        const x = Math.floor(source.pos[i] / size)
        const z = Math.floor(source.pos[i + 2] / size)
        const id = (x << 16) | (z & 0xffff)
        let faces = groups.get(id)
        if (!faces) groups.set(id, faces = [])
        faces.push(base + i / 3)
      }
      base += source.pos.length / 3
    }
    return Array.from(groups.values(), faces => {
      const count = faces.length * 4
      const position = new Float32Array(count * 3)
      const normal = new Int8Array(count * 3)
      const color = new Uint16Array(count * 4)
      const uv = new Uint16Array(count * 2)
      let start = 0, group = 0, src = sources[0], out = 0
      for (const face of faces) {
        while (face >= start + src.pos.length / 3) {
          start += src.pos.length / 3
          src = sources[++group]
        }
        const first = face - start
        // La textura se repite. Restar el mismo periodo a toda la cara mantiene
        // precisión subtexel incluso lejos del origen con coordenadas de 16 bits.
        const u = Math.floor(src.uv[first * 2])
        const v = Math.floor(src.uv[first * 2 + 1])
        for (let i = first; i < first + 4; i++, out++) {
          for (let k = 0; k < 3; k++) {
            position[out * 3 + k] = src.pos[i * 3 + k]
            normal[out * 3 + k] = Math.round(src.nrm[i * 3 + k])
          }
          for (let k = 0; k < 4; k++) color[out * 4 + k] = DataUtils.toHalfFloat(src.col[i * 4 + k])
          uv[out * 2] = DataUtils.toHalfFloat(src.uv[i * 2] - u)
          uv[out * 2 + 1] = DataUtils.toHalfFloat(src.uv[i * 2 + 1] - v)
        }
      }
      return { position, normal, color, uv }
    })
  }

  // Todas las caras tienen el mismo patrón. Generarlo directamente en el tipo final
  // evita acumular índices temporales y permite compartirlos entre sectores.
  static quadIndices(vertices: number) {
    const Index = vertices > 65535 ? Uint32Array : Uint16Array
    const indices = new Index(vertices * 1.5)
    for (let v = 0, i = 0; v < vertices; v += 4) {
      indices[i++] = v
      indices[i++] = v + 1
      indices[i++] = v + 2
      indices[i++] = v
      indices[i++] = v + 2
      indices[i++] = v + 3
    }
    return indices
  }

  build() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 4))
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2))
    geo.setIndex(new BufferAttribute(Voxels.quadIndices(this.pos.length / 3), 1))
    geo.computeBoundingSphere()
    return geo
  }
}

// Geometría en arrays planos para cruzar entre el worker y la página sin copiarla
export interface PackedGeometry {
  attributes: [name: string, array: Float32Array, itemSize: number][]
  index: Uint16Array | Uint32Array
}
export function packGeometry(geo: BufferGeometry, transfer: Transferable[]): PackedGeometry {
  const attributes: PackedGeometry['attributes'] = []
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const array = attr.array as Float32Array
    attributes.push([name, array, attr.itemSize])
    transfer.push(array.buffer)
  }
  const index = geo.index!.array as Uint16Array | Uint32Array
  transfer.push(index.buffer)
  return { attributes, index }
}
export function unpackGeometry(packed: PackedGeometry) {
  const geo = new BufferGeometry()
  for (const [name, array, itemSize] of packed.attributes) geo.setAttribute(name, new BufferAttribute(array, itemSize))
  geo.setIndex(new BufferAttribute(packed.index, 1))
  geo.computeBoundingSphere()
  return geo
}
