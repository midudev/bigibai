import { Voxels } from './voxels'

const flat = { jitter: 0 }
const PLATE = 0xf4f6fb
const CUP = 0xf2e6c9

// Ibai de jurado del Mundial de Desayunos: babero, tenedor y la paleta del 10 en alto
export function buildJudge() {
  const v = new Voxels(410)
  const coat = 0x2456b8
  const red = 0x9c2a2a
  const skin = 0xf2b98f
  const hair = 0x5a3320
  const beard = 0x4a2a1a
  const steel = 0xc9d2e4

  for (const x of [-0.22, 0.04]) {
    v.box(x, 0, -0.12, 0.18, 0.12, 0.28, 0x6b3a22)
    v.box(x, 0.12, -0.1, 0.18, 0.42, 0.2, 0x23386e)
  }
  v.box(-0.3, 0.54, -0.17, 0.6, 0.66, 0.34, coat)
  v.box(-0.31, 0.54, -0.18, 0.62, 0.08, 0.36, 0x1b3f8f)
  v.box(-0.31, 1.12, -0.18, 0.62, 0.08, 0.36, red)
  v.box(-0.2, 0.66, 0.17, 0.4, 0.48, 0.02, 0xffffff, flat)
  v.box(-0.2, 0.66, 0.18, 0.4, 0.05, 0.02, red, flat)
  for (const [x, y] of [[-0.14, 0.78], [0.06, 0.78], [-0.04, 0.92]]) v.box(x, y, 0.185, 0.07, 0.07, 0.01, red, flat)

  // Brazo izquierdo con el tenedor y derecho en alto con la paleta
  v.box(-0.48, 0.66, -0.1, 0.18, 0.46, 0.2, coat)
  v.box(-0.46, 0.56, -0.06, 0.14, 0.12, 0.14, skin, flat)
  v.box(-0.41, 0.6, 0.02, 0.04, 0.42, 0.04, steel, flat)
  for (const x of [-0.43, -0.4, -0.37]) v.box(x, 1.02, 0.025, 0.02, 0.12, 0.03, steel, flat)
  v.box(0.3, 0.92, -0.08, 0.18, 0.46, 0.2, coat)
  v.box(0.31, 1.38, -0.07, 0.16, 0.16, 0.16, skin, flat)
  v.box(0.37, 1.5, -0.02, 0.04, 0.32, 0.04, 0x9a6b3a)
  v.box(0.13, 1.8, -0.03, 0.52, 0.36, 0.05, 0xffffff, flat)
  const ten = 0xd92638
  v.box(0.21, 1.86, 0.02, 0.05, 0.24, 0.02, ten, flat)
  v.box(0.17, 2.04, 0.02, 0.05, 0.05, 0.02, ten, flat)
  v.box(0.33, 1.86, 0.02, 0.05, 0.24, 0.02, ten, flat)
  v.box(0.5, 1.86, 0.02, 0.05, 0.24, 0.02, ten, flat)
  v.box(0.33, 1.86, 0.02, 0.22, 0.05, 0.02, ten, flat)
  v.box(0.33, 2.05, 0.02, 0.22, 0.05, 0.02, ten, flat)

  v.box(-0.24, 1.2, -0.22, 0.48, 0.5, 0.44, skin, flat)
  v.box(-0.26, 1.62, -0.24, 0.52, 0.12, 0.48, hair)
  v.box(-0.2, 1.72, -0.04, 0.42, 0.06, 0.28, hair)
  v.box(-0.26, 1.3, -0.24, 0.52, 0.34, 0.1, hair)
  for (const x of [-0.255, 0.215]) v.box(x, 1.36, -0.16, 0.04, 0.26, 0.3, beard)
  v.box(-0.25, 1.17, -0.02, 0.5, 0.2, 0.25, beard)
  v.box(-0.13, 1.35, 0.22, 0.26, 0.04, 0.03, beard)
  v.box(-0.09, 1.25, 0.23, 0.18, 0.05, 0.015, 0xffffff, flat)
  v.box(-0.035, 1.39, 0.22, 0.07, 0.07, 0.04, 0xe6a67c, flat)
  for (const x of [-0.16, 0.06]) {
    v.box(x, 1.46, 0.22, 0.1, 0.08, 0.012, 0xffffff, flat)
    v.box(x + 0.03, 1.465, 0.225, 0.05, 0.06, 0.012, 0x1a1a2a, flat)
    v.box(x - 0.01, 1.56, 0.215, 0.12, 0.03, 0.03, hair)
  }

  return v.build()
}

