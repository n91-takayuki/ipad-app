import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { COURSES, feelsOf, type Course } from './courses'
import { Effects } from './effects'
import { Hamster, makeFinger } from './hamster'
import { cushion, dent, Kit, puff, shapes, type Mood } from './kit'
import { CRUMBLE_TIME, makeTower, RADIUS, RUN_V, SECTION, Sim, ZONES, type SimEvent } from './sim'
import { bounceSound, chime, crumbleSound, fallSound, jumpSound, pokeSound, squish } from './sound'
import { World } from './world'

const STEP = 1 / 120
const MOODS: Mood[] = ['smile', 'happy', 'sleepy', 'wink', 'wow']
const RAINBOW = ['#ff7b8f', '#ffa94f', '#ffd84f', '#6fd08a', '#5cbcf0', '#8e8cf0', '#c78af0']

interface View {
  group: THREE.Group // 足場の位置と向き
  body: THREE.Group // つぶれる部分
  s: number
  v: number
  wings: THREE.Object3D[]
  flag: THREE.Object3D | null
}

export class Game {
  sim!: Sim
  course!: Course
  playing = false
  paused = false
  onScore: (score: number) => void = () => {}
  onZone: (name: string) => void = () => {}
  onGoal: () => void = () => {}
  onLand: () => void = () => {}
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(36, 1, 20, 12000)
  private sun = new THREE.DirectionalLight('#fff4e2', 2.5)
  private world = new World()
  private fx = new Effects()
  private ham = new Hamster()
  private platforms = new THREE.Group()
  private views: View[] = []
  private models = new Map<string, THREE.Group>()
  private built = ''
  private camX = 0
  private camY = 0
  private lead = 0
  private acc = 0
  private last = 0
  private time = 0
  private body = { s: 0, v: 0 }
  private walk = 0
  private press = 0
  private slow = 0
  private ratio = Math.min(2, devicePixelRatio || 1)
  private poke: { scene: THREE.Scene; cam: THREE.PerspectiveCamera; ham: Hamster; finger: THREE.Group; seat: THREE.Group; out: CanvasRenderingContext2D; t: number; s: number; v: number; rounds: number; touched: boolean; on: boolean } | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    const r = this.renderer
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.toneMapping = THREE.NeutralToneMapping
    r.toneMappingExposure = 1.02
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.05).texture
    this.scene.environment = env
    this.scene.environmentIntensity = 0.55
    this.scene.fog = new THREE.Fog('#ffffff', 1700, 4200)
    const s = this.sun
    s.castShadow = true
    s.shadow.mapSize.set(1024, 1024)
    Object.assign(s.shadow.camera, { left: -560, right: 560, top: 560, bottom: -560, near: 100, far: 2400 })
    s.shadow.bias = -0.0008
    s.shadow.normalBias = 3
    s.shadow.radius = 4
    this.scene.add(this.world.group, this.platforms, this.fx.group, this.ham.group, s, s.target, new THREE.HemisphereLight('#ffffff', '#ffd9e6', 1.05))
    this.ham.group.traverse((o) => (o.castShadow = true))
    this.resize()
    addEventListener('resize', () => this.resize())
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.frame(dt)
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  /** 選択ボタンと、メーターのハムスターの小さな絵 */
  pictures(w: number, h: number) {
    const { renderer: r } = this
    const scene = new THREE.Scene()
    scene.environment = this.scene.environment
    scene.environmentIntensity = 0.6
    const light = new THREE.DirectionalLight('#fff4e2', 2.4)
    light.position.set(-120, 260, 240)
    scene.add(light, new THREE.HemisphereLight('#ffffff', '#ffd9e6', 1.1))
    const cam = new THREE.PerspectiveCamera(15.5, w / h, 10, 2000)
    cam.position.set(0, 150, 540)
    cam.lookAt(0, -26, 0)
    r.setPixelRatio(1)
    r.setSize(w, h, false)
    r.setClearColor('#000000', 0)
    const face = new Hamster()
    face.group.scale.setScalar(1.6)
    face.group.position.y = -88
    const out = [...COURSES.map((c) => this.model(c, 0, 'smile')), face.group].map((m) => {
      scene.add(m)
      r.render(scene, cam)
      scene.remove(m)
      const v = document.createElement('canvas')
      v.width = w
      v.height = h
      v.getContext('2d')!.drawImage(r.domElement, 0, 0)
      return v
    })
    this.resize()
    return out
  }

  private model(c: Course, kind: number, mood: Mood) {
    const key = `${c.id}/${kind}/${mood}`
    let m = this.models.get(key)
    if (!m) {
      const k = new Kit()
      c.items[kind].build(k, mood)
      this.models.set(key, (m = k.build()))
    }
    return m.clone()
  }

  setCourse(course: Course) {
    this.course = course
    const tower = makeTower(course.seed, feelsOf(course))
    this.sim = new Sim(tower, (e) => this.handle(e))
    this.fx.clear()
    this.playing = false
    this.camX = 0
    this.camY = 40
    this.lead = 0
    this.press = 0
    if (this.built === course.id) {
      for (const v of this.views) Object.assign(v, { s: 0, v: 0 })
      return
    }
    // 前のコースの形をすてて、メモリーがふえないようにする
    for (const [key, g] of this.models) {
      if (key.startsWith(course.id)) continue
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
      this.models.delete(key)
    }
    this.built = course.id
    this.world.build(course, tower)
    this.platforms.clear()
    this.views = tower.map((p, i) => {
      const group = new THREE.Group()
      const body = new THREE.Group()
      const view: View = { group, body, s: 0, v: 0, wings: [], flag: null }
      this.platforms.add(group)
      if (!i) return view
      // 種類ごとに3つの表情。しずむ物はねむそう、くずれる物はびっくり
      const mood = p.trick === 'sink' ? 'sleepy' : p.trick === 'crumble' ? 'wow' : MOODS[[0, 1, 3][p.look % 3]]
      const m = this.model(course, p.kind, mood)
      const u = p.w / 140
      m.scale.setScalar(u)
      m.position.y = 60 * u
      m.rotation.y = p.trick === 'none' && !p.check ? ((p.look % 7) - 3) * 0.045 : 0
      body.add(m)
      body.position.y = -60 * u
      group.add(body)
      if (p.trick === 'move') for (const s of [-1, 1]) view.wings.push(this.wing(group, s, p.w))
      if (p.trick === 'bounce') this.spring(group, u)
      if (p.check) view.flag = this.flag(group, p.w, i === tower.length - 1)
      return view
    })
  }

  private wing(to: THREE.Group, s: number, w: number) {
    const k = new Kit()
    for (const [x, y, q] of [[20, 10, 1], [15, 0, 0.8], [10, -9, 0.6]]) k.add(puff(46 * q, 17 * q, 9, 2.2), '#ffffff', 'fur', { x: s * x, y, rz: s * 0.35 })
    const g = k.build()
    g.position.set(s * (w / 2 - 4), -24, -6)
    to.add(g)
    return g
  }

  private spring(to: THREE.Group, u: number) {
    const k = new Kit()
    for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(34 - i * 5, 6.5, 12, 36), ['#ff8fb0', '#ffd45c', '#7fd3f5'][i], 'gloss', { y: -i * 12, rx: Math.PI / 2 })
    const g = k.build()
    g.position.y = -68 * u
    to.add(g)
  }

  private flag(to: THREE.Group, w: number, goal: boolean) {
    const k = new Kit()
    if (goal) {
      const n = 22
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI
        k.add(puff(34, 34, 30, 2.1), RAINBOW[i % 7], 'gloss', { x: Math.cos(a) * 128, y: Math.sin(a) * 160, z: -34 })
      }
      k.add(cushion(shapes.star(44), 26, 10), '#ffe05c', 'gloss', { y: 196, z: -34, rx: Math.PI / 2 })
      const g = k.build()
      to.add(g)
      return null
    }
    k.add(new THREE.CapsuleGeometry(3.5, 92, 6, 12), '#ffffff', 'gloss', { y: 40 })
    k.add(puff(13, 13, 13), '#ffd64f', 'gloss', { y: 92 })
    const cloth = new Kit()
    cloth.add(cushion(shapes.heart(27), 13, 5), '#ffffff', 'soft', { x: 28, rx: Math.PI / 2 })
    const pole = k.build()
    const c = cloth.build()
    ;(c.children[0] as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ color: '#b9b3c6', roughness: 0.5, clearcoat: 0.3 })
    c.position.y = 70
    pole.add(c)
    pole.position.set(w / 2 - 34, 0, -34)
    to.add(pole)
    return c
  }

  start() {
    this.setCourse(this.course)
    this.playing = true
    this.paused = false
    this.onScore(0)
    this.onZone(ZONES[0].name)
  }

  /** 0〜1 */
  get progress() {
    return Math.max(0, Math.min(1, this.sim.y / this.sim.goalY))
  }

  private resize() {
    const w = innerWidth
    const h = innerHeight
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** タワーのまわりの長さと高さを、立体の位置にする */
  private spot(x: number, y: number, r = RADIUS) {
    const a = x / RADIUS
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
  }

  private handle(e: SimEvent) {
    const s = this.sim
    const at = this.spot(s.x, s.y)
    const out = this.spot(s.x, 0, 1)
    if (e.type === 'jump') {
      this.body.v = 4
      jumpSound()
    } else if (e.type === 'land') {
      const power = Math.min(1, e.speed / 800)
      this.body.v = -5.5 * power
      this.press = 6 + 20 * power
      this.onLand()
      if (!e.index) return
      const p = s.tower[e.index]
      const item = this.course.items[p.kind]
      this.views[e.index].v += 3.2 + 4.5 * power
      // 登るほど少しずつ音が高くなり、同じ種類でも聞こえ方が変わる
      squish(item.sound, 0.5 + 0.5 * power, 0, item.pitch * (0.92 + 0.2 * (e.index / s.tower.length)))
      this.fx.ring(at.clone().setY(s.y + 3), item.color, p.w * 0.62)
      this.fx.burst(at, out, item.fx, item.color, 6 + Math.round(7 * power), 0.8 + power * 0.35)
      this.fx.word(at.clone().addScaledVector(out, 60).setY(s.y + 104), item.sound, '#e4487c')
    } else if (e.type === 'bounce') {
      this.body.v = 7
      bounceSound()
      RAINBOW.slice(0, 4).forEach((c, i) => this.fx.ring(at.clone().setY(s.y + i * 14), c, 70 - i * 10))
    } else if (e.type === 'step') {
      if (!e.index) return
      const item = this.course.items[s.tower[e.index].kind]
      this.views[e.index].v += 1.2
      this.press = Math.max(this.press, 13)
      squish(item.sound, 0.18, 0, item.pitch * 1.1)
    } else if (e.type === 'crumble') {
      const p = s.tower[e.index]
      crumbleSound()
      this.fx.burst(this.spot(p.x, p.y - 20), this.spot(p.x, 0, 1), ['crumb', 'puff'], this.course.items[p.kind].color, 18, 1.1)
    } else if (e.type === 'check') {
      chime(e.goal)
      this.fx.text(at.clone().setY(s.y + 150), '+10', '#ff8a2a', 50, 1.5)
      this.fx.burst(at.clone().setY(s.y + 40), out, ['star', 'confetti', 'heart'], '#ffd64f', 22, 1.5)
      this.onScore(s.score)
      if (e.goal) this.onGoal()
      else this.onZone(ZONES[e.index / SECTION].name)
    } else {
      fallSound()
      this.body.v = -4
    }
  }

  private frame(dt: number) {
    if (!this.course) return
    this.watchSpeed(dt)
    if (!this.paused) {
      this.time += dt
      this.acc += dt
      while (this.acc >= STEP) {
        this.acc -= STEP
        this.tick()
      }
      this.fx.update(dt)
      this.place(dt)
    }
    if (this.poke?.on) this.pokeFrame(dt)
    this.renderer.render(this.scene, this.camera)
  }

  /** 動きが重いときは、画面のこまかさを少し下げてなめらかさを保つ */
  private watchSpeed(dt: number) {
    if (!this.playing || document.hidden) return
    this.slow = this.slow * 0.97 + (dt > 0.024 ? 0.03 : 0)
    if (this.slow > 0.7 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.25)
      this.slow = 0
      this.resize()
    }
  }

  private tick() {
    const { sim } = this
    if (this.playing && !sim.done) {
      sim.step(STEP)
      if (sim.on !== null) this.walk += Math.abs(sim.vx) * STEP * 0.085
    }
    const on = this.playing ? sim.on : null
    this.views.forEach((v, i) => {
      if (!i) return
      const here = i === on
      const crisp = feelIs(this.course, sim.tower[i].kind)
      // やわらかい物は、おりた後にゆっくりふくらむ
      const rest = here ? (crisp ? 0.05 : 0.17) : 0
      const back = !here && v.s > 0.02 && v.v < 0.2 && !crisp
      v.v += (-(back ? 34 : 190) * (v.s - rest) - (back ? 9 : 13) * v.v) * STEP
      v.s += v.v * STEP * (crisp ? 0.5 : 1)
    })
    this.body.v += (-260 * this.body.s - 16 * this.body.v) * STEP
    this.body.s += this.body.v * STEP
    const hold = on ? 9 : 0
    this.press += (hold - this.press) * (1 - Math.exp(-STEP * (on === null ? 20 : 7)))
  }

  private place(dt: number) {
    const { sim, camera } = this
    const t = this.time
    const home = this.playing ? sim.x : t * 46
    const homeY = this.playing ? sim.y : 420 + Math.sin(t * 0.22) * 160
    this.lead += ((this.playing ? sim.dir * 60 : 0) - this.lead) * (1 - Math.exp(-dt * 2.2))
    this.camX += (home + this.lead - this.camX) * (1 - Math.exp(-dt * 7))
    this.camY += (homeY - this.camY) * (1 - Math.exp(-dt * (sim.vy < -500 ? 10 : 5.5)))
    // たて長の画面では少し引いて、左右の足場が見えるようにする
    const far = camera.aspect < 1 ? 1080 + (1 - camera.aspect) * 1750 : 1080
    camera.position.copy(this.spot(this.camX, this.camY + 360, RADIUS + far))
    const low = camera.aspect < 1 ? 60 : 0
    camera.lookAt(this.spot(this.camX, this.camY + 30 - low, RADIUS * 0.75))
    const fog = this.scene.fog as THREE.Fog
    fog.near = far + 1500
    fog.far = far + 6500

    this.views.forEach((v, i) => {
      if (!i) return
      const p = sim.tower[i]
      v.group.visible = !p.gone && Math.abs(p.y - this.camY) < 1050
      if (!v.group.visible) return
      const a = p.x / RADIUS
      const shake = p.trick === 'crumble' && p.timer > 0 ? Math.sin(t * 60) * 2.6 * Math.min(1, p.timer / CRUMBLE_TIME) : 0
      v.group.position.set(Math.sin(a) * RADIUS, p.y, Math.cos(a) * RADIUS)
      v.group.rotation.set(0, a, shake * 0.012)
      const idle = p.trick === 'bounce' ? Math.sin(t * 5 + i) * 0.045 : Math.sin(t * 2 + i * 1.7) * 0.009
      const s = Math.max(-0.28, Math.min(0.5, v.s + idle))
      v.body.scale.set(1 + s * 0.42, 1 - s, 1 + s * 0.42)
      v.wings.forEach((w, n) => (w.rotation.z = (n ? 1 : -1) * Math.sin(t * 9) * 0.45))
      if (v.flag) {
        v.flag.rotation.y = Math.sin(t * 2.4 + i) * 0.35
        ;((v.flag.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial).color.set(i <= sim.checkpoint ? '#ff5f8a' : '#b9b3c6')
      }
    })

    // ハムスター。のっている物のつぶれに合わせて上下する
    this.ham.group.visible = this.playing
    let y = sim.y
    if (sim.on) {
      const u = sim.tower[sim.on].w / 140
      y -= 60 * u * Math.max(-0.1, this.views[sim.on].s) + this.press * 0.8
    }
    const air = sim.on === null
    const a = sim.x / RADIUS
    this.ham.group.position.set(Math.sin(a) * RADIUS, y, Math.cos(a) * RADIUS)
    this.ham.group.rotation.y = a
    this.ham.pose({
      turn: sim.done ? 0 : Math.max(-1, Math.min(1, sim.vx / RUN_V)) * 0.95,
      stretch: Math.max(-0.34, Math.min(0.26, this.body.s + (air ? Math.min(0.1, Math.abs(sim.vy) / 9000) : 0))) + (sim.done ? Math.abs(Math.sin(t * 7)) * 0.08 : Math.sin(t * 2.6) * 0.008),
      walk: this.walk, air, vy: sim.vy, dt, happy: sim.done, lean: -sim.vx * 0.00022,
    })
    if (sim.on) dent.value.set(Math.sin(a) * RADIUS, sim.y - 60 * (sim.tower[sim.on].w / 140) * Math.max(0, this.views[sim.on].s), Math.cos(a) * RADIUS, this.press)
    else dent.value.w = 0

    const c = this.camX / RADIUS
    this.sun.target.position.copy(this.spot(this.camX, this.camY, RADIUS))
    this.sun.position.set(Math.sin(c - 0.42) * 900, this.camY + 1050, Math.cos(c - 0.42) * 900)
    const prog = this.camY / sim.goalY
    this.world.update(this.camY, prog, t, dt)
    fog.color.set(this.course.sky[Math.min(this.course.sky.length - 1, Math.round(prog * (this.course.sky.length - 1)))]?.[1] ?? '#ffffff')
  }

  /** 終わりの画面：指でツンツン */
  showPoke(canvas: HTMLCanvasElement) {
    if (!this.poke) {
      const scene = new THREE.Scene()
      scene.environment = this.scene.environment
      scene.environmentIntensity = 0.6
      const light = new THREE.DirectionalLight('#fff4e2', 2.4)
      light.position.set(-160, 320, 300)
      scene.add(light, new THREE.HemisphereLight('#ffffff', '#ffd9e6', 1.1))
      const ham = new Hamster()
      const finger = makeFinger()
      const seat = new THREE.Group()
      scene.add(ham.group, finger, seat)
      const cam = new THREE.PerspectiveCamera(20, 640 / 340, 10, 3000)
      cam.position.set(24, 110, 640)
      cam.lookAt(24, 2, 0)
      canvas.width = 640
      canvas.height = 340
      this.poke = { scene, cam, ham, finger, seat, out: canvas.getContext('2d')!, t: 0, s: 0, v: 0, rounds: 0, touched: false, on: false }
      canvas.addEventListener('pointerdown', () => {
        this.poke!.touched = true
        this.poke!.t = 0.3
      })
    }
    this.pokeSeat()
    Object.assign(this.poke, { t: 0, rounds: 0, on: true })
  }

  pokeSeat(course = this.course) {
    if (!this.poke) return
    this.poke.seat.clear()
    const k = new Kit()
    course.items[0].build(k, 'happy')
    this.poke.seat.add(k.build())
  }

  hidePoke() {
    if (this.poke) this.poke.on = false
  }

  private pokeFrame(dt: number) {
    const p = this.poke!
    const before = p.t
    p.t += dt
    for (const hit of [0.4, 0.85]) {
      if (before < hit && p.t >= hit) {
        p.v = 7
        if (p.touched || p.rounds < 2) pokeSound()
      }
    }
    if (p.t > 2.4) {
      p.t = 0
      p.rounds++
      p.touched = false
    }
    for (let i = 0; i < 4; i++) {
      p.v += (-230 * p.s - 9 * p.v) * (dt / 4)
      p.s += p.v * (dt / 4)
    }
    const near = Math.max(0, 1 - Math.abs(p.t - 0.4) / 0.2, 1 - Math.abs(p.t - 0.85) / 0.2)
    p.finger.position.set(76 - near * 38, 40, 26)
    p.finger.rotation.set(0, -0.12, 0.1)
    p.ham.pose({ turn: 0.35 - p.s * 0.6, stretch: -p.s * 0.22, walk: 0, air: false, vy: 0, dt, happy: p.s > 0.07 || near > 0.6, lean: p.s * 0.42 })
    const r = this.renderer
    const dentY = dent.value.w
    dent.value.w = 0
    // 画面のすみに描いてから、小さい画面へうつす（そのあと全体を描きなおす）
    const q = 1 / this.ratio
    r.setViewport(0, 0, 640 * q, 340 * q)
    r.setScissor(0, 0, 640 * q, 340 * q)
    r.setScissorTest(true)
    r.setClearColor('#000000', 0)
    r.clear()
    r.render(p.scene, p.cam)
    p.out.clearRect(0, 0, 640, 340)
    const el = r.domElement
    p.out.drawImage(el, 0, el.height - 340, 640, 340, 0, 0, 640, 340)
    r.setScissorTest(false)
    dent.value.w = dentY
    r.setViewport(0, 0, innerWidth, innerHeight)
  }
}

const crispCache = new Map<string, boolean[]>()
function feelIs(c: Course, kind: number) {
  let f = crispCache.get(c.id)
  if (!f) crispCache.set(c.id, (f = feelsOf(c).map((x) => x === 'crisp')))
  return f[kind]
}
