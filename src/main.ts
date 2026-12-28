import { registerSW } from 'virtual:pwa-register'
import { COURSES, type Course } from './courses'
import { Game } from './game'
import { Music } from './music'
import { sleep, squish, unlock } from './sound'
import './style.css'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
type Screen = 'title' | 'play' | 'end'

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

function show(next: Screen) {
  screen = next
  document.body.dataset.screen = next
  $('pause').hidden = true
  game.paused = false
  resetInput()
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
$('home').addEventListener('click', () => {
  show('title')
  game.setCourse(course)
})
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
$('stop').addEventListener('click', () => show('end'))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) openPause()
  sleep(document.hidden)
})
$('music').addEventListener('click', () => {
  unlock()
  const on = music.toggle()
  $('music').setAttribute('aria-pressed', String(on))
})

game.onScore = (s) => ($('score').textContent = `${s}点`)
game.onLand = () => music.duck()
game.onZone = (name) => {
  const z = $('zone')
  z.textContent = name
  z.classList.remove('show')
  void z.offsetWidth // アニメーションを最初からやり直す
  z.classList.add('show')
}
game.onGoal = () => setTimeout(() => screen === 'play' && game.sim.done && show('end'), 2600)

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

choose(course)
show('title')
if (import.meta.env.DEV) Object.assign(window, { game })
registerSW({ immediate: true })
