import { ell, line, type C } from './draw'

export interface HamsterPose {
  facing?: number
  stretch?: number // 正でのびる、負でつぶれる
  walk?: number
  air?: boolean
  happy?: boolean
}

const WHITE = '#fffaf2'
const BROWN = '#b9794a'
const INK = '#4a2c22'

/** 足もとが (0,0)。高さはおよそ66 */
export function drawHamster(c: C, p: HamsterPose = {}) {
  const f = p.facing ?? 0
  const st = p.stretch ?? 0
  c.save()
  c.scale(1 - st * 0.5, 1 + st)
  const step = Math.sin(p.walk ?? 0) * 3
  // 足としっぽ
  ell(c, -f * 27, -13, 5, 4, '#f3b9b0')
  ell(c, -12, -3 + Math.max(0, step), 8, 4.5, '#f6b6ac')
  ell(c, 12, -3 + Math.max(0, -step), 8, 4.5, '#f6b6ac')
  // 耳
  for (const k of [-1, 1]) {
    ell(c, k * 18 + f * 2, -58, 9, 9.5, BROWN)
    ell(c, k * 18 + f * 2, -57, 5, 5.5, '#f6b6ac')
  }
  // 体。上が茶色、顔とおなかが白
  c.save()
  c.beginPath()
  c.moveTo(0, -65)
  c.bezierCurveTo(25, -65, 30, -44, 31, -25)
  c.bezierCurveTo(32, -8, 20, -1, 0, -1)
  c.bezierCurveTo(-20, -1, -32, -8, -31, -25)
  c.bezierCurveTo(-30, -44, -25, -65, 0, -65)
  c.fillStyle = WHITE
  c.fill()
  c.clip()
  ell(c, -24 + f * 5, -57, 23, 19, BROWN, 0.35)
  ell(c, 24 + f * 5, -57, 23, 19, BROWN, -0.35)
  ell(c, (f < 0 ? 33 : -33), -18, 13, 17, BROWN)
  ell(c, 0, 4, 30, 9, 'rgba(150,90,60,.13)')
  c.restore()
  // 顔
  const x = f * 6
  for (const k of [-1, 1]) {
    if (p.happy) line(c, [x + k * 12 - 4, -36, x + k * 12, -40, x + k * 12 + 4, -36], INK, 2.4)
    else {
      ell(c, x + k * 12, -38, 4, 5, INK)
      ell(c, x + k * 12 + 1.3, -40, 1.5, 1.5, '#fff')
    }
    ell(c, x + k * 20, -29, 5.5, 3.6, 'rgba(255,120,130,.5)')
  }
  ell(c, x, -33, 2.8, 2.1, '#e98a86')
  c.beginPath()
  c.arc(x - 3, -30.5, 3, 0, Math.PI)
  c.arc(x + 3, -30.5, 3, Math.PI, 0, true)
  c.strokeStyle = INK
  c.lineWidth = 1.7
  c.lineCap = 'round'
  c.stroke()
  // 手
  const up = p.air ? -8 : 0
  ell(c, x - 11, -19 + up, 5, 4, '#f6b6ac')
  ell(c, x + 11, -19 + up, 5, 4, '#f6b6ac')
  c.restore()
}
