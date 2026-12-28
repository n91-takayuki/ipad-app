import { expect, test } from 'vitest'
import { COURSES } from './courses'
import { jumpEffort, makeTower, SECTION, SECTIONS, Sim, WORLD_W, type SimEvent } from './sim'

for (const c of COURSES) {
  test(`${c.name}: 全部の足場に届き、上ほど難しい`, () => {
    const t = makeTower(c.seed, c.squishies.length)
    const e = t.slice(1).map((p, i) => jumpEffort(t[i], p))
    expect(Math.max(...e)).toBeLessThan(0.8)
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
    expect(avg(e.slice(-16))).toBeGreaterThan(avg(e.slice(0, 16)) + 0.2)
    for (const p of t.slice(1)) {
      expect(p.x - p.w / 2).toBeGreaterThanOrEqual(0)
      expect(p.x + p.w / 2).toBeLessThanOrEqual(WORLD_W)
    }
    expect(new Set(t.slice(1).map((p) => p.kind)).size).toBe(c.squishies.length)
  })

  test(`${c.name}: 自動プレイでゴールできる`, () => {
    const events: SimEvent[] = []
    const s = new Sim(makeTower(c.seed, c.squishies.length), (e) => events.push(e))
    let at = 0
    let time = 0
    while (!s.done && time < 400) {
      if (s.on !== null) at = s.on
      const a = s.tower[at]
      const b = s.tower[at + 1]
      const side = Math.sign(b.x - a.x)
      if (s.on !== null) {
        s.releaseJump()
        const edge = at === 0 ? b.x - side * 130 : a.x + side * (a.w / 2 - 18)
        const d = edge - s.x
        s.dir = Math.abs(d) < 8 ? 0 : Math.sign(d)
        if (Math.abs(d) < 14) s.pressJump()
      } else {
        const d = b.x - side * (b.w / 2 - 40) - s.x
        s.dir = Math.max(-1, Math.min(1, d / 30))
      }
      s.step(1 / 120)
      time += 1 / 120
    }
    expect(s.done).toBe(true)
    expect(s.score).toBe(SECTIONS * 10)
    expect(events.filter((e) => e.type === 'check')).toHaveLength(SECTIONS)
    console.log(c.name, `${time.toFixed(0)}秒`, events.filter((e) => e.type === 'fall').length, '回落下')
  })
}

test('落ちるとチェックポイントにもどり、点は減らない', () => {
  const events: SimEvent[] = []
  const s = new Sim(makeTower(1, 6), (e) => events.push(e))
  const c = s.tower[SECTION]
  s.checkpoint = SECTION
  s.score = 10
  s.on = null
  s.x = c.x < WORLD_W / 2 ? WORLD_W - 30 : 30
  s.y = c.y - 165
  s.vy = -900
  for (let i = 0; i < 20 && !events.length; i++) s.step(1 / 120)
  expect(events[0]).toEqual({ type: 'fall' })
  expect([s.x, s.y, s.score]).toEqual([c.x, c.y, 10])
})

test('早くはなすと小さいジャンプになる', () => {
  const top = (hold: number) => {
    const s = new Sim(makeTower(1, 6), () => {})
    s.x = 30
    s.pressJump()
    let m = 0
    for (let i = 0; i < 60; i++) {
      if (i === hold) s.releaseJump()
      s.step(1 / 120)
      m = Math.max(m, s.y)
    }
    return m
  }
  expect(top(3)).toBeLessThan(top(99) * 0.5)
})
