import * as THREE from 'three'
import { ball, cone, cushion, drum, Kit, puff, shapes, tube, warp, type Finish, type Mood } from './kit'

export type Fx = 'heart' | 'star' | 'petal' | 'snow' | 'crumb' | 'bubble' | 'leaf' | 'spark' | 'drop' | 'note' | 'ghost' | 'confetti' | 'puff' | 'coin' | 'bat'
export type SoundName = 'puni' | 'mochi' | 'pari' | 'saku' | 'shari' | 'poyo' | 'fuwa' | 'kyu' | 'shuwa' | 'poko' | 'koro'

export interface Item {
  name: string
  sound: SoundName
  pitch: number
  fx: Fx[]
  color: string // エフェクトの色
  /** 幅およそ140、上面が y=0。手前が +z */
  build: (k: Kit, mood: Mood) => void
}

type Maker = (k: Kit, mood: Mood) => void
const PI = Math.PI
const ring = (n: number, r: number, f: (x: number, z: number, i: number, a: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) {
    const a = from + (i / n) * PI * 2
    f(Math.sin(a) * r, Math.cos(a) * r, i, a)
  }
}

function berry(k: Kit, x: number, y: number, z: number, s = 1) {
  const g = warp(puff(17, 21, 17, 2.1), (v) => {
    const t = (v.y + 10.5) / 21
    v.x *= 0.62 + 0.5 * t
    v.z *= 0.62 + 0.5 * t
  })
  k.add(g, '#ef3b4f', 'gloss', { x, y: y + 9 * s, z, s })
  ring(7, 7.2 * s, (a, b, i) => k.add(ball(1.1 * s, 8), '#ffe39a', 'gloss', { x: x + a, y: y + (7 + (i % 3) * 4) * s, z: z + b, sy: 1.5 }))
  ring(5, 4.5 * s, (a, b, _i, t) => k.add(puff(9, 2.2, 5, 2), '#5cb352', 'soft', { x: x + a, y: y + 19.5 * s, z: z + b, s, ry: t + PI / 2, rz: -0.25 }))
}

/** ホールケーキ */
const cake = (sponge: string, cream: string, jam: string, top: (k: Kit) => void): Maker => (k, m) => {
  k.body(drum(66, 24, 7), sponge, 'baked', { y: -47 })
  k.add(drum(65, 9, 4), jam, 'gloss', { y: -34 })
  k.body(drum(66, 20, 7), sponge, 'baked', { y: -22 })
  k.body(drum(68, 14, 7), cream, 'cream', { y: -7 })
  ring(15, 63, (x, z, i) => k.add(puff(15, 15 + (i % 3) * 6, 12, 2.2), cream, 'cream', { x, y: -14 - (i % 3) * 2, z }))
  top(k)
  k.face(-31, 0.95, m)
}

const gift = (box: string, lid: string, ribbon: string): Maker => (k, m) => {
  k.body(puff(124, 50, 100, 9), box, 'soft', { y: -35 })
  k.body(puff(136, 18, 112, 7), lid, 'soft', { y: -9 })
  k.add(puff(20, 63, 114, 9), ribbon, 'gloss', { y: -30.5, x: 38 })
  for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(10, 4.6, 12, 28), ribbon, 'gloss', { x: 38 + s * 11, y: 7, z: -30, rz: s * 0.5, sy: 0.72, sz: 1.3 })
  k.add(ball(6.5), ribbon, 'gloss', { x: 38, y: 5, z: -30 })
  k.face(-36, 1, m, undefined, -18)
}

const log: Maker = (k, m) => {
  const bark = (p: THREE.Vector3) => (Math.sin(p.x * 0.16 + Math.sin(p.y * 0.2 + p.z * 0.13) * 1.6) > 0.55 ? '#6b4128' : '#8c5a38')
  k.body(puff(140, 62, 86, 3.2, 5), bark, 'baked', { y: -33 })
  k.add(puff(128, 12, 66, 3), '#fffaf0', 'cream', { y: -5 })
  ring(9, 34, (x, z) => k.add(puff(24, 14, 16, 2.2), '#fffaf0', 'cream', { x: x * 1.6, y: -8, z }))
  k.add(drum(17, 34, 4), bark, 'baked', { x: 52, y: -22, z: 34, rx: PI / 2 - 0.25 })
  const spiral: [number, number, number][] = []
  for (let a = 0; a < 11; a += 0.5) spiral.push([52 + Math.cos(a) * a * 1.1, -18 + Math.sin(a) * a * 1.1, 52.5])
  k.add(puff(28, 28, 5, 3), '#f3d7a6', 'baked', { x: 52, y: -18, z: 49 })
  k.add(tube(spiral, 1.6, 90), '#7a4c30', 'gloss')
  k.face(-32, 0.95, m, undefined, -14)
}

