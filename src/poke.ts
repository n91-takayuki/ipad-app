import type { Course } from './courses'
import { ell, rr, type C } from './draw'
import { drawHamster } from './hamster'
import { pokeSound } from './sound'

/** 終わりの画面。ハムスターが指でツンツンされる。さわってもツンツンできる */
export class Poke {
  private c: C
  private t = 0
  private last = 0
  private s = 0
  private v = 0
  private run = false
  private touched = false
  private rounds = 0
  course!: Course

  constructor(canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!
    canvas.width = 640
    canvas.height = 340
    canvas.addEventListener('pointerdown', () => {
      this.touched = true
      this.t = 0.33 // すぐ指がとどく
    })
  }

  show(course: Course) {
    this.course = course
    this.rounds = 0
    this.t = 0
    this.last = performance.now()
    if (this.run) return
    this.run = true
    const loop = (now: number) => {
      if (!this.run) return
      this.frame(Math.min(0.05, (now - this.last) / 1000))
      this.last = now
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  hide() {
    this.run = false
  }

  private frame(dt: number) {
    const before = this.t
    this.t += dt
    // 2回つついて、少し休む
    for (const hit of [0.4, 0.8]) {
      if (before < hit && this.t >= hit) {
        this.v = 7
        if (this.touched || this.rounds < 2) pokeSound()
      }
    }
    if (this.t > 2.3) {
      this.t = 0
      this.rounds++
      this.touched = false
    }
    for (let i = 0; i < 4; i++) {
      this.v += (-240 * this.s - 9 * this.v) * (dt / 4)
      this.s += this.v * (dt / 4)
    }
    const { c } = this
    c.clearRect(0, 0, 640, 340)
    c.save()
    c.scale(2, 2)
    c.save()
    c.translate(138, 104)
    this.course.squishies[0].draw(c)
    c.restore()
    c.save()
    c.translate(138, 107)
    c.scale(1.45, 1.45)
    c.transform(1, 0, this.s * 0.35, 1, 0, 0)
    c.scale(1 - Math.abs(this.s) * 0.35, 1)
    drawHamster(c, { facing: -this.s * 0.8, happy: this.s > 0.08 })
    c.restore()
    const near = Math.max(0, 1 - Math.abs(this.t - 0.4) / 0.17, 1 - Math.abs(this.t - 0.8) / 0.17)
    this.finger(224 - near * 42, 62)
    if (this.s > 0.12) {
      c.font = '900 17px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif'
      c.fillStyle = '#e4487c'
      c.fillText('ツンツン', 196, 28)
    }
    c.restore()
  }

  private finger(x: number, y: number) {
    const { c } = this
    c.save()
    c.translate(x, y)
    c.rotate(0.12)
    rr(c, 46, 2, 90, 46, 20, '#f3c3a2')
    rr(c, 0, 0, 82, 21, 10.5, '#ffd8bd')
    rr(c, 44, 17, 34, 14, 7, '#ffd8bd')
    rr(c, 46, 30, 32, 13, 6.5, '#ffd8bd')
    ell(c, 8, 7, 6, 4, '#ffeadd')
    c.restore()
  }
}
