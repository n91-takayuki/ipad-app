import { registerSW } from 'virtual:pwa-register'
import { COURSES, type Course } from './courses'
import { Game } from './game'
import type { Item } from './items'
import { Music } from './music'
import { BOOK, FEEL, openSave, prisoners, PER_STAGE, STAGES, stageCourse, type Entry } from './rescue'
import { sleep, squish, unlock } from './sound'
import './style.css'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
type Screen = 'title' | 'play' | 'end' | 'stages' | 'book' | 'touch' | 'clear'

let game: Game
try {
  game = new Game($<HTMLCanvasElement>('view'))
} catch (e) {
  $('title').innerHTML = '<p class="panel">このブラウザでは3Dを表示できません。iPadOSを最新にして、もう一度ひらいてください。</p>'
  throw e
}
const music = new Music()
let screen: Screen = 'title'
let course = COURSES[0]
const save = openSave()
/** おたすけタワーで遊んでいるステージ。0 はコースモード */
let stage = 0

function show(next: Screen) {
  screen = next
  document.body.dataset.screen = next
  $('pause').hidden = true
  game.paused = false
  game.rest = next === 'book' || next === 'clear'
  $('tapper').hidden = true
  resetInput()
  if (next !== 'touch') game.touch.hide()
  if (next === 'end') {
    $('final').textContent = `${game.sim.score}点`
    $('endTitle').textContent = game.sim.done ? 'ゴール！' : 'おつかれさま！'
    game.showPoke($<HTMLCanvasElement>('poke'))
  } else game.hidePoke()
}

function choose(c: Course) {
  course = c
  if (screen === 'title') game.setCourse(c)
  else game.pokeSeat(c)
  document.querySelectorAll<HTMLButtonElement>('.course').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === c.id)))
}

function play() {
  unlock()
  stage = 0
  music.height = 0
  music.play(course.id)
  game.setCourse(course)
  show('play')
  game.start()
}

const pictures = game.pictures(304, 190)
// コース選択表（はじまりと終わりの両方に置く）
for (const box of document.querySelectorAll('.courses')) {
  for (const c of COURSES) {
    const b = document.createElement('button')
    b.className = 'course'
    b.dataset.id = c.id
    b.type = 'button'
    const cv = document.createElement('canvas')
    const src = pictures[COURSES.indexOf(c)]
    cv.width = src.width
    cv.height = src.height
    cv.getContext('2d')!.drawImage(src, 0, 0)
    b.append(cv, c.name)
    b.addEventListener('click', () => {
      unlock()
      choose(c)
      music.play(c.id)
      squish(c.items[0].sound, 0.8, 0, c.items[0].pitch)
    })
    box.append(b)
  }
}

$('start').addEventListener('click', play)
$('again').addEventListener('click', play)
$('home').addEventListener('click', () => home())
const openPause = () => {
  if (screen !== 'play' || game.sim.done) return
  resetInput()
  game.paused = true
  $('pause').hidden = false
}
$('quit').addEventListener('click', openPause)
$('resume').addEventListener('click', () => {
  unlock()
  $('pause').hidden = true
  game.paused = false
})
$('stop').addEventListener('click', () => (stage ? openStages() : show('end')))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) openPause()
  sleep(document.hidden)
})
$('music').addEventListener('click', () => {
  unlock()
  const on = music.toggle()
  $('music').setAttribute('aria-pressed', String(on))
})

game.onScore = (s) => ($('score').textContent = stage ? `たすけた ${prisoners(stage).filter((e) => save.has(e.id)).length}／${PER_STAGE}` : `${s}点`)
game.onLand = () => music.duck()
game.onZone = (name) => {
  const z = $('zone')
  z.textContent = name
  z.classList.remove('show')
  void z.offsetWidth // アニメーションを最初からやり直す
  z.classList.add('show')
}
game.onGoal = () => {
  const s = stage
  if (s) save.clear(s)
  setTimeout(() => screen === 'play' && stage === s && game.sim.done && (s ? cleared() : show('end')), s ? 1500 : 2600)
}

// 上のメーター
$<HTMLCanvasElement>('mark').getContext('2d')!.drawImage(pictures[COURSES.length], 57, 0, 190, 190, 0, 0, 96, 96)
const METER = 50
setInterval(() => {
  if (screen !== 'play') return
  music.height = game.progress
  $('bar').style.setProperty('--p', String(game.progress))
  $('dist').textContent = `${Math.max(0, Math.round(game.sim.y / METER))}m ／ ${Math.round(game.sim.goalY / METER)}m`
}, 50)

