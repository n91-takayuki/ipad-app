import * as THREE from 'three'
import type { Course } from './courses'
import { fxTexture } from './effects'
import { ball, Kit, puff } from './kit'
import { rng, SECTION, type Platform } from './sim'

export const TOWER_R = 262
const PATTERNS = 5

/** タワーのかべ。れんが・しま・水玉・ワッフル・うろこ */
function wall(pattern: number, night: boolean) {
  const v = document.createElement('canvas')
  v.width = v.height = 512
  const c = v.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = 'rgba(255,120,160,.17)'
  c.strokeStyle = 'rgba(200,90,130,.18)'
  c.lineWidth = 6
  if (pattern === 0) for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { c.beginPath(); c.roundRect(x * 128 + (y % 2) * 64 + 5, y * 64 + 5, 118, 54, 14); c.stroke(); if ((x * 3 + y * 5) % 4 === 0) c.fill() }
  if (pattern === 1) for (let x = 0; x < 8; x += 2) c.fillRect(x * 64, 0, 64, 512)
  if (pattern === 2) for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(x * 128 + (y % 2) * 64 + 32, y * 64 + 32, 17, 0, 7); c.fill() }
  if (pattern === 3) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.roundRect(x * 64 + 8, y * 64 + 8, 48, 48, 10); c.fill() }
  if (pattern === 4) for (let y = 0; y <= 8; y++) for (let x = 0; x <= 4; x++) { c.beginPath(); c.arc(x * 128 + (y % 2) * 64, y * 64, 60, 0, Math.PI); c.stroke() }
  // 丸い窓
  c.save()
  c.translate(256, 256)
  c.beginPath()
  c.roundRect(-64, -96, 128, 184, [64, 64, 18, 18])
  c.fillStyle = '#ffffff'
  c.fill()
  c.beginPath()
  c.roundRect(-49, -81, 98, 154, [49, 49, 10, 10])
  const g = c.createLinearGradient(0, -80, 0, 74)
  g.addColorStop(0, night ? '#ffd46e' : '#a9dcf7')
  g.addColorStop(1, night ? '#fff0b8' : '#e9f8ff')
  c.fillStyle = g
  c.fill()
  c.fillStyle = '#ffffff'
  c.fillRect(-5, -80, 10, 154)
  c.fillRect(-48, -16, 96, 10)
  c.beginPath()
  c.roundRect(-76, 74, 152, 26, 13)
  c.fill()
  c.restore()
  const t = new THREE.CanvasTexture(v)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

/** タワー、空、地面、うかぶ飾り、ふってくるもの */
export class World {
  readonly group = new THREE.Group()
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private falling: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  private stage = new THREE.Group()
  private clouds: THREE.InstancedMesh | null = null
  private props: { mesh: THREE.InstancedMesh; seat: { a: number; r: number; y: number; s: number }[] }[] = []
  private course!: Course
  private a = new THREE.Color()
  private b = new THREE.Color()

  constructor() {
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(9000, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
        vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 p;uniform vec3 top;uniform vec3 low;void main(){gl_FragColor=vec4(mix(low,top,smoothstep(-.42,.2,p.y)),1.);\n#include <colorspace_fragment>\n}',
      }),
    )
    this.sky.renderOrder = -1
    const n = 170
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283
      const r = 420 + Math.random() * 620
      pos.set([Math.sin(a) * r, Math.random() * 1700, Math.cos(a) * r], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.falling = new THREE.Points(g, new THREE.PointsMaterial({ size: 26, toneMapped: false, transparent: true, depthWrite: false, opacity: 0.9 }))
    this.falling.frustumCulled = false
    this.group.add(this.sky, this.stage, this.falling)
  }