/** もち・まんじゅう・ゼリーの基本形 */
const bun = (color: string, f: Finish = 'soft', extra?: (k: Kit) => void, o: { h?: number; p?: number; ink?: string; fy?: number; fx?: number; d?: number } = {}): Maker => (k, m) => {
  const h = o.h ?? 62
  k.body(puff(138, h, o.d ?? 108, o.p ?? 2.7, 2.4), color, f, { y: -h / 2 })
  extra?.(k)
  k.face(o.fy ?? -h * 0.46, 1.1, m, o.ink, o.fx ?? 0)
}

/** 型ぬきクッキーやクッション */
const cut = (shape: THREE.Shape, h: number, color: string, f: Finish, icing?: string, extra?: (k: Kit) => void, fy = -h * 0.5, inner = shape, s = 0.95): Maker => (k, m) => {
  k.body(cushion(shape, h, Math.min(11, h * 0.36)), color, f, { y: -h / 2 })
  if (icing) k.add(cushion(inner, 9, 4), icing, 'cream', { y: -2.5, sx: 0.84, sz: 0.84 })
  extra?.(k)
  k.face(fy, s, m)
}

const wrapped = (a: string, b: string): Maker => (k, m) => {
  const stripe = (p: THREE.Vector3) => (Math.sin(Math.atan2(p.y + 31, p.z) * 1 + p.x * 0.11) > 0 ? a : b)
  k.body(puff(108, 62, 78, 2.6, 2.6, 72), stripe, 'gloss', { y: -31 })
  for (const s of [-1, 1]) {
    const fan = warp(cone(24, 26, 36), (v) => {
      const r = Math.hypot(v.x, v.z)
      if (r > 1) {
        const q = 1 + 0.14 * Math.sin(Math.atan2(v.z, v.x) * 9)
        v.x *= q
        v.z *= q
      }
    })
    k.add(fan, a, 'gloss', { x: s * 62, y: -31, rz: s * (PI / 2) })
    k.add(new THREE.TorusGeometry(7, 3.4, 10, 20), b, 'gloss', { x: s * 52, y: -31, ry: PI / 2 })
  }
  k.face(-30, 1, m)
}

const donut = (dough: string, glaze: string, sprinkles: string[]): Maker => (k, m) => {
  const wave = (v: THREE.Vector3) => -33 + Math.sin(Math.atan2(v.z, v.x) * 7) * 6
  const make = (r: number) => warp(new THREE.TorusGeometry(43, r, 28, 110).rotateX(PI / 2), (v) => (v.y *= 1.12))
  k.body(make(27), dough, 'baked', { y: -31 })
  const g = warp(make(28.6), (v) => {
    const lim = wave(v) + 31
    if (v.y < lim) v.y = lim - (lim - v.y) * 0.04
  })
  k.body(g, glaze, 'gloss', { y: -31 })
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4
    const r = 28 + ((i * 37) % 30)
    const q = k.top(Math.cos(a) * r, Math.sin(a) * r)
    if (q.y > -14) k.add(new THREE.CapsuleGeometry(1.5, 6, 4, 8), sprinkles[i % sprinkles.length], 'gloss', { x: q.x, y: q.y + 1.8, z: q.z, rz: PI / 2, ry: i })
  }
  k.face(-31, 0.95, m)
}

const sandwich = (shell: string, cream: string, f: Finish = 'soft', bumps = true): Maker => (k, m) => {
  k.body(puff(134, 34, 112, 2.6, 2.2), shell, f, { y: -17 })
  k.body(puff(132, 32, 110, 2.6, 2.2), shell, f, { y: -46 })
  k.add(drum(60, 14, 6), cream, 'cream', { y: -31, sz: 0.84 })
  if (bumps) ring(30, 61, (x, z, i) => k.add(ball(5 + (i % 3)), shell, 'baked', { x, y: i % 2 ? -24 : -39, z: z * 0.83, sy: 0.7 }))
  k.face(-16, 0.85, m)
}

const jelly = (color: string, inside: (k: Kit) => void, p = 4.5): Maker => (k, m) => {
  inside(k)
  for (let i = 0; i < 9; i++) k.add(ball(1.6 + (i % 3), 10), '#ffffff', 'gloss', { x: ((i * 47) % 100) - 50, y: -14 - ((i * 23) % 36), z: ((i * 31) % 60) - 20 })
  k.body(puff(132, 60, 100, p, 3.4), color, 'jelly', { y: -30 })
  k.face(-28, 1.1, m, '#2f3f55')
}

/** 動物のもち・パン */
const animal = (color: string, o: { ear: 'cat' | 'bear' | 'bunny' | 'none'; inner?: string; f?: Finish; nose?: string; ink?: string; extra?: (k: Kit) => void }): Maker => (k, m) => {
  k.body(puff(136, 64, 104, 2.7, 2.4), color, o.f ?? 'soft', { y: -32 })
  const inner = o.inner ?? '#ffb9c2'
  for (const s of [-1, 1]) {
    if (o.ear === 'cat') {
      k.add(warp(cone(15, 26, 28), (v) => (v.z *= 0.6)), color, o.f ?? 'soft', { x: s * 48, y: -1, z: 6, rz: -s * 0.35 })
      k.add(warp(cone(9, 17, 20), (v) => (v.z *= 0.4)), inner, 'soft', { x: s * 47, y: -2, z: 14, rz: -s * 0.35 })
    } else if (o.ear === 'bear') {
      k.add(ball(15), color, o.f ?? 'soft', { x: s * 50, y: -5, z: 2, sz: 0.65 })
      k.add(ball(9), inner, 'soft', { x: s * 50, y: -4, z: 9, sz: 0.4 })
    } else if (o.ear === 'bunny') {
      k.add(puff(19, 50, 13, 2.2), color, o.f ?? 'soft', { x: s * 45, y: 10, z: -14, rz: -s * 0.32 })
      k.add(puff(10, 36, 6, 2.2), inner, 'soft', { x: s * 45.5, y: 10, z: -9, rz: -s * 0.32 })
    }
  }
  o.extra?.(k)
  k.face(-29, 1.1, m, o.ink)
}

