import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** soft: しっとり / cream: なめらか / baked: 焼き菓子 / gloss: つやつや / jelly: すきとおる / fur: ふわふわ */
export type Finish = 'soft' | 'cream' | 'baked' | 'gloss' | 'jelly' | 'fur'
export type Paint = string | ((p: THREE.Vector3, n: THREE.Vector3) => string)
export type Mood = 'smile' | 'happy' | 'sleepy' | 'wink' | 'wow'
export interface At { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number }

const INK = '#4b2a26'
const V = THREE.Vector3

/** 足もとのへこみ。すべてのスクイーズの材質で共有する (x, y, z, 深さ) */
export const dent = { value: new THREE.Vector4(0, -1e6, 0, 0) }

/** 図鑑で指を押しこんだ所。(x, y, z, 深さ) と、押す向き・広さ */
export const pokes = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }
export const pokeDirs = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1, 36)) }

let fine = 1
/** 大きく見せるときは、面を細かくする */
export function setFine(n: number) {
  fine = n
}

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`

function material(f: Finish): THREE.MeshPhysicalMaterial {
  const o: Record<Finish, THREE.MeshPhysicalMaterialParameters> = {
    soft: { roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.45 },
    cream: { roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.35 },
    baked: { roughness: 0.86 },
    gloss: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 },
    jelly: { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.6 },
    fur: { roughness: 0.95 },
  }
  // しみこむ光のように、ふちを明るくする強さ
  const glow = { soft: 0.3, cream: 0.22, baked: 0.12, gloss: 0.12, jelly: 0.5, fur: 0.42 }[f]
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o[f] })
  m.onBeforeCompile = (s) => {
    s.uniforms.uDent = dent
    s.uniforms.uPoke = pokes
    s.uniforms.uPokeDir = pokeDirs
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uDent;uniform vec4 uPoke[4];uniform vec4 uPokeDir[4];varying vec3 vObj;varying float vDent;')
      .replace('#include <project_vertex>', `
vObj = position;
vDent = 0.;
vec4 dw = vec4(transformed, 1.);
#ifdef USE_INSTANCING
dw = instanceMatrix * dw;
#endif
dw = modelMatrix * dw;
vec2 away = dw.xz - uDent.xz;
float dk = uDent.w * exp(-dot(away, away) / 1500.) * smoothstep(70., 0., uDent.y - dw.y) * step(dw.y - uDent.y, 26.);
dw.y -= dk;
dw.xz += away * dk * .012;
if (uPoke[0].w + uPoke[1].w + uPoke[2].w + uPoke[3].w > .01) {
  vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
  for (int i = 0; i < 4; i++) {
    vec3 q = dw.xyz - uPoke[i].xyz;
    float r2 = uPokeDir[i].w * uPokeDir[i].w;
    float d2 = dot(q, q);
    // 押した所はへこみ、まわりは少しもり上がる
    float hole = uPoke[i].w * exp(-d2 / r2);
    float rise = uPoke[i].w * .34 * exp(-d2 / (r2 * 3.2));
    dw.xyz += uPokeDir[i].xyz * (hole * 1.2 - rise);
    wn = normalize(wn + 2. * q * (hole * 1.2 / r2 - rise / (r2 * 3.2)) * dot(wn, uPokeDir[i].xyz) * 1.35);
    vDent += hole / 42.;
  }
  vNormal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
}
vec4 mvPosition = viewMatrix * dw;
gl_Position = projectionMatrix * mvPosition;`)
    let bump = ''
    let tint = ''
    if (f === 'baked') {
      tint = 'float bn=n3(vObj*.16)*.6+n3(vObj*.5)*.4;diffuseColor.rgb*=mix(.8,1.14,bn);'
      bump = 'vec3 bp=vObj*.42;normal=normalize(normal+(vec3(n3(bp),n3(bp+9.),n3(bp+21.))-.5)*.5);'
    } else if (f === 'fur') {
      tint = 'diffuseColor.rgb*=mix(.93,1.05,n3(vObj*vec3(1.6,.5,1.6)));'
      bump = 'vec3 bp=vObj*vec3(1.5,.55,1.5);normal=normalize(normal+(vec3(n3(bp),n3(bp+9.),n3(bp+21.))-.5)*.42);'
    } else if (f === 'soft') {
      bump = 'vec3 bp=vObj*.9;normal=normalize(normal+(vec3(n3(bp),n3(bp+9.),n3(bp+21.))-.5)*.07);'
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;varying float vDent;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tint}\ndiffuseColor.rgb*=mix(vec3(1.),vec3(.66,.5,.56),clamp(vDent,0.,1.)*.75);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
totalEmissiveRadiance+=diffuseColor.rgb*(.06+${glow.toFixed(2)}*rim*rim);`)
  }
  m.customProgramCacheKey = () => f
  return m
}
const mats = new Map<Finish, THREE.MeshPhysicalMaterial>()
export function finish(f: Finish) {
  let m = mats.get(f)
  if (!m) mats.set(f, (m = material(f)))
  return m
}

