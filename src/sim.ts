// ゲームのルールと物理。画面や音には触らないので、そのままテストできる。
// x はタワーのまわりにそった長さ。1周すると同じ場所にもどる。
export const RADIUS = 360
export const LAP = Math.PI * 2 * RADIUS
export const GRAVITY = 1900
export const JUMP_V = 860
export const BOUNCE_V = 1180
export const RUN_V = 330
export const SECTION = 8
export const POINTS = 10
export const SINK = 45
export const CRUMBLE_TIME = 1.6
const REGROW_TIME = 2.4
const FOOT = 14

/** bounce: 高くはねる / move: ゆれる / sink: しずむ / crumble: 少したつとくずれる */
export type Trick = 'none' | 'bounce' | 'move' | 'sink' | 'crumble'
export type Feel = 'soft' | 'crisp'

export interface Platform {
  x: number
  y: number
  x0: number
  y0: number
  w: number
  kind: number
  look: number // 顔や色ちがいを選ぶ番号
  trick: Trick
  check: boolean
  amp: number
  phase: number
  sink: number
  timer: number // くずれるまで、または元にもどるまで
  gone: boolean
}

export interface Zone {
  name: string
  dir: 1 | -1
  tricks: Trick[] // 7個分。8個目はチェックポイント
}

const _ = 'none'
export const ZONES: Zone[] = [
  { name: 'のぼりはじめ', dir: 1, tricks: [_, _, _, _, _, _, _] },
  { name: 'ぽよんぽよん', dir: 1, tricks: [_, 'bounce', _, _, 'bounce', _, _] },
  { name: 'ゆらゆら', dir: 1, tricks: [_, 'move', _, 'move', _, 'move', _] },
  { name: 'ぎゃくまわり', dir: -1, tricks: [_, _, 'bounce', _, _, _, _] },
  { name: 'しずむ もちもち', dir: -1, tricks: ['sink', _, 'sink', _, 'sink', 'sink', _] },
  { name: 'サクサク くずれる', dir: 1, tricks: [_, 'crumble', _, 'crumble', 'crumble', _, 'crumble'] },
  { name: '大ジャンプ', dir: 1, tricks: ['bounce', _, 'bounce', _, 'bounce', _, _] },
  { name: 'ゆらゆら ぎゃくまわり', dir: -1, tricks: ['move', _, 'move', 'bounce', 'move', _, 'move'] },
  { name: 'なんでもミックス', dir: -1, tricks: ['crumble', 'bounce', 'move', 'sink', 'crumble', _, 'bounce'] },
  { name: 'ゴールまで もうすこし', dir: 1, tricks: ['move', 'crumble', 'bounce', 'sink', 'move', 'crumble', 'bounce'] },
]
export const SECTIONS = ZONES.length

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** タワーを1周する分だけ差をまとめる（-半周〜半周） */
export const wrap = (d: number) => d - LAP * Math.round(d / LAP)

/** feels は種類ごとの手ざわり。はねる・しずむのはやわらかい物、くずれるのはサクサクの物だけ */
export interface Plan {
  zones: Zone[]
  from: number // いちばん下のむずかしさ 0〜1
  to: number // いちばん上のむずかしさ 0〜1
  fresh?: number // 種類の先頭から何個を、どの区間にもかならず出すか
}
const FULL: Plan = { zones: ZONES, from: 0, to: 1 }

export function makeTower(seed: number, feels: Feel[], plan = FULL): Platform[] {
  const r = rng(seed)
  const n = SECTION * plan.zones.length
  const make = (x: number, y: number, w: number, kind: number, trick: Trick, check: boolean): Platform => ({
    x, y, x0: x, y0: y, w, kind, trick, check,
    look: Math.floor(r() * 1000),
    amp: trick === 'move' ? 62 : 0,
    phase: r() * 6.28,
    sink: 0, timer: 0, gone: false,
  })
  const list = [make(0, 0, 1e7, 0, 'none', true)]
  let prev = { x: 0, y: 0, w: 120, trick: 'none' as Trick }
  const recent: number[] = []
  for (let i = 1; i <= n; i++) {
    const t = plan.from + (plan.to - plan.from) * (i / n)
    const zone = plan.zones[Math.floor((i - 1) / SECTION)]
    const at = (i - 1) % SECTION
    const check = at === SECTION - 1
    const trick = check ? 'none' : zone.tricks[at]
    // 大きいのと小さいのをまぜる
    const w = check ? 215 : 158 - 36 * t + (r() - 0.5) * 36 + (trick === 'bounce' ? 16 : 0)
    const high = prev.trick === 'bounce'
    const gap = (high ? 45 : 14) + 82 * t + r() * 22
    const x = prev.x + zone.dir * (prev.w / 2 + w / 2 + gap)
    const y = prev.y + (high ? 235 + r() * 25 : 90 + (prev.trick === 'sink' ? 22 : 44) * t + r() * 14)
    // 登るほど新しい種類が出てきて、古い種類と入れかわっていく
    const want = trick === 'crumble' ? 'crisp' : trick === 'bounce' || trick === 'sink' ? 'soft' : null
    const first = Math.floor(((i - 1) / n) * feels.length)
    let kind = 0
    for (let near = 4; ; near++) {
      const pool = feels.map((_f, k) => k).filter((k) => (k - first + feels.length) % feels.length < near && (!want || feels[k] === want) && !recent.includes(k))
      if (pool.length > (near < feels.length ? 1 : 0)) {
        kind = pool[Math.floor(r() * pool.length)]
        break
      }
      if (near > feels.length) recent.shift()
    }
    recent.push(kind)
    if (recent.length > 2) recent.shift()
    list.push(make(x, y, w, kind, trick, check))
    prev = { x, y, w, trick }
  }
  // 新しいなかまは、区間ごとに1回ずつ出てくる
  for (let z = 0; z < plan.zones.length; z++) {
    const slots = list.slice(z * SECTION + 1, (z + 1) * SECTION + 1)
    const taken = new Set<Platform>()
    for (let k = 0; k < (plan.fresh ?? 0); k++) {
      const ok = slots.filter((p) => !taken.has(p) && (p.trick === 'crumble' ? feels[k] === 'crisp' : p.trick === 'bounce' || p.trick === 'sink' ? feels[k] === 'soft' : true))
      const p = ok[Math.floor(r() * ok.length)]
      if (!p) continue
      p.kind = k
      taken.add(p)
    }
  }
  return list
}

