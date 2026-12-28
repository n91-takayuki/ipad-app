import type { Course } from './courses'
import { ell, line, poly, rr, star, type C } from './draw'
import { drawHamster } from './hamster'
import { makeTower, Sim, WORLD_W, type Platform, type SimEvent } from './sim'
import { chime, fallSound, jumpSound, squish } from './sound'

interface Spring { s: number; v: number }
interface Bit { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string }
interface Label { x: number; y: number; text: string; life: number }

const STEP = 1 / 120

export class Game {
  sim!: Sim
  course!: Course
  playing = false
  paused = false
  onScore: (score: number) => void = () => {}
  onGoal: () => void = () => {}
  private tower!: Platform[]
  private springs: Spring[] = []
  private bits: Bit[] = []
  private labels: Label[] = []
  private cam = 0
  private acc = 0
  private last = 0
  private time = 0
  private body: Spring = { s: 0, v: 0 }
  private walk = 0
  private w = 1
  private h = 1
  private c: C

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!
    this.resize()
    addEventListener('resize', () => this.resize())
    const loop = (now: number) => {
      this.frame(Math.min(0.05, (now - this.last) / 1000))
      this.last = now
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  setCourse(course: Course) {
    this.course = course
    this.tower = makeTower(course.seed, course.squishies.length)
    this.springs = this.tower.map(() => ({ s: 0, v: 0 }))
    this.bits = []
    this.labels = []
    this.sim = new Sim(this.tower, (e) => this.handle(e))
    this.cam = 0
    this.playing = false
  }

  start() {
    this.setCourse(this.course)
    this.playing = true
    this.paused = false
    this.onScore(0)
  }

  /** 0〜1 */
  get progress() {
    return Math.max(0, Math.min(1, this.sim.y / this.sim.goalY))
  }

  private resize() {
    const r = Math.min(2, devicePixelRatio || 1)
    this.w = innerWidth
    this.h = innerHeight
    this.canvas.width = Math.round(this.w * r)
    this.canvas.height = Math.round(this.h * r)
    this.c.setTransform(r, 0, 0, r, 0, 0)
  }

  private pan(x: number) {
    return (x / WORLD_W - 0.5) * 0.9
  }

  private handle(e: SimEvent) {
    const s = this.sim
    if (e.type === 'jump') {
      this.body.v = 4
      jumpSound()
    } else if (e.type === 'land') {
      const power = Math.min(1, e.speed / 800)
      this.body.v = -5 * power
      if (e.index > 0) {
        const q = this.course.squishies[this.tower[e.index].kind]
        this.springs[e.index].v += 3 + 4.5 * power
        squish(q.sound, 0.45 + 0.55 * power, this.pan(s.x))
        this.crumbs(s.x, s.y, q.crumb, q.sound === 'puni' || q.sound === 'mochi' ? 4 : 11)
      }
    } else if (e.type === 'step') {
      if (e.index > 0) {
        this.springs[e.index].v += 1.3
        squish(this.course.squishies[this.tower[e.index].kind].sound, 0.22, this.pan(s.x))
      }
    } else if (e.type === 'check') {
      chime(e.goal)
      if (!e.goal) this.labels.push({ x: s.x, y: s.y + 90, text: '+10', life: 1.4 })
      for (let i = 0; i < 26; i++) this.crumbs(s.x, s.y + 30, `hsl(${i * 14} 90% 70%)`, 1, 2)
      this.onScore(s.score)
      if (e.goal) this.onGoal()
    } else {
      fallSound()
      this.body.v = -4
    }
  }

  private crumbs(x: number, y: number, color: string, n: number, k = 1) {
    for (let i = 0; i < n; i++) {
      this.bits.push({
        x: x + (Math.random() - 0.5) * 50, y: y + 2, color,
        vx: (Math.random() - 0.5) * 260 * k, vy: (60 + Math.random() * 190) * k,
        r: 2 + Math.random() * 3.5, life: 0.5 + Math.random() * 0.4,
      })
    }
  }

  private frame(dt: number) {
    if (!this.course) return
    if (!this.paused) {
      this.time += dt
      this.acc += dt
      while (this.acc >= STEP) {
        this.acc -= STEP
        this.tick()
      }
      const target = this.playing ? this.sim.y : 330 + Math.sin(this.time * 0.25) * 130
      this.cam += (target - this.cam) * (1 - Math.exp(-dt * (this.sim.vy < -500 ? 11 : 6)))
    }
    this.draw()
  }

  private tick() {
    if (this.playing && !this.sim.done) {
      this.sim.step(STEP)
      if (this.sim.on !== null) this.walk += Math.abs(this.sim.vx) * STEP * 0.09
    }
    const on = this.playing ? this.sim.on : null
    this.springs.forEach((p, i) => {
      // のっている間は少ししずみ、おりるとゆっくりもどる
      const rest = i === on && i > 0 ? 0.16 : 0
      p.v += (-190 * (p.s - rest) - 13 * p.v) * STEP
      p.s += p.v * STEP
    })
    this.body.v += (-260 * this.body.s - 16 * this.body.v) * STEP
    this.body.s += this.body.v * STEP
    for (const b of this.bits) {
      b.vy -= 700 * STEP
      b.x += b.vx * STEP
      b.y += b.vy * STEP
      b.life -= STEP
    }
    this.bits = this.bits.filter((b) => b.life > 0)
    for (const l of this.labels) {
      l.life -= STEP
      l.y += 45 * STEP
    }
    this.labels = this.labels.filter((l) => l.life > 0)
  }

  private draw() {
    const { c, w, h, course } = this
    const k = Math.min(w / WORLD_W, h / 860)
    const mid = h * 0.6
    const prog = this.cam / this.sim.goalY

    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, course.sky[0])
    sky.addColorStop(1, course.sky[1])
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(0, h * 0.86 + prog * h * 0.55)
    course.scenery(c, w, h)
    c.restore()

    c.save()
    c.translate(w / 2 - (WORLD_W / 2) * k, mid + this.cam * k)
    c.scale(k, k) // ここから y は下が正。高さ Y は -Y
    const top = this.cam + mid / k + 80
    const bottom = this.cam - (h - mid) / k - 120
    this.drawTower(top, bottom)
    this.tower.forEach((p, i) => {
      if (i > 0 && p.y < top && p.y > bottom) this.drawPlatform(p, i)
    })
    for (const b of this.bits) {
      c.globalAlpha = Math.min(1, b.life * 3)
      ell(c, b.x, -b.y, b.r, b.r, b.color)
    }
    c.globalAlpha = 1
    if (this.playing) this.drawPlayer()
    c.font = '900 38px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif'
    c.textAlign = 'center'
    for (const l of this.labels) {
      c.globalAlpha = Math.min(1, l.life * 2)
      c.lineWidth = 9
      c.lineJoin = 'round'
      c.strokeStyle = '#fff'
      c.strokeText(l.text, l.x, -l.y)
      c.fillStyle = '#e4487c'
      c.fillText(l.text, l.x, -l.y)
    }
    c.restore()
    c.globalAlpha = 1
  }