const mound = (cup: string, top: string, f: Finish, extra: (k: Kit) => void): Maker => (k, m) => {
  const pleat = warp(drum(60, 40, 5, 44), (v) => {
    const q = 1 + 0.035 * Math.sin(Math.atan2(v.z, v.x) * 26)
    v.x *= q
    v.z *= q
  })
  k.body(pleat, cup, 'baked', { y: -48 })
  k.body(puff(134, 34, 112, 2.3, 2.1), top, f, { y: -17 })
  ring(11, 53, (x, z, i) => k.add(ball(14 + (i % 2) * 3), top, f, { x, y: -20, z: z * 0.85, sy: 0.75 }))
  extra(k)
  k.face(-20, 0.95, m)
}

const mushroom = (cap: string, dot: string): Maker => (k, m) => {
  const g = warp(puff(142, 62, 122, 2.1), (v) => {
    if (v.y < -4) v.y = -4 + (v.y + 4) * 0.12
  })
  k.body(g, cap, 'gloss', { y: -31 })
  k.body(puff(72, 50, 62, 3, 2.2), '#fff1dc', 'soft', { y: -56 })
  for (const [x, z, r] of [[-38, 20, 12], [8, 40, 10], [42, 12, 13], [-6, -14, 14], [-34, -30, 10], [30, -34, 9]]) {
    const y = -31 + 31 * Math.sqrt(Math.max(0, 1 - (x / 71) ** 2 - (z / 61) ** 2))
    k.add(puff(r * 2, 7, r * 2, 2.1), dot, 'soft', { x, y: y - 0.5, z, rx: z / 90, rz: -x / 95 })
  }
  k.face(-56, 0.85, m)
}

const batShape = shapes.poly([[0, 30], [14, 44], [22, 26], [44, 36], [72, 30], [62, 2], [44, -10], [30, -4], [16, -26], [0, -34], [-16, -26], [-30, -4], [-44, -10], [-62, 2], [-72, 30], [-44, 36], [-22, 26], [-14, 44]])
const fishShape = shapes.poly([[-66, 0], [-50, 28], [-14, 42], [22, 30], [40, 14], [66, 36], [72, 18], [62, 0], [72, -18], [66, -36], [40, -14], [22, -30], [-14, -42], [-50, -28]])
const moonShape = shapes.poly([[-10, 56], [-46, 36], [-64, 0], [-46, -36], [-6, -54], [36, -44], [62, -14], [66, 14], [44, 0], [20, -6], [2, 8], [-2, 32]])
const leafy = (k: Kit, x: number, z: number, c = '#58a955', s = 1) => {
  const q = k.top(x, z)
  k.add(tube([[0, -3, 0], [1, 5, 0], [4, 10, -1]], 2.2), '#6d8a3d', 'soft', { x: q.x, y: q.y, z: q.z, s })
  k.add(warp(puff(30, 4, 15, 2), (v) => (v.y += v.x * v.x * 0.012)), c, 'gloss', { x: q.x + 15 * s, y: q.y + 4 * s, z: q.z, s, rz: 0.15, ry: -0.35 })
}
const seeds = (k: Kit, c: string, n: number, y0: number, y1: number, r = 1.5) => {
  for (let i = 0; i < n; i++) {
    const x = Math.sin(i * 2.4) * 54
    const q = k.front(x, y0 + ((i * 7) % n) * ((y1 - y0) / n))
    k.add(ball(r, 8), c, 'gloss', { x: q.x, y: q.y, z: q.z, sy: 1.5, sz: 0.6 })
  }
}

const it = (name: string, sound: SoundName, fx: Fx[], color: string, build: Maker, pitch = 1): Item => ({ name, sound, fx, color, build, pitch })
const berries = (k: Kit) => [-2, -1, 0, 1, 2].forEach((i) => berry(k, Math.sin(i * 0.62) * 50, -1, -Math.cos(i * 0.62) * 46, 1.05))

