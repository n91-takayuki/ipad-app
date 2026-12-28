// ゲームのルールと物理。画面や音には触らないので、そのままテストできる。
export const WORLD_W = 720
export const GRAVITY = 1900
export const JUMP_V = 860
export const RUN_V = 330
export const SECTION = 8
export const SECTIONS = 10
export const POINTS = 10
const FOOT = 14

export interface Platform {
  x: number // 中心
  y: number // 上面の高さ（上が正）
  w: number
  kind: number
  check: boolean
}

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 上へ行くほど、足場がはなれて小さくなるタワーを作る */
export function makeTower(seed: number, kinds: number): Platform[] {
  const r = rng(seed)
  const n = SECTION * SECTIONS
  const list: Platform[] = [{ x: WORLD_W / 2, y: 0, w: WORLD_W, kind: 0, check: true }]
  let prev = { x: WORLD_W / 2, y: 0, w: 120 }
  let kind = Math.floor(r() * kinds)
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const check = i % SECTION === 0
    const w = check ? 210 : 172 - 58 * t - r() * 12
    const gap = 20 + 115 * t + r() * 14
    const dx = prev.w / 2 + w / 2 + gap
    const lo = w / 2 + 12
    const hi = WORLD_W - w / 2 - 12
    let dir = r() < 0.5 ? -1 : 1
    if (prev.x + dir * dx < lo || prev.x + dir * dx > hi) dir = -dir
    const x = Math.min(hi, Math.max(lo, prev.x + dir * dx))
    const y = prev.y + 92 + 52 * t + r() * 10
    kind = (kind + 1 + Math.floor(r() * (kinds - 1))) % kinds
    prev = { x, y, w }
    list.push({ ...prev, kind, check })
  }
  return list
}

/** a から b へ跳ぶとき、走る速さで届く距離のうち何割を使うか（1をこえると届かない） */
export function jumpEffort(a: Platform, b: Platform): number {
  const dy = b.y - a.y
  const d = JUMP_V * JUMP_V - 2 * GRAVITY * dy
  if (d <= 0) return Infinity
  const air = (JUMP_V + Math.sqrt(d)) / GRAVITY
  return Math.max(0, Math.abs(b.x - a.x) - a.w / 2 - b.w / 2) / (RUN_V * air)
}

export type SimEvent =
  | { type: 'jump' }
  | { type: 'land'; index: number; speed: number }
  | { type: 'step'; index: number }
  | { type: 'check'; index: number; goal: boolean }
  | { type: 'fall' }

export class Sim {
  x = WORLD_W / 2
  y = 0
  vx = 0
  vy = 0
  on: number | null = 0
  facing = 1
  dir = 0 // -1〜1
  held = false
  score = 0
  checkpoint = 0
  best = 0
  done = false
  private buffer = 0
  private coyote = 0
  private stepDist = 0

  constructor(
    readonly tower: Platform[],
    private readonly emit: (e: SimEvent) => void,
  ) {}

  get goalY() {
    return this.tower[this.tower.length - 1].y
  }

  pressJump() {
    this.buffer = 0.13
    this.held = true
  }

  releaseJump() {
    this.held = false
  }

  step(dt: number) {
    const want = this.dir * RUN_V
    const acc = (this.on !== null ? 2800 : 2100) * dt
    this.vx += Math.max(-acc, Math.min(acc, want - this.vx))
    if (Math.abs(this.dir) > 0.1) this.facing = Math.sign(this.dir)
    const px = this.x
    this.x = Math.max(26, Math.min(WORLD_W - 26, this.x + this.vx * dt))

    this.buffer = Math.max(0, this.buffer - dt)
    this.coyote = this.on !== null ? 0.1 : Math.max(0, this.coyote - dt)

    if (this.on !== null) {
      const p = this.tower[this.on]
      this.stepDist += Math.abs(this.x - px)
      if (this.stepDist > 46) {
        this.stepDist = 0
        this.emit({ type: 'step', index: this.on })
      }
      if (Math.abs(this.x - p.x) > p.w / 2 + FOOT) this.on = null
    }

    if (this.buffer > 0 && this.coyote > 0) {
      this.buffer = 0
      this.coyote = 0
      this.on = null
      this.vy = JUMP_V
      this.emit({ type: 'jump' })
    }
    if (this.on !== null) return

    // ボタンを早くはなすと小さいジャンプになる
    if (!this.held && this.vy > 430) this.vy = 430
    const before = this.y
    this.vy = Math.max(-1000, this.vy - GRAVITY * dt)
    this.y += this.vy * dt
    if (this.vy <= 0) this.tryLand(before)
    if (this.on === null && this.y < this.tower[this.checkpoint].y - 170) this.respawn()
  }

  private tryLand(before: number) {
    for (let i = 0; i < this.tower.length; i++) {
      const p = this.tower[i]
      if (before < p.y || this.y > p.y || Math.abs(this.x - p.x) > p.w / 2 + FOOT) continue
      const speed = -this.vy
      this.y = p.y
      this.vy = 0
      this.on = i
      this.stepDist = 0
      this.best = Math.max(this.best, p.y)
      this.emit({ type: 'land', index: i, speed })
      if (p.check && i > this.checkpoint) {
        this.score += POINTS * ((i - this.checkpoint) / SECTION)
        this.checkpoint = i
        const goal = i === this.tower.length - 1
        this.done = goal
        this.emit({ type: 'check', index: i, goal })
      }
      return
    }
  }

  private respawn() {
    const p = this.tower[this.checkpoint]
    this.x = p.x
    this.y = p.y
    this.vx = this.vy = this.buffer = 0
    this.on = this.checkpoint
    this.emit({ type: 'fall' })
  }
}