/** まるみを変えられる立体。p=2 で球、大きいほど箱に近い。q は上から見た形のまるみ */
export function puff(w: number, h: number, d: number, p = 2.6, q = p, seg = w > 60 ? 38 : w > 28 ? 20 : 12) {
  seg = Math.round(seg * fine)
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))
  const a = g.attributes.position
  const nn = g.attributes.normal
  const v = new V()
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i)
    const flat = Math.pow(Math.pow(Math.abs(v.x), q) + Math.pow(Math.abs(v.z), q), 1 / q)
    const r = 1 / Math.pow(Math.pow(flat, p) + Math.pow(Math.abs(v.y), p), 1 / p)
    v.multiplyScalar(r)
    a.setXYZ(i, (v.x * w) / 2, (v.y * h) / 2, (v.z * d) / 2)
    const f = Math.pow(Math.pow(Math.abs(v.x), q) + Math.pow(Math.abs(v.z), q), 1 / q) || 1e-6
    const k = Math.pow(f, p - q)
    const sg = (c: number, e: number) => Math.sign(c) * Math.pow(Math.abs(c), e)
    v.set((sg(v.x, q - 1) * k) / w, sg(v.y, p - 1) / h, (sg(v.z, q - 1) * k) / d).normalize()
    nn.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

/** かどの丸い円柱。真ん中が原点 */
export function drum(r: number, h: number, bevel = 8, r2 = r) {
  const pts = [new THREE.Vector2(0, -h / 2)]
  for (let i = 0; i <= 6; i++) {
    const a = (-Math.PI / 2) * (1 - i / 6)
    pts.push(new THREE.Vector2(r2 - bevel + Math.cos(a) * bevel, -h / 2 + bevel + Math.sin(a) * bevel))
  }
  for (let i = 0; i <= 6; i++) {
    const a = (Math.PI / 2) * (i / 6)
    pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, h / 2 - bevel + Math.sin(a) * bevel))
  }
  pts.push(new THREE.Vector2(0, h / 2))
  return new THREE.LatheGeometry(pts, Math.round((r > 40 ? 48 : 22) * fine))
}

/** 平らな形をふっくら厚くして、寝かせる。形の上方向が奥になる */
export function cushion(shape: THREE.Shape, h: number, bevel = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 18 })
  g.translate(0, 0, -(h - bevel * 2) / 2)
  g.rotateX(-Math.PI / 2)
  return smooth(g)
}

function smooth(g: THREE.BufferGeometry) {
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const m = mergeVertices(g, 0.01)
  m.computeVertexNormals()
  return m
}

/** 点を f で動かして、面の向きを計算しなおす */
export function warp(g: THREE.BufferGeometry, f: (v: THREE.Vector3) => void) {
  const a = g.attributes.position
  const v = new V()
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i)
    f(v)
    a.setXYZ(i, v.x, v.y, v.z)
  }
  return smooth(g)
}

export const ball = (r: number, seg = 18) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75))
export const cone = (r: number, h: number, seg = 24) => new THREE.ConeGeometry(r, h, seg)
export function tube(pts: [number, number, number][], r: number, seg = pts.length * 6) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), seg, r, 8)
}

export const shapes = {
  star(r: number, inner = 0.62, n = 5) {
    const s = new THREE.Shape()
    const pts: THREE.Vector2[] = []
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n + Math.PI / 2
      const q = i % 2 ? r * inner : r
      pts.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q))
    }
    s.setFromPoints(new THREE.SplineCurve([...pts, pts[0]]).getPoints(80).slice(0, -1))
    return s
  },
  flower(r: number, n = 5) {
    const s = new THREE.Shape()
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * Math.PI * 2
      const q = r * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos((a * n) / 2 - Math.PI / 4)), 0.7))
      if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q)
      else s.moveTo(Math.cos(a) * q, Math.sin(a) * q)
    }
    return s
  },
  heart(r: number) {
    const s = new THREE.Shape()
    for (let i = 0; i < 80; i++) {
      const t = (i / 80) * Math.PI * 2
      const x = (16 * Math.sin(t) ** 3 * r) / 17
      const y = ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * r) / 17
      if (i) s.lineTo(x, y)
      else s.moveTo(x, y)
    }
    return s
  },
  poly(pts: [number, number][], curved = true) {
    const v = pts.map((p) => new THREE.Vector2(...p))
    return new THREE.Shape(curved ? new THREE.SplineCurve([...v, v[0]]).getPoints(90).slice(0, -1) : v)
  },
}