export const CHRISTMAS: Item[] = [
  it('いちごケーキ', 'saku', ['heart', 'crumb'], '#ffb3c0', cake('#f6d38d', '#fffaf0', '#ee5a72', berries)),
  it('ゆきだるまもち', 'mochi', ['snow', 'puff'], '#dff1ff', bun('#ffffff', 'soft', (k) => {
    k.add(new THREE.TorusGeometry(57, 8, 14, 60), '#4fb286', 'fur', { y: -48, rx: PI / 2, sy: 0.79 })
    k.add(puff(18, 34, 9, 3), '#4fb286', 'fur', { x: 34, y: -60, z: 42, rz: 0.15 })
    for (const s of [-1, 1]) k.add(ball(12), '#ef5a6b', 'fur', { x: s * 64, y: -26 })
  })),
  it('プレゼント', 'poko', ['star', 'confetti'], '#ffe07a', gift('#ea5468', '#f77b8a', '#ffd34f')),
  it('ジンジャースター', 'pari', ['crumb', 'star'], '#d79a5b', cut(shapes.star(76), 40, '#c9874a', 'baked', '#fff8ea', (k) => ring(5, 42, (x, z, i) => k.add(ball(4.5), ['#ef5a6b', '#58b46e', '#ffd34f'][i % 3], 'gloss', { x, y: 3, z }), PI)), 0.9),
  it('まるたケーキ', 'saku', ['leaf', 'crumb'], '#a8704a', log, 0.85),
  it('しましまキャンディ', 'koro', ['spark', 'confetti'], '#ff8fa0', wrapped('#ec5468', '#fffaf5')),
  it('こおりの星ゼリー', 'shuwa', ['snow', 'bubble'], '#bfeaff', jelly('#8fd6f7', (k) => k.add(cushion(shapes.star(30), 16, 5), '#ffffff', 'cream', { y: -14, z: -6 })), 1.2),
  it('トナカイパン', 'puni', ['heart', 'puff'], '#d9a273', animal('#c58a58', { ear: 'bear', f: 'baked', inner: '#f0c69c', extra: (k) => {
    for (const s of [-1, 1]) {
      k.add(tube([[s * 26, -6, -18], [s * 34, 14, -20], [s * 48, 24, -20]], 3.6), '#7b5236', 'soft')
      k.add(tube([[s * 34, 13, -20], [s * 28, 26, -20]], 3), '#7b5236', 'soft')
    }
    const q = k.front(0, -33)
    k.add(ball(6.5), '#ef3b4f', 'gloss', { x: 0, y: -33, z: q.z + 2 })
  } })),
  it('ツリーカップケーキ', 'fuwa', ['star', 'snow'], '#a9e3b4', mound('#d8485c', '#7fcf98', 'cream', (k) => {
    ring(12, 48, (x, z, i) => k.add(ball(4.2), ['#ffd34f', '#ff7f92', '#8fd6f7', '#ffffff'][i % 4], 'gloss', { x, y: -6 + (i % 2) * 2, z: z * 0.8 }))
  })),
  it('オーナメント', 'koro', ['spark', 'note'], '#b9a0f2', (k, m) => {
    const band = (p: THREE.Vector3) => (Math.abs(p.y + 54) < 8 ? '#ffe39a' : Math.abs(p.y + 54) < 11 ? '#ffffff' : '#8b6fe0')
    k.body(puff(140, 66, 116, 2.3, 2.1, 80), band, 'gloss', { y: -33 })
    k.add(new THREE.TorusGeometry(8, 2.4, 10, 24), '#f1c04b', 'gloss', { x: -46, y: 3, z: -26 })
    k.add(drum(10, 10, 3), '#f1c04b', 'gloss', { x: -46, y: -7, z: -26 })
    k.face(-26, 1.05, m, '#2c1c4d')
  }, 1.25),
]

