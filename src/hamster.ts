import * as THREE from 'three'
import { ball, finish, Kit, puff, tube, type At, type Finish, type Mood } from './kit'

const WHITE = '#fff8ee'
const BROWN = '#8a5433'
const SKIN = '#ffb7ac'

const one = (f: (k: Kit) => void) => {
  const k = new Kit()
  f(k)
  return k.build()
}

/** ハムスターの「ぷに」。足もとが原点、手前が +z、高さおよそ78 */
export class Hamster {
  readonly group = new THREE.Group()
  private squash = new THREE.Group()
  private ears: THREE.Object3D[] = []
  private paws: THREE.Object3D[] = []
  private feet: THREE.Object3D[] = []
  private faces = new Map<Mood, THREE.Object3D>()
  private blink = 2

  constructor() {
    const paint = (p: THREE.Vector3) => {
      // 頭の左右、背中、わき腹が茶色。おでこの真ん中とおなかは白
      const cap = p.y > 50 && Math.abs(p.x) > 5.5 + (66 - p.y) * 0.12 && p.y > 57 - p.z * 0.12
      const back = p.z < -9 && p.y > 13 && Math.abs(p.x) > 4
      const side = p.x > 24 && p.y < 34 && p.y > 9 && p.z < 16
      return cap || back || side ? BROWN : WHITE
    }
    const bodyGeo = () => {
      const g = puff(70, 74, 62, 2.35, 2.15, 96)
      const a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const y = a.getY(i)
        const q = 1 + 0.1 * Math.cos(((y + 16) / 37) * 1.5) - (y > 12 ? (y - 12) * 0.0042 : 0)
        // ほっぺのふくらみ
        const c = Math.exp(-((y - 6) ** 2) / 130) * 0.07
        a.setX(i, a.getX(i) * (q + c))
        a.setZ(i, a.getZ(i) * q)
      }
      g.computeVertexNormals()
      return g
    }
    this.squash.add(one((k) => {
      k.add(bodyGeo(), paint, 'fur', { y: 39 })
      k.add(ball(7), WHITE, 'fur', { y: 16, z: -34 })
    }))
    for (const mood of ['smile', 'happy', 'wow', 'sleepy'] as Mood[]) {
      const g = one((k) => {
        k.body(bodyGeo(), WHITE, 'fur', { y: 39 })
        k.face(46, 1.12, mood, '#3d211b')
        const q = k.front(0, 42.5)
        k.add(ball(3.1, 12), '#f08a8a', 'gloss', { x: 0, y: q.y, z: q.z + 0.6, sy: 0.75, sz: 0.7 })
      })
      // 顔の部品だけ使い、下じきの体はすてる
      const fur = g.children.find((m) => (m as THREE.Mesh).material === finish('fur'))
      if (fur) g.remove(fur)
      this.faces.set(mood, g)
      this.squash.add(g)
    }
    const limb = (list: THREE.Object3D[], g: THREE.BufferGeometry, col: string, f: Finish, x: number, y: number, z: number, at: At = {}) => {
      const o = one((k) => k.add(g, col, f, at))
      o.position.set(x, y, z)
      list.push(o)
      this.squash.add(o)
    }
    for (const s of [-1, 1]) {
      const ear = one((k) => {
        k.add(puff(23, 23, 9, 2.2), BROWN, 'fur', { y: 9 })
        k.add(puff(14, 14, 6, 2.2), SKIN, 'soft', { y: 9, z: 3.2 })
      })
      ear.position.set(s * 23, 66, -3)
      ear.rotation.z = -s * 0.45
      this.ears.push(ear)
      this.squash.add(ear)
      limb(this.paws, puff(10, 13, 9, 2.2), SKIN, 'soft', s * 13, 27, 31)
      limb(this.feet, puff(17, 9, 22, 2.3), SKIN, 'soft', s * 15, 4.5, 14)
    }
    this.group.add(this.squash)
    this.mood('smile')
  }

  mood(m: Mood) {
    this.faces.forEach((f, k) => (f.visible = k === m))
  }

  /** turn: 向き、stretch: のびちぢみ、walk: 歩いた量 */
  pose(o: { turn: number; stretch: number; walk: number; air: boolean; vy: number; dt: number; happy?: boolean; lean?: number }) {
    const { squash } = this
    squash.rotation.y += (o.turn - squash.rotation.y) * (1 - Math.exp(-o.dt * 12))
    squash.rotation.z = (o.lean ?? 0) + (o.air ? 0 : Math.sin(o.walk) * 0.07)
    squash.scale.set(1 - o.stretch * 0.5, 1 + o.stretch, 1 - o.stretch * 0.5)
    const flap = o.air ? Math.max(-0.7, Math.min(0.7, -o.vy / 1100)) : Math.sin(o.walk * 2) * 0.06
    this.ears.forEach((e, i) => (e.rotation.z = (i ? -1 : 1) * (0.45 - flap * 0.5)))
    this.paws.forEach((p, i) => {
      p.position.y = 27 + (o.air ? 13 : Math.sin(o.walk + i * Math.PI) * 2.5)
      p.position.x = (i ? 1 : -1) * (o.air ? 22 : 13)
      p.position.z = o.air ? 27 : 31
    })
    this.feet.forEach((p, i) => {
      const a = Math.sin(o.walk + i * Math.PI)
      p.position.y = 4.5 + (o.air ? -2 : Math.max(0, a) * 6)
      p.position.z = o.air ? 8 : 14 + Math.cos(o.walk + i * Math.PI) * 4
    })
    this.blink -= o.dt
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3
    this.mood(o.happy || this.blink < 0 ? 'happy' : o.air && o.vy < -650 ? 'wow' : 'smile')
  }
}

/** ツンツンする指 */
export function makeFinger() {
  return one((k) => {
    const skin = '#ffd3b5'
    k.add(new THREE.CapsuleGeometry(9.5, 62, 10, 20), skin, 'soft', { x: 40, rz: Math.PI / 2 })
    k.add(puff(56, 48, 44, 2.8), skin, 'soft', { x: 92, y: -13 })
    for (let i = 0; i < 3; i++) k.add(new THREE.CapsuleGeometry(8.6, 17, 8, 16), skin, 'soft', { x: 73 + i * 2, y: -14 - i * 13, z: 9 - i * 2, rz: Math.PI / 2 })
    k.add(new THREE.CapsuleGeometry(8.6, 26, 8, 16), skin, 'soft', { x: 74, y: -4, z: 20, rz: Math.PI / 2 - 0.5 })
    k.add(puff(52, 44, 42, 4), '#ff9dbb', 'fur', { x: 134, y: -13 })
    k.add(tube([[111, 6, 0], [110, -13, 21], [111, -34, 0], [110, -13, -21], [111, 6, 0]], 4), '#ffffff', 'fur')
  })
}