// 左下の丸：指でなぞって移動
const stick = $('stick')
const knob = $('knob')
let stickId: number | null = null
function moveStick(e: PointerEvent) {
  const r = stick.getBoundingClientRect()
  const max = r.width * 0.3
  let x = e.clientX - (r.left + r.width / 2)
  let y = e.clientY - (r.top + r.height / 2)
  const d = Math.hypot(x, y)
  if (d > max) {
    x *= max / d
    y *= max / d
  }
  knob.style.transform = `translate(${x}px, ${y}px)`
  const v = x / (max * 0.8)
  game.sim.dir = Math.abs(v) < 0.15 ? 0 : Math.max(-1, Math.min(1, v))
}
function endStick() {
  stickId = null
  knob.style.transform = ''
  game.sim.dir = 0
}
stick.addEventListener('pointerdown', (e) => {
  if (stickId !== null) return
  stickId = e.pointerId
  stick.setPointerCapture(e.pointerId)
  moveStick(e)
})
stick.addEventListener('pointermove', (e) => e.pointerId === stickId && moveStick(e))
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  stick.addEventListener(t, (e) => e.pointerId === stickId && endStick())
}

// 右下のジャンプボタン
const jump = $('jump')
let jumpId: number | null = null
function endJump() {
  jumpId = null
  jump.classList.remove('down')
  game.sim.releaseJump()
}
jump.addEventListener('pointerdown', (e) => {
  jumpId = e.pointerId
  jump.setPointerCapture(e.pointerId)
  jump.classList.add('down')
  unlock()
  game.sim.pressJump()
})
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  jump.addEventListener(t, (e) => e.pointerId === jumpId && endJump())
}

// PCでのためし用：矢印キーで移動、スペースでジャンプ
const keys = new Set<string>()
const keyDir = () => (game.sim.dir = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')))
addEventListener('keydown', (e) => {
  if (screen !== 'play' || game.paused || e.repeat) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    keys.add(e.key)
    keyDir()
  } else if (e.key === ' ' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!$('tapper').hidden) return game.hitBox()
    game.sim.pressJump()
  }
})
addEventListener('keyup', (e) => {
  if (keys.delete(e.key)) keyDir()
  if (e.key === ' ' || e.key === 'ArrowUp') game.sim.releaseJump()
})
addEventListener('blur', () => resetInput())

function resetInput() {
  keys.clear()
  if (!game.sim) return
  endStick()
  endJump()
}

// iPadの長押しメニューや拡大で、ゲームが止まらないようにする
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault())
for (const el of [stick, jump]) el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })

// ───── おたすけタワー ─────
const button = (cls: string, f: () => void) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = cls
  b.addEventListener('click', () => {
    unlock()
    f()
  })
  return b
}
const text = (tag: string, s: string, cls = '') => {
  const e = document.createElement(tag)
  e.textContent = s
  e.className = cls
  return e
}

function home() {
  stage = 0
  show('title')
  game.setCourse(course)
  $('bookCount').textContent = `${save.count}／${BOOK.length}`
}

function openStages() {
  stage = 0
  show('stages')
  game.setCourse(course)
  $('stageList').replaceChildren(...Array.from({ length: STAGES }, (_, i) => {
    const n = i + 1
    const list = prisoners(n)
    const open = n <= save.cleared + 1
    const b = button('stage', () => playStage(n))
    b.disabled = !open
    b.dataset.season = list[0].course.id
    const got = list.filter((e) => save.has(e.id)).length
    b.append(text('b', String(n)), text('span', open ? list[0].course.name : 'まだだよ'), text('i', '●'.repeat(got) + '○'.repeat(PER_STAGE - got)))
    b.setAttribute('aria-label', open ? `ステージ${n} ${list[0].course.name} ${got}こ助けた` : `ステージ${n} まだ遊べません`)
    return b
  }))
}

function playStage(n: number) {
  unlock()
  stage = n
  const c = stageCourse(n, save)
  music.height = 0
  music.play(c.season!)
  game.setCourse(c)
  show('play')
  game.start()
}

game.onBox = (state, item, left) => {
  const t = $('tapper')
  t.hidden = state === 'done'
  if (state === 'arrive') {
    resetInput()
    $('tapText').textContent = 'タップして はこを あけよう！'
  } else if (state === 'hit') $('tapText').textContent = `あと ${left}回！`
  else if (state === 'free') {
    const e = BOOK.find((b) => b.item === item)!
    save.rescue(e.id)
    game.onScore(0)
    $('tapText').textContent = `${item.name}を たすけた！`
  }
}
$('tapper').addEventListener('pointerdown', () => {
  unlock()
  game.hitBox()
})

