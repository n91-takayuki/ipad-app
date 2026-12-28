import * as THREE from 'three'
import { Effects, fxTexture } from './effects'
import type { Item } from './items'
import { Kit, pokeDirs, pokes, setFine, type Mood } from './kit'
import { squish } from './sound'

interface Finger { slot: number; x: number; y: number; from: THREE.Vector3; plane: THREE.Plane; dragged: number }

const CRISP = new Set(['pari', 'saku', 'shari', 'koro'])
const SLOW: Record<string, number> = { mochi: 1.1, fuwa: 1.3, puni: 0.55, kyu: 0.4, poyo: 0.28, shuwa: 0.4, poko: 0.35 }

/** 図鑑のスクイーズを大きく出して、指で押したり引っぱったりして遊ぶ */
export class TouchPlay {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(28, 1, 10, 4000)
  on = false
  onTap: () => void = () => {}
  private item!: Item
  private holder = new THREE.Group()
  private model: THREE.Group | null = null
  private faces: { calm: THREE.Group; glad: THREE.Group } | null = null
  private fx = new Effects()
  private fingers = new Map<number, Finger>()
  private depth = [0, 0, 0, 0]
  private down = [false, false, false, false]
  private spin: { id: number; x: number } | null = null
  private yaw = 0
  private yawV = 0
  private pull = new THREE.Vector2()
  private pullTo = new THREE.Vector2()
  private bounce = { s: 0, v: 0 }
  private glad = 0
  private time = 0
  private ray = new THREE.Raycaster()