export const NEWYEAR: Item[] = [
  it('かがみもち', 'mochi', ['puff', 'coin'], '#fff1dc', (k, m) => {
    k.body(puff(140, 42, 112, 2.5, 2.2), '#fffdf8', 'soft', { y: -52 })
    k.body(puff(108, 36, 88, 2.5, 2.2), '#ffffff', 'soft', { y: -17 })
    k.add(puff(26, 21, 26, 2.2), '#ff9a30', 'gloss', { x: 34, y: 6, z: -24 })
    k.add(puff(20, 3, 10, 2), '#58a955', 'gloss', { x: 44, y: 17, z: -24, rz: 0.2 })
    k.face(-50, 1.05, m)
  }),
  it('みかん', 'puni', ['drop', 'leaf'], '#ffb54d', bun('#ff9d2e', 'gloss', (k) => leafy(k, 0, -12), { h: 66, p: 2.25 })),
  it('おせんべい', 'pari', ['crumb', 'spark'], '#d8984c', (k, m) => {
    k.body(warp(drum(68, 34, 13), (v) => (v.y += Math.sin(v.x * 0.09) * Math.cos(v.z * 0.1) * 2)), '#cd8a41', 'baked', { y: -17, sz: 0.88 })
    k.add(puff(46, 38, 126, 8), '#22382d', 'baked', { x: 32, y: -17.5 })
    k.face(-17, 0.85, m, undefined, -26)
  }),
  it('さんしょくだんご', 'mochi', ['petal', 'heart'], '#ffc7d6', (k, m) => {
    k.add(new THREE.CapsuleGeometry(3.4, 160, 6, 12), '#d2a469', 'baked', { y: -30, rz: PI / 2 })
    for (const [x, c] of [[-45, '#ffb0c6'], [45, '#a9d67c'], [0, '#fffdf6']] as const) k.body(puff(56, 58, 62, 2.4), c, 'soft', { x, y: -29 })
    k.face(-27, 0.85, m)
  }, 1.15),
  it('だるま', 'poko', ['coin', 'star'], '#ffd166', bun('#e23c33', 'gloss', (k) => {
    k.add(puff(98, 42, 24, 3), '#fff2dd', 'soft', { y: -29, z: 42 })
    k.body(puff(96, 41, 26, 3), '#fff2dd', 'soft', { y: -29, z: 43 })
    for (const s of [-1, 1]) {
      const q = k.front(s * 17, -16)
      k.add(new THREE.CapsuleGeometry(2.4, 11, 4, 8), '#33221f', 'gloss', { x: q.x, y: q.y, z: q.z, rz: PI / 2 - s * 0.25 })
      k.add(tube([[s * 58, -36, 26], [s * 62, -46, 18], [s * 54, -54, 24]], 2.4), '#ffd166', 'gloss')
    }
  }, { fy: -28 })),
  it('いちごだいふく', 'mochi', ['heart', 'puff'], '#ffd3dc', bun('#ffeef0', 'soft', (k) => {
    k.add(puff(56, 40, 30, 2.3), '#6d3f42', 'soft', { x: 40, y: -28, z: 34, ry: 0.5 })
    k.add(puff(42, 30, 26, 2.2), '#fff6ee', 'cream', { x: 44, y: -27, z: 40, ry: 0.5 })
    k.add(puff(34, 26, 26, 2.2), '#ef3b4f', 'gloss', { x: 45, y: -27, z: 42, ry: 0.5 })
  }, { fx: -20 }), 0.9),
  it('たいやき', 'saku', ['bubble', 'crumb'], '#e0a054', cut(fishShape, 44, '#cf8a3f', 'baked', undefined, (k) => {
    for (let i = 0; i < 12; i++) k.add(new THREE.TorusGeometry(9, 1.6, 8, 16, PI), '#b06f2c', 'baked', { x: -18 + (i % 4) * 15, y: -0.5, z: -20 + Math.floor(i / 4) * 18, rx: -PI / 2, rz: PI / 2 })
  }, -22)),
  it('たまごやき', 'puni', ['heart', 'spark'], '#ffe07a', (k, m) => {
    k.body(puff(134, 58, 92, 5), '#ffd450', 'soft', { y: -29 })
    const sp: [number, number, number][] = []
    for (let a = 0.6; a < 15; a += 0.5) sp.push([34 + Math.cos(a) * a * 1.5, -29 + Math.sin(a) * a * 1.45, 46.5])
    k.add(tube(sp, 1.7, 110), '#e39d1f', 'soft')
    k.face(-28, 1, m, undefined, -26)
  }, 1.1),
  it('うさぎもち', 'fuwa', ['heart', 'puff'], '#ffe3ea', animal('#fffaf6', { ear: 'bunny' })),
  it('どらやき', 'saku', ['coin', 'crumb'], '#c98246', sandwich('#b86f36', '#5d3431', 'baked', false), 0.8),
]