  private drawTower(top: number, bottom: number) {
    const { c, course, sim } = this
    const l = 96
    const r = WORLD_W - 96
    const roof = Math.min(top, sim.goalY + 20)
    const base = Math.max(bottom, 0)
    if (roof > base) {
      c.fillStyle = course.tower[0]
      c.fillRect(l, -roof, r - l, roof - base)
      c.fillStyle = course.tower[1]
      c.fillRect(l, -roof, 22, roof - base)
      c.fillRect(r - 22, -roof, 22, roof - base)
      for (let y = Math.floor(base / 260) * 260; y < roof; y += 260) {
        if (y > 0) c.fillRect(l, -y, r - l, 9)
        if (y + 200 > sim.goalY) continue
        for (const x of [WORLD_W / 2 - 130, WORLD_W / 2 + 130]) {
          rr(c, x - 34, -y - 185, 68, 104, [34, 34, 8, 8], course.tower[1])
          line(c, [x, -y - 183, x, -y - 83], course.tower[0], 6)
          line(c, [x - 34, -y - 130, x + 34, -y - 130], course.tower[0], 6)
        }
      }
    }
    if (sim.goalY < top) {
      for (let i = 0; i < 7; i++) rr(c, l - 16 + i * 84, -sim.goalY - 48, 56, 44, 8, course.tower[1])
      rr(c, l - 22, -sim.goalY - 14, r - l + 44, 28, 10, course.tower[1])
    }
    if (bottom < 0) {
      c.fillStyle = course.ground
      c.fillRect(-3000, 0, 6000 + WORLD_W, 1600)
      c.fillStyle = 'rgba(255,255,255,.35)'
      c.fillRect(-3000, 0, 6000 + WORLD_W, 10)
    }
  }