// Mantel de cuadros y cinco desayunos sobre la mesa del jurado: el tablero ocupa x 0..5, z 0..1 y su cara de arriba es y = 0
export function buildBreakfast() {
  const v = new Voxels(411)
  v.box(-0.06, 0, -0.06, 5.12, 0.02, 1.12, 0xffffff, flat)
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 2; j++) if ((i + j) % 2) v.box(i * 0.5 + 0.02, 0.02, j * 0.5 + 0.02, 0.46, 0.004, 0.46, 0xc8323c, flat)
  }
  for (const z of [-0.07, 1.06]) {
    v.box(-0.06, -0.34, z, 5.12, 0.34, 0.01, 0xffffff, flat)
    for (let i = 0; i < 10; i += 2) v.box(i * 0.5 + 0.02, -0.34, z + (z < 0 ? -0.004 : 0.01), 0.46, 0.34, 0.004, 0xc8323c, flat)
  }
  const plate = (ox: number) => v.box(ox - 0.36, 0.02, 0.14, 0.72, 0.04, 0.72, PLATE, flat)

  // Churros con chocolate
  plate(0.5)
  v.box(0.16, 0.06, 0.26, 0.24, 0.26, 0.24, CUP, flat)
  v.box(0.18, 0.3, 0.28, 0.2, 0.025, 0.2, 0x4a2414, flat)
  v.box(0.12, 0.14, 0.34, 0.04, 0.12, 0.06, CUP, flat)
  for (let k = 0; k < 3; k++) {
    v.box(0.46, 0.06 + (k === 1 ? 0.07 : 0), 0.24 + k * 0.14, 0.36, 0.07, 0.07, 0xd99a4a)
    v.box(0.46, 0.13 + (k === 1 ? 0.07 : 0), 0.26 + k * 0.14, 0.36, 0.006, 0.03, 0xf6e6c8, flat)
  }

  // Tostada con tomate y aceite
  plate(1.5)
  v.box(1.24, 0.06, 0.3, 0.52, 0.06, 0.4, 0xc9873e)
  v.box(1.27, 0.12, 0.33, 0.46, 0.008, 0.34, 0xf0c98a, flat)
  v.box(1.29, 0.128, 0.35, 0.42, 0.01, 0.3, 0xd8452e, flat)
  for (const [x, z] of [[1.36, 0.42], [1.58, 0.5], [1.44, 0.58]]) v.box(x, 0.138, z, 0.06, 0.006, 0.06, 0xd8cf4a, flat)

  // Huevos fritos con beicon
  plate(2.5)
  for (const [x, z] of [[2.18, 0.26], [2.46, 0.4]]) {
    v.box(x, 0.06, z, 0.3, 0.025, 0.28, 0xffffff, flat)
    v.box(x + 0.1, 0.085, z + 0.09, 0.1, 0.05, 0.1, 0xffb81c, flat)
  }
  for (const z of [0.7, 0.78]) {
    v.box(2.2, 0.06, z, 0.5, 0.025, 0.06, 0xb5433a)
    v.box(2.2, 0.085, z + 0.02, 0.5, 0.004, 0.02, 0xf0b0a0, flat)
  }

  // Cruasán y zumo de naranja
  plate(3.5)
  v.box(3.3, 0.06, 0.42, 0.26, 0.14, 0.22, 0xe09a3e)
  for (const s of [-1, 1]) {
    v.box(3.43 + s * 0.2 - 0.08, 0.06, 0.48, 0.16, 0.1, 0.18, 0xd08a30)
    v.box(3.43 + s * 0.33 - 0.05, 0.06, 0.58, 0.1, 0.06, 0.12, 0xc07a26)
  }
  v.box(3.66, 0.06, 0.18, 0.18, 0.32, 0.18, 0xffa21a, flat)
  v.box(3.66, 0.38, 0.18, 0.18, 0.03, 0.18, 0xffe2a8, flat)

  // Café con leche y magdalena
  plate(4.5)
  v.box(4.2, 0.06, 0.24, 0.26, 0.22, 0.26, CUP, flat)
  v.box(4.22, 0.28, 0.26, 0.22, 0.02, 0.22, 0xc08a5a, flat)
  v.box(4.46, 0.12, 0.33, 0.05, 0.1, 0.06, CUP, flat)
  v.box(4.52, 0.06, 0.56, 0.2, 0.1, 0.2, 0xf4e4c8, flat)
  v.box(4.53, 0.16, 0.57, 0.18, 0.06, 0.18, 0xd18a35)
  v.box(4.56, 0.22, 0.6, 0.12, 0.03, 0.12, 0xe8a94a)

  return v.build()
}
