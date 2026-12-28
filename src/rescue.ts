// おたすけタワー：おもちゃ箱のスクイーズを助けて、次のステージからなかまにするモード
import { COURSES, type Course } from './courses'
import type { Item, SoundName } from './items'
import { ZONES, type Plan } from './sim'

export interface Entry {
  id: string
  item: Item
  course: Course
  stage: number // 助けられるステージ。0 は最初からのなかま
}

const SEASONS = ['spring', 'summer', 'halloween', 'christmas', 'newyear']
export const STAGES = 15
export const PER_STAGE = 3

/** 図鑑の全50種類。季節ごとに、最初の1つがはじめからのなかま */
export const BOOK: Entry[] = SEASONS.flatMap((s, si) => {
  const course = COURSES.find((c) => c.id === s)!
  return course.items.map((item, i) => ({ id: `${s}-${i}`, item, course, stage: i ? Math.floor((i - 1) / PER_STAGE) * SEASONS.length + si + 1 : 0 }))
})

export const FEEL: Record<SoundName, string> = {
  puni: 'ぷにぷに', mochi: 'もちもち', pari: 'パリパリ', saku: 'サクサク', shari: 'シャリシャリ', poyo: 'ぽよぽよ',
  fuwa: 'ふわふわ', kyu: 'きゅむきゅむ', shuwa: 'しゅわしゅわ', poko: 'ぽこぽこ', koro: 'ころころ',
}

const PLAN = [[0, 1, 2], [0, 3, 1], [1, 4, 2], [5, 0, 6], [3, 2, 5], [4, 1, 7], [6, 5, 3], [7, 4, 6], [2, 5, 8], [6, 7, 5], [8, 3, 6], [5, 8, 7], [4, 6, 8], [7, 8, 9], [8, 9, 9]]

export function planOf(stage: number): Plan {
  const k = (stage - 1) / (STAGES - 1)
  return { zones: PLAN[stage - 1].map((i) => ZONES[i]), from: 0.5 * k, to: 0.25 + 0.7 * k }
}

export const prisoners = (stage: number) => BOOK.filter((e) => e.stage === stage)

/** そのステージの足場になるなかま。新しく助けた順なので、下のほうから新しいなかまが出てくる */
export const friends = (stage: number) => BOOK.filter((e) => e.stage < stage).sort((a, b) => b.stage - a.stage)

export function stageCourse(stage: number, save: Save): Course {
  const inBox = prisoners(stage)
  // 前のステージで箱をのがしていたら、そのなかまはまだ出てこない
  const items = friends(stage).filter((e) => save.has(e.id)).map((e) => e.item)
  const base = inBox[0].course
  const fresh = stage > 1 ? prisoners(stage - 1).filter((e) => save.has(e.id)).length : 0
  return {
    ...base,
    id: `stage-${stage}-${items.length}`,
    season: base.id,
    name: `ステージ ${stage}`,
    seed: 7000 + stage * 31,
    items,
    plan: { ...planOf(stage), fresh },
    boxes: inBox.map((e) => ({ item: e.item, open: save.has(e.id) })),
  }
}

const KEY = 'punipuni-save-v1'

/** このiPadの中だけに残る記録 */
export class Save {
  private ids: Set<string>
  cleared = 0
  private taps: Record<string, number> = {}

  constructor(private store: Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.ids = new Set(BOOK.filter((e) => !e.stage).map((e) => e.id))
    try {
      const d = JSON.parse(store?.getItem(KEY) ?? '{}')
      const known = new Set(BOOK.map((e) => e.id))
      if (Array.isArray(d.ids)) for (const i of d.ids) if (known.has(i)) this.ids.add(i)
      if (Number.isInteger(d.cleared)) this.cleared = Math.max(0, Math.min(STAGES, d.cleared))
      if (d.taps && typeof d.taps === 'object') for (const [k, v] of Object.entries(d.taps)) if (known.has(k) && Number.isFinite(v)) this.taps[k] = v as number
    } catch {
      // こわれた記録や、保存できない設定のときは、最初から始める
    }
  }

  has(id: string) {
    return this.ids.has(id)
  }

  get count() {
    return this.ids.size
  }

  rescue(id: string) {
    this.ids.add(id)
    this.write()
  }

  clear(stage: number) {
    this.cleared = Math.max(this.cleared, stage)
    this.write()
  }

  tapsOf(id: string) {
    return this.taps[id] ?? 0
  }

  tap(id: string) {
    this.taps[id] = this.tapsOf(id) + 1
    if (this.taps[id] % 5 === 0) this.write()
    return this.taps[id]
  }

  write() {
    try {
      this.store?.setItem(KEY, JSON.stringify({ ids: [...this.ids], cleared: this.cleared, taps: this.taps }))
    } catch {
      // 保存できなくても、遊ぶことはできる
    }
  }
}

export function openSave() {
  try {
    return new Save(localStorage)
  } catch {
    return new Save(null)
  }
}