export const SPRING: Item[] = [
  it('さくらもち', 'mochi', ['petal'], '#ffc0d2', bun('#ffb9cc', 'soft', (k) => {
    k.add(warp(puff(146, 34, 116, 2.4, 2.2), (v) => (v.y += Math.cos(v.x * 0.045) * 6)), '#6f9f52', 'soft', { y: -53 })
    for (let i = -3; i <= 3; i++) if (i) k.add(tube([[i * 18, -58, 57 - Math.abs(i) * 4], [i * 15, -42, 58 - Math.abs(i) * 4]], 1.3), '#57843e', 'soft')
  }, { fy: -23 })),
  it('マカロン', 'saku', ['heart', 'crumb'], '#dcbcf5', sandwich('#caa2ee', '#fff4e4'), 1.15),
  it('ひよこパン', 'puni', ['note', 'heart'], '#ffe37a', (k, m) => {
    k.body(puff(134, 66, 106, 2.6, 2.3), '#ffdc4e', 'fur', { y: -33 })
    for (const s of [-1, 1]) k.add(puff(16, 32, 36, 2.2), '#f7c93a', 'fur', { x: s * 67, y: -36, rz: s * 0.45 })
    ring(3, 4, (x, z, i) => k.add(puff(6, 16, 6, 2), '#ffdc4e', 'fur', { x, y: 5, z: z - 20, rz: (i - 1) * 0.5 }))
    k.face(-26, 1.1, m)
    const q = k.front(0, -34)
    k.add(warp(cone(8, 13, 20), (v) => (v.z *= 0.62)), '#ff9130', 'gloss', { x: 0, y: -34, z: q.z + 4, rx: PI / 2 })
  }, 1.25),
  it('おはなクッキー', 'pari', ['petal', 'crumb'], '#ffd98f', cut(shapes.flower(74), 40, '#e9b568', 'baked', '#ff9dbd', (k) => k.add(puff(30, 11, 30, 2.2), '#ffe27a', 'cream', { y: 1 }))),
  it('クローバーゼリー', 'puni', ['leaf', 'bubble'], '#b7ecae', jelly('#8fe08a', (k) => ring(4, 13, (x, z, _i, a) => k.add(cushion(shapes.heart(13), 7, 3), '#2f9a4c', 'soft', { x, y: -12, z: z - 8, ry: a + PI }))), 1.1),
  it('わたあめ雲', 'fuwa', ['puff', 'star'], '#ffdcf0', (k, m) => {
    const col = (p: THREE.Vector3) => (p.x < -22 ? '#ffc9e2' : p.x > 24 ? '#c9e4ff' : '#fff2fb')
    for (const [x, y, z, r] of [[0, -32, 6, 38], [-40, -36, 0, 30], [42, -35, 0, 31], [-20, -26, -22, 28], [22, -26, -22, 28], [-24, -42, 26, 25], [26, -42, 26, 25], [62, -46, 0, 19], [-62, -46, 0, 19]]) k.body(puff(r * 2, r * 1.65, r * 2, 2.1, 2, 26), col, 'fur', { x, y, z })
    k.face(-34, 1.1, m)
  }),
  it('いちご', 'kyu', ['heart', 'petal'], '#ff8a99', (k, m) => {
    const g = warp(puff(130, 72, 104, 2.3, 2.1), (v) => {
      const t = 1 - Math.max(0, -v.y) * 0.011
      v.x *= t
      v.z *= t
    })
    k.body(g, '#f2475c', 'gloss', { y: -36 })
    seeds(k, '#ffe08a', 16, -62, -10, 1.7)
    ring(8, 30, (x, z, _i, a) => k.add(warp(puff(44, 5, 18, 2), (v) => (v.y -= v.x * v.x * 0.012)), '#5bb557', 'soft', { x, y: -3, z: z * 0.8, ry: a - PI / 2 }))
    k.face(-34, 1.05, m)
  }),
  it('パンケーキ', 'fuwa', ['drop', 'heart'], '#ffd27a', (k, m) => {
    for (let i = 0; i < 3; i++) k.body(drum(66 - i * 2, 21, 9), (p) => (Math.hypot(p.x, p.z) > 60 - i * 2 ? '#f3cf8c' : '#cf8b44'), 'baked', { y: -53 + i * 20, x: (i - 1) * 3, sz: 0.88 })
    ring(9, 51, (x, z, i) => k.add(puff(15, 12 + (i % 3) * 17, 9, 2.2), '#d9851c', 'gloss', { x, y: -10 - (i % 3) * 7, z: z * 0.9 + 5 }))
    k.add(drum(52, 5, 2.4), '#d9851c', 'gloss', { y: -2, sz: 0.88 })
    k.add(puff(24, 10, 24, 6), '#fff0a3', 'cream', { x: 30, y: 4, z: -24, ry: 0.4 })
    k.face(-31, 0.95, m)
  }, 0.9),
  it('メロンパン', 'saku', ['crumb', 'spark'], '#dcec9a', (k, m) => {
    const grid = (p: THREE.Vector3) => (Math.abs(((p.x + p.z + 400) % 26) - 13) < 2 || Math.abs(((p.x - p.z + 400) % 26) - 13) < 2 ? '#b3cc62' : '#dfeea0')
    k.body(puff(138, 66, 112, 2.4, 2.2, 120), grid, 'baked', { y: -33 })
    k.face(-30, 1.05, m)
  }),
  it('ハートクッション', 'kyu', ['heart', 'confetti'], '#ff9fbf', bun('#ff86ac', 'soft', (k) => {
    k.add(cushion(shapes.heart(44), 16, 7), '#ffd3e0', 'cream', { y: -3, z: -4 })
    for (const s of [-1, 1]) k.add(cushion(shapes.heart(15), 10, 4), '#ff5f8f', 'gloss', { x: s * 60, y: -26, z: 14, rx: Math.PI / 2, ry: s * 0.9 })
  }, { p: 3.4 }), 1.2),
]

