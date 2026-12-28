import { ell, face, flower, line, poly, rr, star, type C } from './draw'
import type { Sound } from './sound'

export interface Squishy {
  name: string
  sound: Sound
  crumb: string
  /** 幅140・高さ60の枠に描く。(0,0) が上面の中央 */
  draw: (c: C) => void
}

export interface Course {
  id: string
  name: string
  seed: number
  sky: [string, string]
  tower: [string, string]
  ground: string
  scenery: (c: C, w: number, h: number) => void // (0,0) が左、地平線
  squishies: Squishy[]
}

/** もちもちした丸い四角。スクイーズの基本形 */
function pillow(c: C, color: string, shade: string, r: number | number[] = 26, x = -68, y = 0, w = 136, h = 58) {
  rr(c, x, y, w, h, r, shade)
  rr(c, x, y, w, h - 7, r, color)
  c.save()
  c.globalAlpha = 0.6
  ell(c, x + w * 0.2, y + 9, w * 0.09, 3.6, '#fff', -0.12)
  c.restore()
}

const clipPillow = (c: C, r: number, f: () => void) => {
  c.save()
  c.beginPath()
  c.roundRect(-68, 0, 136, 58, r)
  c.clip()
  f()
  c.restore()
}

function cream(c: C, y: number, color = '#fffdf8') {
  rr(c, -68, 0, 136, y, [18, 18, 6, 6], color)
  for (let i = 0; i < 7; i++) ell(c, -58 + i * 19.3, y, 10, i % 2 ? 9 : 5, color)
}

const strawberry = (c: C, x: number, y: number, s = 1) => {
  ell(c, x, y, 8 * s, 9 * s, '#f0485a')
  for (const [a, b] of [[-3, -2], [3, -2], [0, 3]]) ell(c, x + a * s, y + b * s, 0.9, 1.3, '#ffe08a')
  poly(c, [x - 6 * s, y - 8 * s, x, y - 5 * s, x + 6 * s, y - 8 * s, x, y - 11 * s], '#5cae55')
}

const candy = (a: string, b: string): Squishy['draw'] => (c) => {
  poly(c, [-44, 29, -70, 8, -66, 29, -70, 50], a)
  poly(c, [44, 29, 70, 8, 66, 29, 70, 50], a)
  c.save()
  c.beginPath()
  c.roundRect(-52, 0, 104, 58, 28)
  c.clip()
  c.fillStyle = b
  c.fillRect(-60, 0, 120, 60)
  for (let i = -3; i < 4; i++) poly(c, [i * 30, 0, i * 30 + 14, 0, i * 30 - 6, 58, i * 30 - 20, 58], a)
  c.restore()
  rr(c, -30, 16, 60, 28, 14, b)
  face(c, 0, 28, 0.85)
}

const tree = (c: C, x: number, y: number, s: number, col: string, snow = false) => {
  rr(c, x - 5 * s, y - 14 * s, 10 * s, 16 * s, 2, '#7a5238')
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s
    const b = y - (12 + i * 26) * s
    poly(c, [x - w, b, x, b - 46 * s, x + w, b], col)
    if (snow) poly(c, [x - w * 0.36, b - 29 * s, x, b - 46 * s, x + w * 0.36, b - 29 * s, x, b - 23 * s], '#fff')
  }
}

const hills = (c: C, w: number, h: number, cols: string[]) => {
  cols.forEach((col, i) => {
    c.beginPath()
    c.moveTo(0, h)
    const base = -150 + i * 62
    for (let x = 0; x <= w + 40; x += 40) c.lineTo(x, base + Math.sin(x / (170 - i * 22) + i * 2) * (46 - i * 8))
    c.lineTo(w + 40, h)
    c.fillStyle = col
    c.fill()
  })
}

const cloud = (c: C, x: number, y: number, s: number, col = 'rgba(255,255,255,.85)') => {
  for (const [a, b, r] of [[-34, 4, 20], [-10, -8, 28], [20, -2, 24], [42, 6, 16]]) ell(c, x + a * s, y + b * s, r * s, r * s * 0.82, col)
}

const spread = (w: number, gap: number, f: (x: number, i: number) => void) => {
  for (let i = 0, x = gap * 0.4; x < w + gap; x += gap, i++) f(x, i)
}