  build(course: Course, tower: Platform[]) {
    this.course = course
    this.stage.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = m.material as THREE.MeshStandardMaterial | undefined
      if (mat?.userData.own) {
        mat.map?.dispose()
        mat.dispose()
      }
    })
    this.stage.clear()
    this.props = []
    this.falling.material.map = fxTexture(course.falling, course.fallColor)
    this.falling.material.needsUpdate = true
    const season = course.season ?? course.id
    const night = season === 'christmas' || season === 'halloween'
    const sections = (tower.length - 1) / SECTION
    const r = rng(course.seed + 5)

    // 区間ごとに色ともようが変わるタワー
    const walls = Array.from({ length: PATTERNS }, (_, i) => wall(i, night))
    const trim = new THREE.MeshPhysicalMaterial({ color: course.trim, roughness: 0.35, clearcoat: 0.4 })
    trim.userData.own = true
    for (let s = 0; s < sections; s++) {
      const y0 = s ? tower[s * SECTION].y0 : 0
      const y1 = tower[(s + 1) * SECTION].y0
      const h = y1 - y0
      const map = walls[(s + course.seed) % PATTERNS].clone()
      map.repeat.set(5, Math.round(h / 330))
      const mat = new THREE.MeshStandardMaterial({ color: course.tower[s % course.tower.length], map, roughness: 0.75 })
      mat.userData.own = true
      const body = new THREE.Mesh(new THREE.CylinderGeometry(TOWER_R, TOWER_R, h, 72, 1, true), mat)
      body.position.y = y0 + h / 2
      body.receiveShadow = true
      const rim = new THREE.Mesh(new THREE.TorusGeometry(TOWER_R + 2, 15, 14, 96), trim)
      rim.rotation.x = Math.PI / 2
      rim.position.y = y1 - 60
      rim.receiveShadow = true
      this.stage.add(body, rim)
      // クリームのしずく
      const drips = new Kit()
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2
        drips.add(puff(38, 34 + r() * 46, 20, 2.3, 2, 12), course.trim, 'cream', { x: Math.sin(a) * TOWER_R, z: Math.cos(a) * TOWER_R, y: y1 - 72, ry: a })
      }
      this.stage.add(...drips.build().children)
    }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(TOWER_R + 18, TOWER_R + 18, 30, 72), trim)
    roof.position.y = tower[tower.length - 1].y0 - 60
    this.stage.add(roof)

    // 地面と、まわりの木など
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1900, 140, 72), new THREE.MeshStandardMaterial({ color: course.ground, roughness: 0.9 }))
    ground.material.userData.own = true
    ground.position.y = -70
    ground.receiveShadow = true
    this.stage.add(ground)
    this.scatter((k) => course.tree(k), 22, (i) => ({ a: (i / 22) * 6.283 + r() * 0.2, r: 560 + r() * 330, y: 0, s: 0.42 + r() * 0.14 }))
    this.scatter((k) => {
      for (let i = 0; i < 5; i++) k.add(puff(90, 50, 80, 2.2, 2.2, 16), course.ground, 'fur', { x: i * 60 - 120, y: 0, z: (i % 2) * 40 })
    }, 16, () => ({ a: r() * 6.283, r: 520 + r() * 700, y: 0, s: 0.6 + r() * 0.7 }))

    const top = tower[tower.length - 1].y0 + 500
    const cloud = this.scatter((k) => {
      for (const [x, y, z, q] of [[0, 0, 0, 62], [-60, -10, 6, 44], [62, -10, -6, 48], [24, 22, 0, 44], [-28, 16, 4, 40], [104, -18, 0, 28], [-100, -18, 0, 28]]) k.add(ball(q, 12), '#ffffff', 'fur', { x, y, z, sy: 0.72 })
    }, 44, (i) => ({ a: r() * 6.283, r: 1900 + r() * 1500, y: 100 + (i / 44) * top, s: 1.4 + r() * 1.8 }))
    this.clouds = cloud[0]
    const seat = Array.from({ length: 46 }, (_, i) => ({ a: r() * 6.283, r: 1650 + r() * 700, y: 160 + (i / 46) * top, s: 1.3 + r() * 1.1 }))
    for (const mesh of this.scatter((k) => course.prop(k), 46, (i) => seat[i])) this.props.push({ mesh, seat })
  }

  private scatter(make: (k: Kit) => void, n: number, seat: (i: number) => { a: number; r: number; y: number; s: number }) {
    const k = new Kit()
    make(k)
    const seats = Array.from({ length: n }, (_, i) => seat(i))
    return k.build().children.map((c) => {
      const src = c as THREE.Mesh
      const m = new THREE.InstancedMesh(src.geometry, src.material, n)
      const o = new THREE.Object3D()
      seats.forEach((s, i) => {
        o.position.set(Math.sin(s.a) * s.r, s.y, Math.cos(s.a) * s.r)
        o.rotation.set(0, s.a, 0)
        o.scale.setScalar(s.s)
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      })
      m.frustumCulled = false
      this.stage.add(m)
      return m
    })
  }

  update(y: number, progress: number, time: number, dt: number) {
    const n = this.course.sky.length - 1
    const p = Math.min(0.9999, Math.max(0, progress)) * n
    const i = Math.floor(p)
    const mix = (k: 0 | 1, to: THREE.Color) => to.copy(this.a.set(this.course.sky[i][k]).lerp(this.b.set(this.course.sky[i + 1][k]), p - i))
    mix(0, this.sky.material.uniforms.top.value)
    mix(1, this.sky.material.uniforms.low.value)
    this.sky.position.y = y
    if (this.clouds) this.clouds.rotation.y = time * 0.008

    const a = this.falling.geometry.attributes.position
    const up = this.course.falling === 'bubble'
    for (let j = 0; j < a.count; j++) {
      let q = a.getY(j) + (up ? 1 : -1) * (38 + (j % 7) * 9) * dt
      const base = y - 800
      if (q < base) q += 1700 * Math.ceil((base - q) / 1700)
      if (q > base + 1700) q -= 1700 * Math.ceil((q - base - 1700) / 1700)
      a.setY(j, q)
      a.setX(j, a.getX(j) + Math.sin(time * 0.9 + j) * 14 * dt)
    }
    a.needsUpdate = true

    const o = new THREE.Object3D()
    for (const { mesh, seat } of this.props) {
      seat.forEach((s, j) => {
        if (Math.abs(s.y - y) > 1300) return
        o.position.set(Math.sin(s.a) * s.r, s.y + Math.sin(time * 0.9 + j) * 16, Math.cos(s.a) * s.r)
        o.rotation.set(0, s.a + Math.sin(time * 0.6 + j * 2) * 0.5, Math.sin(time * 0.8 + j) * 0.16)
        o.scale.setScalar(s.s)
        o.updateMatrix()
        mesh.setMatrixAt(j, o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