export const SUMMER: Item[] = [
  it('すいか', 'saku', ['drop', 'crumb'], '#ff7d7d', (k, m) => {
    const s = new THREE.Shape()
    s.moveTo(-70, 0)
    s.absellipse(0, 0, 70, 66, PI, 0, false, 0)
    s.lineTo(-70, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 76, bevelThickness: 6, bevelSize: 6, bevelOffset: -6, bevelSegments: 5, curveSegments: 60 })
    g.translate(0, 0, -38)
    const flesh = new THREE.CircleGeometry(1, 60, PI, PI)
    k.body(warp(g, () => {}), (p) => (Math.sin(Math.atan2(p.y, p.x) * 22) > 0.1 ? '#2c8a48' : '#56b867'), 'gloss')
    for (const z of [44.6, -44.6]) {
      k.add(flesh.clone(), '#eafbd8', 'gloss', { z, sx: 62, sy: 58, ry: z < 0 ? PI : 0, y: -1 })
      k.body(flesh.clone(), '#ff5a62', 'baked', { z: z * 1.012, sx: 57, sy: 53, ry: z < 0 ? PI : 0, y: -1 })
    }
    k.add(puff(130, 6, 84, 8), '#ff5a62', 'baked', { y: -2 })
    for (const [x, y] of [[-42, -12], [42, -12], [-28, -34], [28, -34], [0, -45]]) k.add(ball(2.6, 10), '#3a2226', 'gloss', { x, y, z: 45.5, sy: 1.6, sz: 0.5 })
    k.face(-18, 0.95, m)
  }),
  it('アイスキャンディ', 'shari', ['snow', 'drop'], '#a9e6ff', (k, m) => {
    const c = (p: THREE.Vector3) => (p.x < -26 ? '#ff8db8' : p.x < -8 ? '#fff0a0' : '#7fd3f5')
    k.body(puff(132, 56, 84, 4.6, 3.4, 90), c, 'gloss', { x: -6, y: -28 })
    k.add(puff(44, 13, 20, 4), '#e2b97f', 'baked', { x: 72, y: -30 })
    k.face(-27, 1, m, '#2d4c70', 16)
  }),
  it('ドーナツうきわ', 'puni', ['confetti', 'bubble'], '#ff9ec4', donut('#dfa052', '#ff8fbd', ['#ffffff', '#7fd8f0', '#ffe16b', '#b7ea9a'])),
  it('ソーダゼリー', 'shuwa', ['bubble', 'drop'], '#a6f0ea', jelly('#5fd6d8', (k) => {
    k.add(ball(12), '#ff4a63', 'gloss', { x: -38, y: -16, z: 0 })
    k.add(tube([[-38, -6, 0], [-34, 6, -3], [-26, 12, -5]], 1.6), '#7a9a45', 'soft')
  }, 5)),
  it('かいがら', 'koro', ['spark', 'bubble'], '#ffd9cc', (k, m) => {
    const g = warp(puff(140, 58, 112, 2.3, 2.2, 110), (v) => {
      const q = 1 + 0.055 * Math.cos(Math.atan2(v.x, v.z + 70) * 17)
      v.x *= q
      v.y *= q
    })
    k.body(g, (p) => (Math.sin(Math.hypot(p.x, p.z + 70) * 0.13) > 0.3 ? '#ffc2ae' : '#ffe0d3'), 'cream', { y: -29 })
    k.add(ball(9), '#fffdf6', 'gloss', { x: 46, y: -4, z: 20 })
    k.face(-28, 1, m)
  }, 0.9),
  it('カメさんパン', 'puni', ['leaf', 'note'], '#b9e08a', (k, m) => {
    const hex = (p: THREE.Vector3) => (Math.sin(p.x * 0.17) * Math.sin(p.z * 0.17 + 1) > 0.18 ? '#3f9650' : '#66bb62')
    k.body(puff(124, 62, 104, 2.4, 2.2, 100), hex, 'baked', { y: -31 })
    k.add(new THREE.TorusGeometry(56, 8, 12, 60), '#d7ec9f', 'soft', { y: -46, rx: PI / 2, sy: 0.84 })
    for (const s of [-1, 1]) for (const z of [-30, 34]) k.add(ball(13), '#c4e092', 'soft', { x: s * 50, y: -54, z, sy: 0.7 })
    k.add(ball(17), '#c4e092', 'soft', { x: 70, y: -34, z: 20 })
    k.add(ball(2.8, 10), '#33271f', 'gloss', { x: 74, y: -30, z: 36 })
    k.face(-26, 1, m)
  }, 0.85),
  it('かきごおり', 'shari', ['snow', 'star'], '#ffc4d8', mound('#6fc4ee', '#ffffff', 'fur', (k) => {
    k.add(puff(112, 12, 92, 2.2), '#ff6f9c', 'gloss', { y: -4 })
    ring(9, 46, (x, z, i) => k.add(puff(17, 20 + (i % 3) * 6, 12, 2.2), '#ff6f9c', 'gloss', { x, y: -11, z: z * 0.84 }))
    k.add(ball(9), '#ef3b4f', 'gloss', { x: -36, y: 7, z: -24 })
  }), 1.2),
  it('ビーチボール', 'kyu', ['confetti', 'star'], '#ffe27a', bun('#fff', 'gloss', undefined, { h: 68, p: 2.2 }), 1),
  it('ヒトデクッション', 'poyo', ['star', 'bubble'], '#ffc06b', cut(shapes.star(78, 0.55), 52, '#ff9d4d', 'soft', undefined, (k) => ring(5, 38, (x, z) => k.add(puff(9, 5, 9, 2), '#ffd9a0', 'soft', { x, y: 0.5, z }), PI), -27)),
  it('レモン', 'puni', ['drop', 'spark'], '#fff07a', bun('#ffe03d', 'gloss', (k) => {
    for (const s of [-1, 1]) k.add(puff(24, 22, 22, 2.2), '#ffe03d', 'gloss', { x: s * 66, y: -31 })
    leafy(k, 30, -18)
  }, { p: 2.2, h: 64, d: 98 }), 1.3),
]
// ビーチボールは6色のしま模様
SUMMER[7].build = (k, m) => {
  const cols = ['#ff6b7d', '#ffffff', '#ffd23f', '#ffffff', '#4fb9ee', '#ffffff']
  k.body(puff(136, 68, 116, 2.2, 2.05, 90), (p) => cols[Math.floor(((Math.atan2(p.x, p.z) + PI + PI / 6) / (PI * 2)) * 6) % 6], 'gloss', { y: -34 })
  k.add(drum(12, 4, 2), '#ffffff', 'gloss', { y: 0 })
  k.face(-32, 1.05, m)
}