function card(e: Entry, pic: HTMLCanvasElement) {
  const f = document.createElement('figure')
  f.append(pic, text('b', e.item.name), text('span', FEEL[e.item.sound]))
  return f
}

function cleared() {
  const n = stage
  show('clear')
  const list = prisoners(n).filter((e) => save.has(e.id))
  $('clearTitle').textContent = `ステージ ${n} クリア！`
  const all = save.count === BOOK.length
  $('clearText').textContent = all ? 'ぜんいん たすけたよ！ ありがとう！' : n < STAGES ? 'つぎのステージから なかまになるよ！' : 'まだ箱にのこっている子がいるよ'
  $('newFriends').replaceChildren(...list.map((e) => card(e, game.snap(e.item, 240, 160))))
  $('nextStage').hidden = n >= STAGES
}
$('nextStage').addEventListener('click', () => playStage(stage + 1))
$('clearList').addEventListener('click', openStages)
$('clearBook').addEventListener('click', () => openBook('stages'))

// ───── ずかん ─────
let bookFrom: 'title' | 'stages' = 'title'
const photos = new Map<string, HTMLCanvasElement>()
let drawing = 0

function openBook(from: typeof bookFrom) {
  bookFrom = from
  stage = 0
  show('book')
  $('bookTotal').textContent = `${save.count}／${BOOK.length}`
  const seasons = [...new Set(BOOK.map((e) => e.course))]
  const waiting: [Entry, HTMLElement][] = []
  $('bookList').replaceChildren(...seasons.flatMap((c) => {
    const grid = document.createElement('div')
    grid.className = 'cards'
    for (const e of BOOK.filter((b) => b.course === c)) {
      const got = save.has(e.id)
      const b = button(got ? 'card' : 'card locked', () => {
        if (got) return openTouch(e)
        b.classList.remove('no')
        void b.offsetWidth
        b.classList.add('no')
        b.querySelector('small')!.textContent = `ステージ${e.stage}で まってるよ`
      })
      const frame = document.createElement('div')
      frame.className = 'photo'
      b.append(frame, text('b', got ? e.item.name : '？？？'), text('small', FEEL[e.item.sound]))
      waiting.push([e, frame])
      grid.append(b)
    }
    return [text('h3', c.name), grid]
  }))
  // 絵は少しずつ作って、画面が止まらないようにする
  const mine = ++drawing
  const next = () => {
    const w = waiting.shift()
    if (!w || mine !== drawing || screen !== 'book') return
    const [e, frame] = w
    const key = e.id + save.has(e.id)
    let p = photos.get(key)
    if (!p) photos.set(key, (p = game.snap(e.item, 240, 160, !save.has(e.id))))
    frame.append(p)
    requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}

let touching = BOOK[0]
function openTouch(e: Entry) {
  touching = e
  show('touch')
  music.play(e.course.id)
  game.touch.show(e.item)
  const item: Item = e.item
  $('touch').style.setProperty('--c', item.color)
  $('touchName').querySelector('h2')!.textContent = item.name
  $('touchName').querySelector('p')!.textContent = FEEL[item.sound]
  showTaps(save.tapsOf(e.id))
}
const showTaps = (n: number) => ($('taps').textContent = `${n}ぷに`)
game.touch.onTap = () => showTaps(save.tap(touching.id))
const turn = (d: number) => {
  unlock()
  save.write()
  const mine = BOOK.filter((e) => save.has(e.id))
  openTouch(mine[(mine.indexOf(touching) + d + mine.length) % mine.length])
}
$('prev').addEventListener('click', () => turn(-1))
$('next').addEventListener('click', () => turn(1))
$('touchBack').addEventListener('click', () => {
  save.write()
  openBook(bookFrom)
})
const pad = $('pad')
pad.addEventListener('pointerdown', (e) => {
  unlock()
  pad.setPointerCapture(e.pointerId)
  game.touch.press(e.pointerId, e.clientX, e.clientY)
})
pad.addEventListener('pointermove', (e) => game.touch.move(e.pointerId, e.clientX, e.clientY))
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(t, (e) => game.touch.release(e.pointerId))
pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })

$('toStages').addEventListener('click', () => {
  unlock()
  music.play(course.id)
  openStages()
})
$('toBook').addEventListener('click', () => {
  unlock()
  openBook('title')
})
$('stagesBook').addEventListener('click', () => openBook('stages'))
$('stages').querySelector('.back')!.addEventListener('click', home)
$('book').querySelector('.back')!.addEventListener('click', () => (bookFrom === 'stages' ? openStages() : home()))
addEventListener('pagehide', () => save.write())

choose(course)
home()
if (import.meta.env.DEV) Object.assign(window, { game, save })
registerSW({ immediate: true })
