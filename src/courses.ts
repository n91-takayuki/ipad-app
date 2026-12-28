import { cushion, cone, drum, Kit, puff, shapes, tube, warp, ball } from './kit'
import { CHRISTMAS, HALLOWEEN, NEWYEAR, SPRING, SUMMER, type Fx, type Item } from './items'
import type { Feel, Plan } from './sim'

export interface Course {
  id: string
  name: string
  seed: number
  sky: [string, string][] // 下から上へ、[上の色, 下の色]
  tower: string[]
  trim: string
  ground: string
  falling: Fx // 空からふってくるもの
  fallColor: string
  tree: (k: Kit) => void // 地面にならぶもの（原点が地面）
  prop: (k: Kit) => void // 空にうかぶもの
  items: Item[]
  /** おたすけタワーのステージだけが持つ */
  season?: string
  plan?: Plan
  boxes?: { item: Item; open: boolean }[]
}

const CRISP = new Set(['pari', 'saku', 'shari', 'koro'])
export const feelsOf = (c: Course): Feel[] => c.items.map((i) => (CRISP.has(i.sound) ? 'crisp' : 'soft'))

export const COURSES: Course[] = [
  {
    id: 'christmas', name: 'クリスマス', seed: 1225,
    sky: [['#5b6fc4', '#f3c9e6'], ['#3a4a9c', '#a99be0'], ['#1f2c66', '#5a63b8']],
    tower: ['#ffe3ea', '#e2f3ea', '#fff0d2', '#e4e8ff'], trim: '#ffffff', ground: '#f4f8ff', falling: 'snow', fallColor: '#ffffff',
    tree: (k) => {
      k.add(drum(12, 40, 3), '#8a6044', 'baked', { y: 18 })
      for (let i = 0; i < 3; i++) {
        k.add(cone(78 - i * 18, 86, 28), '#4f9f7c', 'soft', { y: 70 + i * 48 })
        k.add(cone(47 - i * 11, 52, 28), '#ffffff', 'cream', { y: 89 + i * 48 })
      }
      k.add(cushion(shapes.star(24), 12, 5), '#ffd64f', 'gloss', { y: 222, rx: Math.PI / 2 })
    },
    prop: (k) => k.add(cushion(shapes.star(40), 22, 9), '#ffe27a', 'gloss', { rx: Math.PI / 2 }),
    items: CHRISTMAS,
  },
  {
    id: 'newyear', name: 'おしょうがつ', seed: 101,
    sky: [['#ff9c8f', '#ffe9bd'], ['#ffb08a', '#fff0cf'], ['#7fc4ec', '#ffe4c9']],
    tower: ['#fff0dc', '#ffe0dc', '#f7efc6', '#ffeae8'], trim: '#e8584a', ground: '#a9cf8c', falling: 'petal', fallColor: '#ffb6c8',
    tree: (k) => {
      k.add(tube([[0, 0, 0], [8, 50, 0], [-8, 100, 0]], 11), '#8a5f45', 'baked')
      for (const [x, y, r] of [[-40, 96, 52], [40, 116, 48], [0, 152, 56]]) k.add(puff(r * 2, r * 0.9, r * 1.7, 2.1, 2.1, 18), '#5d9c62', 'fur', { x, y })
    },
    prop: (k) => {
      k.add(puff(70, 76, 70, 2.3, 2.3, 22), '#ff6b57', 'cream')
      for (const y of [-38, 38]) k.add(drum(20, 10, 3), '#5a3a35', 'soft', { y })
      for (const y of [-20, 0, 20]) k.add(drum(35.5 - Math.abs(y) * 0.16, 2.5, 1), '#e04d3c', 'soft', { y })
      k.add(ball(5), '#ffd166', 'gloss', { y: -50 })
    },
    items: NEWYEAR,
  },
  {
    id: 'spring', name: 'はる', seed: 403,
    sky: [['#8fd4f6', '#ffeaf2'], ['#a9d8ff', '#ffe0ee'], ['#b9b8f5', '#ffd3e6']],
    tower: ['#ffe6ee', '#e9f7dc', '#fff4d2', '#ece6ff'], trim: '#ffffff', ground: '#b4dd90', falling: 'petal', fallColor: '#ffb7cf',
    tree: (k) => {
      k.add(tube([[0, 0, 0], [6, 50, 0], [0, 104, 0]], 12), '#9a6d52', 'baked')
      for (const [x, y, z, r] of [[-46, 120, 0, 48], [46, 126, 0, 50], [0, 168, 0, 58], [0, 124, 40, 46], [4, 124, -38, 46]]) k.add(ball(r, 22), '#ffc0d6', 'fur', { x, y, z })
    },
    prop: (k) => {
      k.add(cushion(shapes.flower(38), 18, 7), '#ffffff', 'soft', { rx: Math.PI / 2 })
      k.add(ball(12), '#ffd64f', 'soft', { z: 9 })
    },
    items: SPRING,
  },
  {
    id: 'summer', name: 'なつ', seed: 707,
    sky: [['#3bb2f0', '#d6f7ff'], ['#58c4f5', '#fff2cf'], ['#5a86e6', '#ffc7a8']],
    tower: ['#fff3d6', '#d9f4fb', '#ffe4dc', '#e6f8d8'], trim: '#ffffff', ground: '#f8e2ab', falling: 'bubble', fallColor: '#ffffff',
    tree: (k) => {
      k.add(tube([[0, 0, 0], [14, 70, 0], [4, 150, 0]], 9), '#c08b5a', 'baked')
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2
        k.add(warp(puff(110, 8, 34, 2, 2, 16), (v) => { v.x += 52; v.y -= v.x * v.x * 0.0058 }), '#5cbf6a', 'soft', { x: 4, y: 154, ry: a })
      }
      for (const [x, z] of [[12, 12], [-10, 8], [2, -14]]) k.add(ball(12), '#9a6a45', 'baked', { x: 4 + x, y: 142, z })
    },
    prop: (k) => {
      k.add(warp(puff(74, 86, 74, 2.1, 2, 32), (v) => { if (v.y < 0) { const q = 1 + v.y * 0.006; v.x *= q; v.z *= q } }), (p) => (Math.sin(Math.atan2(p.x, p.z) * 4) > 0 ? '#ff7d8f' : '#fff3d6'), 'gloss')
      k.add(tube([[0, -42, 0], [3, -66, 0], [-3, -92, 0]], 1.2), '#ffffff', 'soft')
    },
    items: SUMMER,
  },
  {
    id: 'halloween', name: 'ハロウィン', seed: 1031,
    sky: [['#6d4bb0', '#ffb27a'], ['#4d3590', '#e98fb0'], ['#2b2060', '#8a62c4']],
    tower: ['#ecdfff', '#ffe6cf', '#e0e2ff', '#ffdff0'], trim: '#ff9d4d', ground: '#8c74bd', falling: 'leaf', fallColor: '#ffb04d',
    tree: (k) => {
      k.add(puff(120, 84, 110, 2.3, 2.1, 40), (p) => (Math.cos(Math.atan2(p.x, p.z) * 10) > -0.8 ? '#ff9434' : '#dd6e16'), 'soft', { y: 40 })
      k.add(tube([[0, 78, 0], [2, 96, 0], [14, 106, 0]], 7), '#6f8f43', 'soft')
      for (const s of [-1, 1]) k.add(cone(13, 20, 3), '#ffe98a', 'gloss', { x: s * 22, y: 50, z: 50, rx: -0.2 })
    },
    prop: (k) => {
      k.add(puff(56, 48, 46, 2.3), '#6b4a98', 'fur')
      for (const s of [-1, 1]) k.add(warp(puff(56, 34, 7, 2.6), (v) => { v.y += Math.abs(v.x) * 0.25 }), '#523679', 'soft', { x: s * 44, y: 4 })
      for (const s of [-1, 1]) k.add(ball(5), '#ffe98a', 'gloss', { x: s * 10, y: 4, z: 21 })
    },
    items: HALLOWEEN,
  },
]