export const HALLOWEEN: Item[] = [
  it('かぼちゃ', 'poko', ['leaf', 'star'], '#ffab52', (k, m) => {
    const g = warp(puff(138, 68, 118, 2.3, 2.1, 96), (v) => {
      const q = 0.93 + 0.09 * Math.sqrt(Math.abs(Math.cos(Math.atan2(v.x, v.z) * 5)))
      v.x *= q
      v.z *= q
    })
    k.body(g, '#ff8b26', 'soft', { y: -34 })
    k.add(tube([[-30, -6, -26], [-31, 8, -27], [-24, 16, -28]], 5.5), '#6f8f43', 'soft')
    k.add(warp(puff(30, 4, 20, 2), (v) => (v.y -= v.x * v.x * 0.01)), '#6faa4c', 'soft', { x: -12, y: 4, z: -26 })
    k.face(-32, 1.1, m)
  }),
  it('おばけマシュマロ', 'fuwa', ['ghost', 'puff'], '#f3ecff', (k, m) => {
    const g = warp(puff(132, 74, 104, 3, 2.3, 90), (v) => {
      if (v.y < 0) {
        const a = Math.atan2(v.x, v.z)
        v.y += Math.max(0, Math.cos(a * 7)) * 13 * (-v.y / 37)
        v.x *= 1 - v.y * 0.0012
      }
    })
    k.body(g, '#fbf8ff', 'soft', { y: -37 })
    for (const s of [-1, 1]) k.add(puff(26, 16, 18, 2.1), '#fbf8ff', 'soft', { x: s * 68, y: -30, rz: s * 0.5 })
    k.face(-28, 1.2, m)
  }),
  it('こうもりクッキー', 'pari', ['bat', 'crumb'], '#9b7bc9', cut(batShape, 42, '#6b4a98', 'baked', '#8d69c4', undefined, -21), 0.9),
  it('まじょキャンディ', 'koro', ['spark', 'star'], '#c9ef80', wrapped('#8a59cc', '#cdf07e'), 0.85),
  it('おいもタルト', 'saku', ['crumb', 'leaf'], '#ffd566', (k, m) => {
    k.body(warp(drum(68, 40, 6, 54), (v) => {
      const q = 1 + 0.04 * Math.sin(Math.atan2(v.z, v.x) * 22)
      v.x *= q
      v.z *= q
    }), '#bd7c3b', 'baked', { y: -42, sz: 0.9 })
    k.body(puff(122, 34, 106, 2.6, 2.2), '#ffc948', 'cream', { y: -17 })
    ring(13, 45, (x, z) => k.add(puff(24, 17, 20, 2.1), '#ffd566', 'cream', { x, y: -9, z: z * 0.86 }))
    k.add(puff(20, 13, 15, 2), '#7d3f63', 'gloss', { x: 34, y: 4, z: -22 })
    k.face(-41, 0.9, m)
  }),
  it('くろねこパン', 'puni', ['heart', 'note'], '#ffe16b', animal('#4a4260', { ear: 'cat', ink: '#ffe16b', inner: '#ff9bb0', extra: (k) => {
    for (const s of [-1, 1]) for (const d of [0, 7]) k.add(tube([[s * 36, -34 - d, 47], [s * 60, -31 - d * 1.5, 38]], 0.9), '#efe9ff', 'gloss')
  } })),
  it('どくどくキノコ', 'poyo', ['bubble', 'puff'], '#ff9bb8', mushroom('#e2496f', '#fff4e6')),
  it('ぶどうゼリー', 'shuwa', ['bubble', 'spark'], '#cfa7f2', jelly('#a269e0', (k) => {
    for (let i = 0; i < 6; i++) k.add(ball(11), '#5b2a96', 'gloss', { x: -30 + (i % 3) * 28, y: -18 - (i % 2) * 12, z: -12 + Math.floor(i / 3) * 20 })
  }), 0.9),
  it('お月さまクッション', 'kyu', ['star', 'spark'], '#fff0a8', cut(moonShape, 54, '#ffd964', 'soft', undefined, undefined, -28, undefined, 0.95), 0.9),
  it('チョコドーナツ', 'mochi', ['confetti', 'star'], '#a97755', donut('#a9693a', '#4b2b26', ['#ff9a3a', '#c9ef80', '#b58cf0', '#ffffff']), 1.1),
]