  constructor(env: THREE.Texture | null) {
    this.scene.environment = env
    this.scene.environmentIntensity = 0.62
    const sun = new THREE.DirectionalLight('#fff4e2', 2.3)
    sun.position.set(-160, 300, 260)
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshBasicMaterial({ map: fxTexture('puff', '#7a4a68'), transparent: true, opacity: 0.32, depthWrite: false }))
    shade.rotation.x = -Math.PI / 2
    shade.position.y = -72
    this.scene.add(sun, new THREE.HemisphereLight('#ffffff', '#ffd9e6', 1.1), shade, this.holder, this.fx.group)
  }

  show(item: Item) {
    this.drop()
    this.item = item
    setFine(1.9)
    const make = (mood: Mood) => {
      const k = new Kit()
      item.build(k, mood)
      return k.build()
    }
    this.faces = { calm: make('smile'), glad: make('happy') }
    setFine(1)
    this.model = new THREE.Group()
    this.model.add(this.faces.calm, this.faces.glad)
    this.holder.add(this.model)
    this.on = true
    this.yaw = this.yawV = this.glad = 0
    this.bounce = { s: 0, v: 5 }
  }

  private drop() {
    this.fingers.clear()
    this.spin = null
    this.fx.clear()
    this.depth.fill(0)
    this.down.fill(false)
    pokes.value.forEach((p) => (p.w = 0))
    this.model?.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    if (this.model) this.holder.remove(this.model)
    this.model = null
  }

  hide() {
    this.on = false
    this.drop()
  }

  resize(aspect: number) {
    const c = this.camera
    c.aspect = aspect
    // たて長でも横長でも、スクイーズが画面におさまる距離
    const d = Math.max(430, 225 / (2 * Math.tan((c.fov / 2) * (Math.PI / 180)) * aspect))
    c.position.set(0, d * 0.26 - 30, d)
    c.lookAt(0, -30, 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }

  private aim(x: number, y: number) {
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera)
    return this.ray
  }

  press(id: number, x: number, y: number) {
    if (!this.faces) return
    const face = this.faces.glad.visible ? this.faces.glad : this.faces.calm
    this.holder.updateMatrixWorld(true)
    const hit = this.aim(x, y).intersectObject(face, true)[0]
    if (!hit) {
      if (!this.spin) this.spin = { id, x }
      return
    }
    const slot = this.down.indexOf(false)
    if (slot < 0) return
    this.down[slot] = true
    this.depth[slot] = Math.min(this.depth[slot], 4)
    // 指の向きに、少し中心へよせて押す
    const dir = this.ray.ray.direction.clone().multiplyScalar(0.75).add(new THREE.Vector3(0, -30, 0).sub(hit.point).normalize().multiplyScalar(0.55)).normalize()
    pokes.value[slot].set(hit.point.x, hit.point.y, hit.point.z, this.depth[slot])
    pokeDirs.value[slot].set(dir.x, dir.y, dir.z, this.crisp ? 22 : 34)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new THREE.Vector3()).negate(), hit.point)
    this.fingers.set(id, { slot, x, y, from: hit.point.clone(), plane, dragged: 0 })
    this.bounce.v += this.crisp ? 1.6 : 3.4
    this.glad = 1.1
    this.play(0.85, hit.point, true)
    this.onTap()
  }

  move(id: number, x: number, y: number) {
    if (this.spin?.id === id) {
      this.yawV = (x - this.spin.x) * 0.6
      this.yaw += (x - this.spin.x) * 0.011
      this.spin.x = x
      return
    }
    const f = this.fingers.get(id)
    if (!f) return
    f.dragged += Math.hypot(x - f.x, y - f.y)
    f.x = x
    f.y = y
    const p = this.aim(x, y).ray.intersectPlane(f.plane, new THREE.Vector3())
    if (!p) return
    const d = p.sub(f.from)
    if (d.length() > 70) d.setLength(70)
    const v = pokes.value[f.slot]
    v.set(f.from.x + d.x * 0.75, f.from.y + d.y * 0.75, f.from.z, v.w)
    this.pullTo.set(d.x, d.y)
    if (f.dragged > 46) {
      f.dragged = 0
      this.glad = 1.1
      this.play(0.32, new THREE.Vector3(v.x, v.y, v.z), false)
    }
  }

  release(id: number) {
    if (this.spin?.id === id) this.spin = null
    const f = this.fingers.get(id)
    if (!f) return
    this.fingers.delete(id)
    this.down[f.slot] = false
    if (!this.fingers.size) this.pullTo.set(0, 0)
    this.bounce.v -= this.crisp ? 0.8 : 2.2
    if (!this.crisp) squish(this.item.sound, 0.2, 0, this.item.pitch * 1.3)
  }

  private get crisp() {
    return CRISP.has(this.item.sound)
  }

  private play(volume: number, at: THREE.Vector3, big: boolean) {
    const { item } = this
    squish(item.sound, volume, Math.max(-0.6, Math.min(0.6, at.x / 110)), item.pitch * (0.92 + Math.random() * 0.18))
    const front = at.clone().add(new THREE.Vector3(0, 4, 20))
    this.fx.burst(front, new THREE.Vector3(0, 0, 1), item.fx, item.color, big ? 7 : 2, big ? 0.5 : 0.35, 0.42)
    if (big) this.fx.word(new THREE.Vector3(at.x * 0.7, 6 + Math.random() * 8, 60), item.sound, '#e4487c', 15)
  }

  update(dt: number) {
    if (!this.model || !this.faces) return
    this.time += dt
    const max = this.crisp ? 9 : 42
    let sum = 0
    this.depth.forEach((d, i) => {
      const rate = this.down[i] ? (this.crisp ? 26 : 11) : 1 / (this.crisp ? 0.07 : (SLOW[this.item.sound] ?? 0.5))
      this.depth[i] = d + ((this.down[i] ? max : 0) - d) * (1 - Math.exp(-dt * rate))
      pokes.value[i].w = this.depth[i] < 0.05 ? 0 : this.depth[i]
      sum += this.depth[i] / max
    })
    this.pull.lerp(this.pullTo, 1 - Math.exp(-dt * (this.fingers.size ? 12 : 4)))
    const b = this.bounce
    for (let i = 0; i < 4; i++) {
      b.v += (-150 * b.s - (this.crisp ? 16 : 8) * b.v) * (dt / 4)
      b.s += b.v * (dt / 4)
    }
    const p = Math.min(1.6, sum) * (this.crisp ? 0.02 : 0.085) + b.s * 0.25
    const soft = this.crisp ? 0.0006 : 0.0026
    const wide = Math.abs(this.pull.x) * soft
    const tall = Math.abs(this.pull.y) * soft
    this.model.scale.set(1 + p + wide - tall * 0.5, 1 + p * 0.55 + tall - wide * 0.5, 1 - p * 1.5)
    // 下をささえに、そっと呼吸するように動く
    this.model.position.y = -60 * (1 - this.model.scale.y) + Math.sin(this.time * 2) * 0.6
    this.model.rotation.z = -this.pull.x * 0.0012
    this.yaw += this.yawV * dt * 0.05
    this.yawV *= Math.exp(-dt * 3)
    this.holder.rotation.y = this.yaw + this.pull.x * 0.0035
    this.holder.rotation.x = -this.pull.y * 0.002
    this.glad = this.fingers.size ? 0.6 : Math.max(0, this.glad - dt)
    this.faces.glad.visible = this.glad > 0
    this.faces.calm.visible = !this.faces.glad.visible
    this.fx.update(dt)
  }
}