  private drawPlatform(p: Platform, i: number) {
    const { c } = this
    const s = Math.max(-0.3, Math.min(0.5, this.springs[i].s))
    const u = p.w / 140
    if (p.check) this.drawFlag(p, i)
    c.save()
    // 底をささえに、上からむぎゅっとつぶれる
    c.translate(p.x, -p.y + 58 * u)
    c.scale(u * (1 + s * 0.45), u * (1 - s))
    c.translate(0, -58)
    this.course.squishies[p.kind].draw(c)
    c.restore()
  }

  private drawFlag(p: Platform, i: number) {
    const { c } = this
    const reached = i <= this.sim.checkpoint
    const goal = i === this.tower.length - 1
    const x = p.x + p.w / 2 - 24
    const y = -p.y
    if (goal) {
      const a = p.x - 88
      const b = p.x + 88
      for (const q of [a, b]) rr(c, q - 6, y - 150, 12, 156, 6, '#fff')
      const g = c.createLinearGradient(a, 0, b, 0)
      ;['#ff7b8f', '#ffb257', '#ffe15f', '#7fd98a', '#69c3f0', '#b08cf0'].forEach((q, n) => g.addColorStop(n / 5, q))
      rr(c, a - 14, y - 188, b - a + 28, 48, 24, g)
      c.fillStyle = '#fff'
      c.strokeStyle = 'rgba(90,50,90,.55)'
      c.lineWidth = 5
      c.lineJoin = 'round'
      c.font = '900 28px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif'
      c.textAlign = 'center'
      c.strokeText('ゴール', p.x, y - 154)
      c.fillText('ゴール', p.x, y - 154)
      return
    }
    rr(c, x - 3, y - 82, 6, 90, 3, '#fff')
    const wave = Math.sin(this.time * 4 + i) * 3
    poly(c, [x + 3, y - 82, x + 44, y - 68 + wave, x + 3, y - 50], reached ? '#ff6f91' : '#a9a4b8')
    star(c, x + 14, y - 66 + wave * 0.3, 7, '#fff')
  }

  private drawPlayer() {
    const { c, sim } = this
    let y = -sim.y
    if (sim.on !== null && sim.on > 0) y += 58 * (this.tower[sim.on].w / 140) * Math.max(-0.1, this.springs[sim.on].s)
    const air = sim.on === null
    const stretch = Math.max(-0.32, Math.min(0.25, this.body.s + (air ? Math.min(0.1, Math.abs(sim.vy) / 9000) : 0)))
    c.save()
    c.translate(sim.x, y + 2)
    drawHamster(c, { facing: sim.facing * Math.min(1, 0.35 + Math.abs(sim.vx) / 300), stretch, walk: this.walk, air, happy: sim.done })
    c.restore()
  }
}