const tmp = new THREE.Color()
const ray = new THREE.Raycaster()

/** 部品を集めて、材質ごとに1つの形へまとめる */
export class Kit {
  private parts = new Map<Finish, THREE.BufferGeometry[]>()
  private solids: THREE.Mesh[] = []

  add(g: THREE.BufferGeometry, paint: Paint, f: Finish = 'soft', at: At = {}, solid = false) {
    const m = new THREE.Matrix4().compose(
      new V(at.x ?? 0, at.y ?? 0, at.z ?? 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0)),
      new V((at.s ?? 1) * (at.sx ?? 1), (at.s ?? 1) * (at.sy ?? 1), (at.s ?? 1) * (at.sz ?? 1)),
    )
    if (!g.index) g = mergeVertices(g)
    g.deleteAttribute('uv')
    g.applyMatrix4(m)
    const p = g.attributes.position
    const n = g.attributes.normal
    const c = new Float32Array(p.count * 3)
    const v = new V()
    const w = new V()
    for (let i = 0; i < p.count; i++) {
      tmp.set(typeof paint === 'string' ? paint : paint(v.fromBufferAttribute(p, i), w.fromBufferAttribute(n, i)))
      tmp.toArray(c, i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    if (!this.parts.has(f)) this.parts.set(f, [])
    this.parts.get(f)!.push(g)
    if (solid) this.solids.push(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))
    return this
  }

  /** 体。顔をはりつける面になる */
  body(g: THREE.BufferGeometry, paint: Paint, f: Finish = 'soft', at: At = {}) {
    return this.add(g, paint, f, at, true)
  }

  private cast(o: THREE.Vector3, d: THREE.Vector3) {
    ray.set(o, d)
    return ray.intersectObjects(this.solids, false)[0]
  }

  /** 手前から見た (x, y) の位置の、表面の点 */
  front(x: number, y: number) {
    const h = this.cast(new V(x, y, 500), new V(0, 0, -1))
    return h ? h.point : new V(x, y, 0)
  }

  /** 上から見た (x, z) の位置の、表面の点 */
  top(x: number, z: number) {
    const h = this.cast(new V(x, 500, z), new V(0, -1, 0))
    return h ? h.point : new V(x, 0, z)
  }

  face(y: number, s = 1, mood: Mood = 'smile', ink = INK, x = 0) {
    const eye = 15 * s
    const put = (g: THREE.BufferGeometry, px: number, py: number, col: string, f: Finish, o: At = {}, out = 0) => {
      const q = this.front(px, py)
      this.add(g, col, f, { ...o, x: q.x, y: q.y, z: q.z + out })
    }
    const arc = (px: number, py: number, r: number, up: boolean) => {
      const pts: [number, number, number][] = []
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI * (i / 6)
        const dx = Math.cos(a) * r
        const dy = Math.sin(a) * r * 0.8 * (up ? 1 : -1)
        const q = this.front(px + dx, py + dy)
        pts.push([q.x, q.y, q.z + 0.5])
      }
      this.add(tube(pts, 1.15 * s, 14), ink, 'gloss')
    }
    for (const k of [-1, 1]) {
      const px = x + k * eye
      const closed = mood === 'happy' || mood === 'sleepy' || (mood === 'wink' && k === 1)
      if (closed) arc(px, y, 5 * s, mood !== 'sleepy')
      else {
        put(ball(5.1 * s), px, y, ink, 'gloss', { sy: 1.18, sz: 0.55 })
        put(ball(1.75 * s, 10), px + 1.7 * s, y + 2.5 * s, '#ffffff', 'gloss', {}, 2.6 * s)
        put(ball(0.9 * s, 8), px - 1.7 * s, y - 2.2 * s, '#ffffff', 'gloss', {}, 2.5 * s)
      }
      put(ball(5.6 * s, 14), x + k * eye * 1.75, y - 7.5 * s, '#ff8fa0', 'soft', { sy: 0.62, sz: 0.3 })
    }
    if (mood === 'wow') put(ball(2.8 * s, 12), x, y - 8 * s, '#a3434a', 'gloss', { sy: 1.25, sz: 0.5 })
    else for (const k of [-1, 1]) arc(x + k * 2.9 * s, y - 5.5 * s, 2.9 * s, false)
    return this
  }

  build(): THREE.Group {
    const g = new THREE.Group()
    for (const [f, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), finish(f))
      m.castShadow = f !== 'jelly'
      m.receiveShadow = true
      g.add(m)
    }
    for (const s of this.solids) (s.material as THREE.Material).dispose()
    return g
  }
}
