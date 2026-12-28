import { expect, test } from 'vitest'
import { COURSES, feelsOf, type Course } from './courses'
import { Kit, type Mood } from './kit'
import { BOOK, friends, prisoners, Save, stageCourse, STAGES } from './rescue'
import { jumpEffort, makeTower, SECTION, SECTIONS, Sim, SINK, wrap, type SimEvent } from './sim'

for (const c of COURSES) {
  test(`${c.name}: 全部の足場に届き、上ほど難しい`, () => {
    const t = makeTower(c.seed, feelsOf(c))
    const e = t.slice(1).map((p, i) => jumpEffort(t[i], p))
    expect(Math.max(...e)).toBeLessThan(0.75)
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
    expect(avg(e.slice(-16))).toBeGreaterThan(avg(e.slice(0, 16)) + 0.2)
    for (const p of t) if (p.trick === 'bounce') expect(feelsOf(c)[p.kind]).toBe('soft')
    expect(new Set(t.slice(1).map((p) => p.kind)).size).toBe(c.items.length)
  })

  test(`${c.name}: 自動プレイでゴールできる`, () => {
    const { s, events, time } = autoplay(c)
    expect(s.done).toBe(true)
    expect(s.score).toBe(SECTIONS * 10)
    expect(events.filter((e) => e.type === 'check')).toHaveLength(SECTIONS)
    console.log(c.name, `${time.toFixed(0)}秒`, events.filter((e) => e.type === 'fall').length, '回落下')
  })
}

function autoplay(c: Course) {
  const events: SimEvent[] = []
  let at = 0
  const s = new Sim(makeTower(c.seed, feelsOf(c), c.plan), (e) => {
    events.push(e)
    if (e.type === 'land') at = e.index
    if (e.type === 'fall') at = s.checkpoint
  })
  let time = 0
  while (!s.done && time < 400) {
    const a = s.tower[at]
    const b = s.tower[at + 1]
    const side = Math.sign(b.x - a.x)
    if (s.on !== null) {
      s.releaseJump()
      const edge = at === 0 ? b.x - side * 150 : a.x + side * (a.w / 2 - 18)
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
  return { s, events, time }
}

test('おたすけタワー：全ステージをクリアでき、45種類が1回ずつ箱に入っている', () => {
  const save = new Save(null)
  expect(save.count).toBe(5)
  const seen = new Set<string>()
  for (let n = 1; n <= STAGES; n++) {
    const c = stageCourse(n, save)
    const got = friends(n)
    expect(c.items).toHaveLength(5 + (n - 1) * 3)
    const { s, time } = autoplay(c)
    expect(s.done, c.name).toBe(true)
    expect(Math.max(...s.tower.slice(1).map((p, i) => jumpEffort(s.tower[i], p)))).toBeLessThan(0.75)
    const used = new Set(s.tower.slice(1).map((p) => c.items[p.kind]))
    // 前のステージで助けた3つが、かならず足場に出てくる
    if (n > 1) for (const e of prisoners(n - 1)) expect(used.has(e.item), `${c.name}: ${e.item.name}`).toBe(true)
    for (const e of prisoners(n)) {
      expect(used.has(e.item)).toBe(false)
      expect(got.includes(e)).toBe(false)
      seen.add(e.id)
      save.rescue(e.id)
    }
    save.clear(n)
    console.log(c.name, `${time.toFixed(0)}秒`)
  }
  expect(seen.size).toBe(45)
  expect(save.count).toBe(BOOK.length)
})

test('記録：保存して読みもどせる。こわれた記録でも始められる', () => {
  let data: string | null = null
  const store = { getItem: () => data, setItem: (_k: string, v: string) => void (data = v) }
  const a = new Save(store)
  a.rescue('spring-1')
  a.clear(1)
  const b = new Save(store)
  expect([b.count, b.cleared, b.has('spring-1')]).toEqual([6, 1, true])
  data = '{"ids":["nanika",5],"cleared":999,"taps":[]}'
  expect([new Save(store).count, new Save(store).cleared]).toEqual([5, STAGES])
  data = 'こわれた'
  expect(new Save(store).count).toBe(5)
})

test('落ちるとチェックポイントにもどり、点は減らない', () => {
  const events: SimEvent[] = []
  const s = new Sim(makeTower(1, feelsOf(COURSES[0])), (e) => events.push(e))
  const c = s.tower[SECTION]
  s.checkpoint = SECTION
  s.score = 10
  s.on = null
  s.x = c.x + 900
  s.y = c.y - 165
  s.vy = -900
  for (let i = 0; i < 20 && !events.length; i++) s.step(1 / 120)
  expect(events[0]).toEqual({ type: 'fall' })
  expect(wrap(s.x - c.x)).toBeCloseTo(0)
  expect([s.y, s.score]).toEqual([c.y, 10])
})

test('早くはなすと小さいジャンプになる', () => {
  const top = (hold: number) => {
    const s = new Sim(makeTower(1, feelsOf(COURSES[0])), () => {})
    s.x = -900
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

test('しかけ：はねる・しずむ・くずれて元にもどる', () => {
  const stand = (trick: string, seconds: number) => {
    const events: SimEvent[] = []
    const s = new Sim(makeTower(7, feelsOf(COURSES[0])), (e) => events.push(e))
    const i = s.tower.findIndex((p) => p.trick === trick)
    const p = s.tower[i]
    Object.assign(s, { x: p.x, y: p.y + 5, vy: -100, on: null })
    s.checkpoint = Math.floor((i - 1) / SECTION) * SECTION
    let top = 0
    for (let n = 0; n < seconds * 120; n++) {
      s.step(1 / 120)
      top = Math.max(top, s.y - p.y0)
    }
    return { p, top, types: events.map((e) => e.type) }
  }
  expect(stand('bounce', 1).top).toBeGreaterThan(330)
  expect(stand('sink', 3).p.sink).toBe(SINK)
  expect(stand('crumble', 2).p.gone).toBe(true)
  expect(stand('crumble', 4.5).p.gone).toBe(false)
})

test('スクイーズは全種類、上面がほぼ y=0 で、足場の幅に合っている', () => {
  const moods: Mood[] = ['smile', 'happy', 'sleepy', 'wink', 'wow']
  let tri = 0
  for (const c of COURSES) {
    c.items.forEach((item, i) => {
      const k = new Kit()
      item.build(k, moods[i % 5])
      const y = k.top(0, 0).y
      if (!/ドーナツ/.test(item.name)) expect(Math.abs(y), `${item.name} の上面 ${y}`).toBeLessThan(9)
      const g = k.build()
      let half = 0
      g.children.forEach((m) => {
        const geo = (m as unknown as { geometry: import('three').BufferGeometry }).geometry
        geo.computeBoundingBox()
        half = Math.max(half, geo.boundingBox!.max.x)
        tri = Math.max(tri, geo.index!.count / 3)
      })
      expect(half, item.name).toBeGreaterThan(58)
      expect(half, item.name).toBeLessThan(98)
    })
  }
  console.log('最大の三角形数', tri)
})