/** a から b へ跳ぶとき、走る速さで届く距離のうち何割を使うか（1をこえると届かない） */
export function jumpEffort(a: Platform, b: Platform): number {
  const v = a.trick === 'bounce' ? BOUNCE_V : JUMP_V
  const dy = b.y0 - a.y0 + (a.trick === 'sink' ? SINK : 0)
  const d = v * v - 2 * GRAVITY * dy
  if (d <= 0) return Infinity
  const wide = a.w > 1e6 ? 120 : a.w
  return Math.max(0, Math.abs(b.x0 - a.x0) - wide / 2 - b.w / 2) / ((RUN_V * (v + Math.sqrt(d))) / GRAVITY)
}

export type SimEvent =
  | { type: 'jump' }
  | { type: 'land'; index: number; speed: number }
  | { type: 'bounce'; index: number }
  | { type: 'step'; index: number }
  | { type: 'crumble'; index: number }
  | { type: 'check'; index: number; goal: boolean }
  | { type: 'fall' }

export class Sim {
  x = 0
  y = 0
  vx = 0
  vy = 0
  on: number | null = 0
  dir = 0 // -1〜1
  held = false
  score = 0
  checkpoint = 0
  done = false
  time = 0
  private buffer = 0
  private coyote = 0
  private stepDist = 0
  private boosted = false

  constructor(
    readonly tower: Platform[],
    private readonly emit: (e: SimEvent) => void,
  ) {}

  get goalY() {
    return this.tower[this.tower.length - 1].y0
  }

  pressJump() {
    this.buffer = 0.13
    this.held = true
  }

  releaseJump() {
    this.held = false
  }

  step(dt: number) {
    this.time += dt
    this.movePlatforms(dt)

    const acc = (this.on !== null ? 2800 : 2100) * dt
    this.vx += Math.max(-acc, Math.min(acc, this.dir * RUN_V - this.vx))
    this.x += this.vx * dt
    this.buffer = Math.max(0, this.buffer - dt)
    this.coyote = this.on !== null ? 0.1 : Math.max(0, this.coyote - dt)

    if (this.on !== null) {
      const p = this.tower[this.on]
      this.y = p.y
      this.stepDist += Math.abs(this.vx * dt)
      if (this.stepDist > 46) {
        this.stepDist = 0
        this.emit({ type: 'step', index: this.on })
      }
      if (p.gone || Math.abs(wrap(this.x - p.x)) > p.w / 2 + FOOT) this.on = null
    }

    if (this.buffer > 0 && this.coyote > 0) {
      this.buffer = this.coyote = 0
      this.on = null
      this.vy = JUMP_V
      this.boosted = false
      this.emit({ type: 'jump' })
    }
    if (this.on !== null) return

    // ボタンを早くはなすと小さいジャンプになる（はねる足場では変わらない）
    if (!this.held && !this.boosted && this.vy > 430) this.vy = 430
    const before = this.y
    this.vy = Math.max(-1000, this.vy - GRAVITY * dt)
    this.y += this.vy * dt
    if (this.vy <= 0) this.tryLand(before)
    if (this.on === null && this.y < this.tower[this.checkpoint].y - 170) this.respawn()
  }

  private movePlatforms(dt: number) {
    for (let i = 1; i < this.tower.length; i++) {
      const p = this.tower[i]
      const here = this.on === i
      if (p.trick === 'move') {
        const x = p.x0 + p.amp * Math.sin(this.time * 1.25 + p.phase)
        if (here) this.x += x - p.x
        p.x = x
      } else if (p.trick === 'sink') {
        p.sink = Math.max(0, Math.min(SINK, p.sink + (here ? 34 : -50) * dt))
        p.y = p.y0 - p.sink
      } else if (p.trick === 'crumble' && (here || p.timer > 0)) {
        p.timer += dt
        if (!p.gone && p.timer > CRUMBLE_TIME) {
          p.gone = true
          this.emit({ type: 'crumble', index: i })
        } else if (p.gone && p.timer > CRUMBLE_TIME + REGROW_TIME) {
          p.gone = false
          p.timer = 0
        }
      }
    }
  }

  private tryLand(before: number) {
    for (let i = 0; i < this.tower.length; i++) {
      const p = this.tower[i]
      if (p.gone || before < p.y || this.y > p.y || Math.abs(wrap(this.x - p.x)) > p.w / 2 + FOOT) continue
      const speed = -this.vy
      this.y = p.y
      this.stepDist = 0
      this.emit({ type: 'land', index: i, speed })
      if (p.trick === 'bounce') {
        this.vy = BOUNCE_V
        this.boosted = true
        this.emit({ type: 'bounce', index: i })
        return
      }
      this.vy = 0
      this.on = i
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
    this.x -= wrap(this.x - p.x)
    this.y = p.y
    this.vx = this.vy = this.buffer = 0
    this.on = this.checkpoint
    this.emit({ type: 'fall' })
  }
}