export const COURSES: Course[] = [
  {
    id: 'christmas',
    name: 'クリスマス',
    seed: 1225,
    sky: ['#26386f', '#8b8fd0'],
    tower: ['#e9d8ee', '#d9c2e2'],
    ground: '#ffffff',
    scenery: (c, w, h) => {
      spread(w, 71, (x, i) => star(c, x, -h * 0.35 - ((i * 137) % 100) * h * 0.0055, 3 + (i % 3) * 1.6, '#fff3b8', 4, 0.35))
      hills(c, w, h, ['#aeb8e6', '#d3daf5', '#f3f6ff'])
      spread(w, 190, (x, i) => tree(c, x, -36 + (i % 2) * 22, 0.9 + (i % 3) * 0.25, i % 2 ? '#3f8468' : '#347257', true))
    },
    squishies: [
      {
        name: 'いちごケーキ', sound: 'saku', crumb: '#ffe9bd',
        draw: (c) => {
          pillow(c, '#ffe2a8', '#eabf79', [18, 18, 12, 12])
          rr(c, -68, 34, 136, 6, 0, '#f58a97')
          cream(c, 17)
          strawberry(c, -42, 16)
          strawberry(c, 42, 16)
          face(c, 0, 30, 0.9)
        },
      },
      {
        name: 'プレゼント', sound: 'puni', crumb: '#ff9aa8',
        draw: (c) => {
          pillow(c, '#ee5a6d', '#c93f54', 12)
          rr(c, -68, 0, 136, 15, [12, 12, 4, 4], '#f8808e')
          rr(c, 26, 0, 16, 58, 2, '#ffe07a')
          ell(c, 24, 8, 12, 7, '#ffd24f', 0.3)
          ell(c, 44, 8, 12, 7, '#ffd24f', -0.3)
          ell(c, 34, 9, 5, 5, '#f0b32e')
          face(c, -22, 32, 0.95, '#5b1f28')
        },
      },
      {
        name: 'まるたケーキ', sound: 'saku', crumb: '#a5714c',
        draw: (c) => {
          pillow(c, '#9a6642', '#744827', 28)
          for (const y of [16, 30, 44]) line(c, [-40, y, 34, y + 2], '#7d5030', 2.5)
          ell(c, 46, 28, 21, 27, '#f6dcae')
          ell(c, 46, 28, 14, 18, '#b27a50')
          ell(c, 46, 28, 8, 11, '#f6dcae')
          rr(c, -60, 0, 82, 11, 6, '#fffdf8')
          for (const x of [-48, -26, -4, 12]) ell(c, x, 11, 9, 6, '#fffdf8')
          face(c, -20, 31, 0.9, '#3c2112')
        },
      },
      {
        name: 'ジンジャークッキー', sound: 'pari', crumb: '#c98a4e',
        draw: (c) => {
          pillow(c, '#d59757', '#ab7036', 20)
          c.save()
          c.setLineDash([1, 9])
          c.beginPath()
          c.roundRect(-60, 7, 120, 38, 14)
          c.strokeStyle = '#fff8ea'
          c.lineWidth = 4.5
          c.lineCap = 'round'
          c.stroke()
          c.restore()
          ell(c, -40, 26, 5, 5, '#e2525f')
          ell(c, 40, 26, 5, 5, '#4fa56a')
          face(c, 0, 25, 0.9)
        },
      },
      {
        name: 'ゆきだるまもち', sound: 'mochi', crumb: '#ffffff',
        draw: (c) => {
          pillow(c, '#ffffff', '#d5e0f2', 29)
          face(c, 0, 22, 1)
          rr(c, -66, 37, 132, 10, 5, '#59b58a')
          rr(c, 30, 38, 13, 21, 4, '#459a74')
        },
      },
      { name: 'しましまキャンディ', sound: 'pari', crumb: '#ff7f8d', draw: candy('#ee5a6d', '#fffaf5') },
      {
        name: 'こおりゼリー', sound: 'shari', crumb: '#c8efff',
        draw: (c) => {
          pillow(c, 'rgba(158,219,246,.95)', '#78b9e2', 16)
          poly(c, [-68, 20, -30, 0, -8, 0, -58, 50], 'rgba(255,255,255,.35)')
          star(c, -42, 28, 9, '#fff', 6, 0.3)
          star(c, 44, 24, 8, '#fff', 6, 0.3)
          face(c, 0, 26, 0.95, '#2b557c')
        },
      },
    ],
  },
  {
    id: 'newyear',
    name: 'おしょうがつ',
    seed: 101,
    sky: ['#ff9c86', '#ffe7b5'],
    tower: ['#fff1dc', '#f6dcbf'],
    ground: '#8fbf7a',
    scenery: (c, w, h) => {
      ell(c, w * 0.74, -h * 0.4, 74, 74, '#ff6a55')
      poly(c, [w * 0.02, 0, w * 0.3, -h * 0.36, w * 0.4, -h * 0.36, w * 0.7, 0], '#6b86bd')
      poly(c, [w * 0.215, -h * 0.25, w * 0.3, -h * 0.36, w * 0.4, -h * 0.36, w * 0.5, -h * 0.24, w * 0.42, -h * 0.27, w * 0.35, -h * 0.23, w * 0.28, -h * 0.28], '#fff')
      hills(c, w, h, ['#b8cf93', '#a2c484', '#8fbf7a'])
      cloud(c, w * 0.14, -h * 0.5, 1.2, 'rgba(255,255,255,.7)')
    },
    squishies: [
      {
        name: 'かがみもち', sound: 'mochi', crumb: '#ffffff',
        draw: (c) => {
          rr(c, -68, 24, 136, 34, 17, '#e2d9ce')
          rr(c, -68, 24, 136, 29, 17, '#fffdf9')
          rr(c, -52, 0, 104, 33, 16, '#e9e0d5')
          rr(c, -52, 0, 104, 29, 16, '#ffffff')
          ell(c, 38, 9, 10, 8, '#ff9a3c')
          ell(c, 41, 2, 5, 2.6, '#58a55c', -0.4)
          face(c, -4, 35, 0.95)
        },
      },
      {
        name: 'みかん', sound: 'puni', crumb: '#ffb25a',
        draw: (c) => {
          pillow(c, '#ffa63f', '#e78624', 29)
          ell(c, 18, 3, 13, 5, '#64b15f', -0.25)
          ell(c, 3, 4, 4, 3, '#3f8546')
          for (const [x, y] of [[-48, 28], [46, 22], [50, 36], [-40, 40]]) ell(c, x, y, 1.8, 1.8, '#ec8c22')
          face(c, 0, 29, 1)
        },
      },
      {
        name: 'おせんべい', sound: 'pari', crumb: '#d9984f',
        draw: (c) => {
          pillow(c, '#e2a55c', '#b87a38', 24)
          rr(c, 14, 0, 46, 52, 4, '#2f4a3c')
          for (const [x, y] of [[-56, 20], [-48, 38], [-8, 42], [-14, 10]]) ell(c, x, y, 3, 2, '#c98842')
          face(c, -26, 25, 0.8)
        },
      },
      {
        name: 'だるま', sound: 'puni', crumb: '#ff7a68',
        draw: (c) => {
          pillow(c, '#e8493d', '#b9342b', 28)
          rr(c, -42, 11, 84, 32, 16, '#fff3df')
          line(c, [-23, 17, -10, 15], '#3a2a25', 3.5)
          line(c, [10, 15, 23, 17], '#3a2a25', 3.5)
          face(c, 0, 26, 0.95)
          line(c, [-56, 40, -50, 48, -42, 50], '#ffd166', 3)
          line(c, [56, 40, 50, 48, 42, 50], '#ffd166', 3)
        },
      },
      {
        name: 'いちごだいふく', sound: 'mochi', crumb: '#ffd9df',
        draw: (c) => {
          pillow(c, '#ffe3e6', '#eeb9c1', 29)
          c.save()
          c.beginPath()
          c.ellipse(36, 20, 23, 19, 0, 0, 7)
          c.clip()
          ell(c, 36, 20, 23, 19, '#7a4b4b')
          strawberry(c, 36, 22, 1.5)
          c.restore()
          face(c, -20, 27, 0.95)
        },
      },
      {
        name: 'たまごやき', sound: 'puni', crumb: '#ffe28a',
        draw: (c) => {
          pillow(c, '#ffd75f', '#e2ac34', 18)
          c.beginPath()
          for (let a = 0; a < 13; a += 0.3) c.lineTo(42 + Math.cos(a) * (3 + a * 1.2), 27 + Math.sin(a) * (3 + a * 1.25))
          c.strokeStyle = '#e0a02e'
          c.lineWidth = 3
          c.stroke()
          face(c, -20, 27, 0.95)
        },
      },
    ],
  },
  {
    id: 'spring',
    name: 'はる',
    seed: 403,
    sky: ['#a6dcf5', '#fdeef3'],
    tower: ['#fff3f6', '#fbdde6'],
    ground: '#a7d582',
    scenery: (c, w, h) => {
      spread(w, 330, (x, i) => cloud(c, x, -h * (0.42 + (i % 2) * 0.15), 1.1))
      hills(c, w, h, ['#d3ebae', '#bde09a', '#a7d582'])
      spread(w, 230, (x, i) => {
        const y = -30 + (i % 2) * 18
        rr(c, x - 7, y - 62, 14, 66, 4, '#8d6249')
        for (const [a, b, r] of [[-34, -74, 32], [32, -78, 34], [0, -104, 40], [2, -66, 32]]) ell(c, x + a, y + b, r, r * 0.9, (a + i) % 4 ? '#ffc3d6' : '#ffb1ca')
      })
    },
    squishies: [
      {
        name: 'さくらもち', sound: 'mochi', crumb: '#ffc4d4',
        draw: (c) => {
          pillow(c, '#ffc2d2', '#ea94ad', 28)
          clipPillow(c, 28, () => {
            poly(c, [-70, 34, -34, 44, 0, 42, 34, 44, 70, 34, 70, 60, -70, 60], '#7fae5e')
            line(c, [-60, 50, 60, 50], '#658f48', 2)
          })
          face(c, 0, 22, 1)
        },
      },
      {
        name: 'さんしょくだんご', sound: 'mochi', crumb: '#ffe6ee',
        draw: (c) => {
          rr(c, -70, 26, 140, 6, 3, '#c99a62')
          for (const [x, a, b] of [[-42, '#ffb3c7', '#e98ba5'], [0, '#fffdf6', '#e4dccb'], [42, '#b5da8b', '#8db962']] as const) {
            rr(c, x - 25, 0, 50, 58, 24, b)
            rr(c, x - 25, 0, 50, 52, 24, a)
          }
          face(c, 0, 26, 0.72)
        },
      },
      {
        name: 'マカロン', sound: 'saku', crumb: '#d9b7f0',
        draw: (c) => {
          rr(c, -66, 0, 132, 27, [24, 24, 7, 7], '#d3b0f0')
          rr(c, -62, 25, 124, 11, 5, '#fff6e8')
          rr(c, -66, 34, 132, 24, [7, 7, 22, 22], '#bd93e0')
          for (let i = 0; i < 12; i++) {
            ell(c, -60 + i * 11, 26, 5, 3, '#c49fe6')
            ell(c, -60 + i * 11, 35, 5, 3, '#b185d8')
          }
          ell(c, -40, 8, 12, 3.5, 'rgba(255,255,255,.6)', -0.12)
          face(c, 0, 14, 0.8)
        },
      },
      {
        name: 'おはなクッキー', sound: 'pari', crumb: '#f2c27a',
        draw: (c) => {
          pillow(c, '#f5cd8b', '#d6a358', 20)
          flower(c, -42, 26, 17, '#ff9dbb', '#ffe07a')
          flower(c, 42, 26, 17, '#fff', '#ffc94d')
          face(c, 0, 27, 0.8)
        },
      },
      {
        name: 'ひよこパン', sound: 'puni', crumb: '#ffe58c',
        draw: (c) => {
          pillow(c, '#ffe16b', '#e9b93c', 29)
          ell(c, -64, 32, 9, 13, '#f7cd4d', 0.4)
          ell(c, 64, 32, 9, 13, '#f7cd4d', -0.4)
          for (const k of [-1, 1]) {
            ell(c, k * 17, 23, 3.4, 4.2, '#5b3a35')
            ell(c, k * 17 + 1, 21.5, 1.2, 1.2, '#fff')
            ell(c, k * 28, 31, 6, 3.6, 'rgba(255,110,90,.5)')
          }
          poly(c, [-8, 27, 8, 27, 0, 36], '#ff9a3c')
        },
      },
      {
        name: 'クローバーゼリー', sound: 'puni', crumb: '#b7eab0',
        draw: (c) => {
          pillow(c, 'rgba(156,224,150,.95)', '#6fbb70', 18)
          for (const x of [-44, 44]) {
            line(c, [x, 28, x + 4, 46], '#3f9150', 3)
            for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) ell(c, x + a, 24 + b, 7, 7, '#4da85c')
          }
          face(c, 0, 27, 0.95, '#28552f')
        },
      },
    ],
  },
  {
    id: 'summer',
    name: 'なつ',
    seed: 707,
    sky: ['#3fb4ee', '#c9f3fb'],
    tower: ['#fff8e3', '#f8e6bd'],
    ground: '#f6dfa4',
    scenery: (c, w, h) => {
      ell(c, w * 0.82, -h * 0.55, 58, 58, '#ffe169')
      spread(w, 360, (x, i) => cloud(c, x, -h * (0.34 + (i % 2) * 0.18), 1.3))
      c.fillStyle = '#2b93cf'
      c.fillRect(0, -128, w, h + 128)
      c.fillStyle = '#57b9e2'
      c.fillRect(0, -92, w, h + 92)
      hills(c, w, h, ['rgba(0,0,0,0)', '#9fe0ee', '#f6dfa4'])
    },
    squishies: [
      {
        name: 'すいか', sound: 'saku', crumb: '#ff6b6b',
        draw: (c) => {
          pillow(c, '#ff6a6a', '#2f8f4e', [10, 10, 28, 28])
          clipPillow(c, 28, () => {
            rr(c, -70, 40, 140, 7, 0, '#eafbd8')
            rr(c, -70, 46, 140, 14, 0, '#3fa35c')
            for (let i = 0; i < 6; i++) rr(c, -62 + i * 23, 46, 8, 14, 0, '#2b7c44')
          })
          for (const [x, y] of [[-48, 14], [-36, 30], [36, 30], [48, 14]]) ell(c, x, y, 2.4, 3.6, '#4b2529')
          face(c, 0, 20, 0.95)
        },
      },
      {
        name: 'アイスキャンディ', sound: 'shari', crumb: '#bfefff',
        draw: (c) => {
          rr(c, 50, 22, 22, 13, 6, '#e6c08a')
          rr(c, -70, 0, 126, 58, [26, 10, 10, 26], '#63b9e6')
          rr(c, -70, 0, 126, 51, [26, 10, 10, 26], '#92dcf7')
          rr(c, -70, 0, 40, 51, [26, 0, 0, 26], '#ff9cc0')
          rr(c, -30, 0, 14, 51, 0, '#fff3a8')
          face(c, 18, 25, 0.9, '#2b557c')
        },
      },
      {
        name: 'うきわドーナツ', sound: 'puni', crumb: '#ffd7a0',
        draw: (c) => {
          pillow(c, '#f0b670', '#cf8f46', 29)
          rr(c, -66, 0, 132, 32, [26, 26, 12, 12], '#ff9ec4')
          for (let i = 0; i < 6; i++) ell(c, -50 + i * 20, 32, 11, i % 2 ? 8 : 4, '#ff9ec4')
          const col = ['#fff', '#7fd8f0', '#ffe16b', '#b7ea9a']
          for (let i = 0; i < 8; i++) {
            const x = i < 4 ? -56 + i * 11 : 24 + (i - 4) * 11
            line(c, [x, 11 + (i % 3) * 7, x + 4, 14 + (i % 3) * 7], col[i % 4], 3.5)
          }
          face(c, 0, 24, 0.85)
        },
      },
      {
        name: 'ソーダゼリー', sound: 'puni', crumb: '#a6f0ea',
        draw: (c) => {
          pillow(c, 'rgba(110,216,214,.93)', '#3fa9b4', 16)
          for (const [x, y, r] of [[-50, 36, 5], [-38, 18, 3], [48, 34, 6], [38, 14, 3.5], [54, 16, 2.5]]) ell(c, x, y, r, r, 'rgba(255,255,255,.65)')
          ell(c, -52, 14, 7, 7, '#ff5f75')
          face(c, 0, 26, 1, '#1e5560')
        },
      },
      {
        name: 'かいがら', sound: 'pari', crumb: '#ffd0bf',
        draw: (c) => {
          pillow(c, '#ffc7b3', '#ea9a83', [30, 30, 14, 14])
          for (let i = -3; i <= 3; i++) if (i) line(c, [i * 8, 50, i * 19, 5], '#f2a58f', 2.5)
          face(c, 0, 27, 0.9)
        },
      },
      {
        name: 'カメさんパン', sound: 'mochi', crumb: '#a9d97e',
        draw: (c) => {
          ell(c, 62, 34, 13, 12, '#c3e39a')
          ell(c, 66, 31, 2, 2.6, '#3d4a2b')
          for (const x of [-36, 32]) ell(c, x, 52, 11, 7, '#c3e39a')
          rr(c, -62, 0, 114, 52, [36, 36, 14, 14], '#5fae5c')
          rr(c, -62, 0, 114, 45, [36, 36, 12, 12], '#83cb72')
          for (const x of [-40, 30]) star(c, x, 24, 11, '#5fae5c', 6, 0.86)
          face(c, -5, 25, 0.85)
        },
      },
    ],
  },
  {
    id: 'halloween',
    name: 'ハロウィン',
    seed: 1031,
    sky: ['#3a2568', '#f08a4b'],
    tower: ['#d9c8ee', '#bda5dc'],
    ground: '#5a3f7c',
    scenery: (c, w, h) => {
      ell(c, w * 0.76, -h * 0.5, 66, 66, '#ffeaa6')
      ell(c, w * 0.76 - 18, -h * 0.5 - 12, 11, 11, '#f5d987')
      hills(c, w, h, ['#8a5a9a', '#71498a', '#5a3f7c'])
      spread(w, 260, (x, i) => {
        const y = -34 + (i % 2) * 20
        rr(c, x - 24, y - 60, 48, 66, 3, '#45306a')
        poly(c, [x - 32, y - 58, x, y - 104, x + 32, y - 58], '#392558')
        rr(c, x - 9, y - 46, 18, 22, 9, '#ffcf62')
      })
    },
    squishies: [
      {
        name: 'かぼちゃ', sound: 'puni', crumb: '#ffab52',
        draw: (c) => {
          pillow(c, '#ff9a3a', '#d9711c', 28)
          for (const x of [-34, 34]) {
            c.beginPath()
            c.ellipse(x * 0.55, 27, Math.abs(x), 27, 0, 0, 7)
            c.strokeStyle = 'rgba(200,95,20,.45)'
            c.lineWidth = 3
            c.stroke()
          }
          rr(c, 20, 0, 13, 10, 4, '#5f9148')
          face(c, 0, 27, 1.05)
        },
      },
      {
        name: 'おばけマシュマロ', sound: 'mochi', crumb: '#ffffff',
        draw: (c) => {
          rr(c, -66, 0, 132, 48, [30, 30, 6, 6], '#fdfbff')
          for (let i = 0; i < 6; i++) ell(c, -55 + i * 22, 47, 11, 10, i % 2 ? '#fdfbff' : '#e6def5')
          ell(c, -40, 9, 12, 3.5, '#fff')
          face(c, 0, 23, 1.1)
        },
      },
      {
        name: 'こうもりクッキー', sound: 'pari', crumb: '#7b5a9e',
        draw: (c) => {
          poly(c, [-70, 6, -34, 4, 34, 4, 70, 6, 62, 48, 44, 38, 30, 52, -30, 52, -44, 38, -62, 48], '#5e4287')
          rr(c, -36, 0, 72, 58, 24, '#7a58a8')
          poly(c, [-28, 8, -22, -6, -12, 3], '#7a58a8')
          poly(c, [28, 8, 22, -6, 12, 3], '#7a58a8')
          face(c, 0, 27, 0.95, '#fff4d8')
        },
      },
      { name: 'まじょキャンディ', sound: 'pari', crumb: '#b7e86b', draw: candy('#8f62c9', '#d4f28e') },
      {
        name: 'おいもタルト', sound: 'saku', crumb: '#e6b04c',
        draw: (c) => {
          poly(c, [-66, 22, 66, 22, 54, 58, -54, 58], '#c98b4a')
          for (let i = 0; i < 8; i++) line(c, [-54 + i * 15.5, 28, -46 + i * 13.2, 54], '#a96f35', 2.5)
          rr(c, -68, 0, 136, 28, 14, '#ffd566')
          for (let i = 0; i < 6; i++) line(c, [-54 + i * 20, 4, -44 + i * 20, 20], '#efb93e', 4)
          rr(c, -31, 20, 62, 25, 12, '#ffe39a')
          face(c, 0, 30, 0.85)
        },
      },
      {
        name: 'くろねこパン', sound: 'puni', crumb: '#6d6280',
        draw: (c) => {
          poly(c, [-60, 14, -54, -9, -34, 3], '#4b4260')
          poly(c, [60, 14, 54, -9, 34, 3], '#4b4260')
          pillow(c, '#4b4260', '#332c46', 27)
          for (const k of [-1, 1]) {
            ell(c, k * 18, 24, 6, 7, '#ffe16b')
            ell(c, k * 18, 24, 2.2, 5.6, '#2a2438')
            line(c, [k * 34, 31, k * 52, 28], '#cfc6e4', 1.8)
            line(c, [k * 34, 36, k * 52, 38], '#cfc6e4', 1.8)
          }
          ell(c, 0, 31, 3.4, 2.5, '#ff9bb0')
        },
      },
    ],
  },
]
