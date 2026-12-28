import * as THREE from 'three'
import type { Fx, SoundName } from './items'

type D = (c: CanvasRenderingContext2D) => void
const TAU = Math.PI * 2
const dot = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx, a = 0) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, a, 0, TAU)
  c.fill()
}

// 原点中心、およそ ±28 に描く。fillStyle は種類ごとの色
const DRAW: Record<Fx, D> = {
  heart: (c) => { c.beginPath(); c.moveTo(0, 24); c.bezierCurveTo(-42, -4, -22, -32, 0, -12); c.bezierCurveTo(22, -32, 42, -4, 0, 24); c.fill() },
  star: (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2; const r = i % 2 ? 13 : 27; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) } c.closePath(); c.lineJoin = 'round'; c.lineWidth = 6; c.stroke(); c.fill() },
  petal: (c) => { c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(-34, 2, -18, -26, -6, -24); c.lineTo(0, -17); c.lineTo(6, -24); c.bezierCurveTo(18, -26, 34, 2, 0, 26); c.fill() },
  snow: (c) => { c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * TAU) / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -25); c.moveTo(-8, -20); c.lineTo(0, -13); c.lineTo(8, -20); c.stroke(); c.restore() } },
  crumb: (c) => { c.beginPath(); c.moveTo(-18, 6); c.lineTo(-10, -17); c.lineTo(12, -15); c.lineTo(20, 8); c.lineTo(2, 19); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 7; c.stroke(); c.fill() },
  bubble: (c) => { c.globalAlpha = 0.35; dot(c, 0, 0, 25); c.globalAlpha = 1; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 25, 0, TAU); c.stroke(); c.fillStyle = '#fff'; dot(c, -9, -10, 7, 5, -0.7) },
  leaf: (c) => { c.beginPath(); c.moveTo(-26, 14); c.quadraticCurveTo(-18, -26, 26, -20); c.quadraticCurveTo(20, 22, -26, 14); c.fill() },
  spark: (c) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const r = i % 2 ? 6 : 28; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) } c.closePath(); c.fill() },
  drop: (c) => { c.beginPath(); c.moveTo(0, -27); c.bezierCurveTo(8, -10, 20, 0, 18, 11); c.arc(0, 9, 18, 0.1, Math.PI - 0.1); c.bezierCurveTo(-20, 0, -8, -10, 0, -27); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; dot(c, -7, 10, 4, 7, 0.3) },
  note: (c) => { dot(c, -9, 16, 11, 8, -0.4); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, -24); c.quadraticCurveTo(16, -18, 15, -2); c.stroke() },
  ghost: (c) => { c.beginPath(); c.arc(0, -6, 20, Math.PI, 0); c.lineTo(20, 22); c.lineTo(10, 14); c.lineTo(0, 22); c.lineTo(-10, 14); c.lineTo(-20, 22); c.closePath(); c.fill(); c.fillStyle = '#6a5a86'; dot(c, -7, -6, 3, 4); dot(c, 7, -6, 3, 4) },
  confetti: (c) => { c.save(); c.rotate(0.5); c.fillRect(-12, -20, 24, 40); c.restore() },
  puff: (c) => { const g = c.createRadialGradient(0, 0, 3, 0, 0, 28); g.addColorStop(0, String(c.fillStyle)); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; dot(c, 0, 0, 28) },
  coin: (c) => { dot(c, 0, 0, 24); c.fillStyle = 'rgba(255,255,255,.55)'; dot(c, -3, -3, 16); c.fillStyle = 'rgba(200,130,30,.75)'; c.fillRect(-5, -5, 10, 10) },
  bat: (c) => { dot(c, 0, 2, 9, 11); c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(-14, -20, -29, -10); c.quadraticCurveTo(-22, 0, -20, 10); c.quadraticCurveTo(-10, 2, 0, 9); c.quadraticCurveTo(10, 2, 20, 10); c.quadraticCurveTo(22, 0, 29, -10); c.quadraticCurveTo(14, -20, 0, -2); c.fill() },
}

/** すきとおった所にも同じ色を入れて、ふちが黒ずまないようにする */
function bleed(c: CanvasRenderingContext2D, color: string) {
  const { width: w, height: h } = c.canvas
  const im = c.getImageData(0, 0, w, h)
  const q = new THREE.Color(color).getHex(THREE.SRGBColorSpace)
  for (let i = 0; i < im.data.length; i += 4) {
    if (im.data[i + 3] > 3) continue
    im.data[i] = q >> 16
    im.data[i + 1] = (q >> 8) & 255
    im.data[i + 2] = q & 255
    im.data[i + 3] = 1
  }
  c.putImageData(im, 0, 0)
}

const cache = new Map<string, THREE.Texture>()
export function fxTexture(kind: Fx, color: string) {
  const key = kind + color
  let t = cache.get(key)
  if (!t) {
    const v = document.createElement('canvas')
    v.width = v.height = 64
    const c = v.getContext('2d')!
    c.translate(32, 32)
    c.fillStyle = c.strokeStyle = color
    DRAW[kind](c)
    bleed(c, color)
    t = new THREE.CanvasTexture(v)
    t.colorSpace = THREE.SRGBColorSpace
    cache.set(key, t)
  }
  return t
}

const WORDS: Record<SoundName, string[]> = {
  puni: ['ぷにっ', 'ぷにゅ', 'ぷにぷに'], mochi: ['もちっ', 'むにゅ〜', 'もっちり'], pari: ['パリッ', 'パリパリ', 'ポリッ'],
  saku: ['サクッ', 'サクサク', 'ザクッ'], shari: ['シャリッ', 'シャリシャリ'], poyo: ['ぽよん', 'ぼよ〜ん'],
  fuwa: ['ふわっ', 'ふわ〜', 'もふっ'], kyu: ['キュッ', 'きゅむっ'], shuwa: ['シュワ〜', 'シュワッ'],
  poko: ['ポコッ', 'ぽこん'], koro: ['コロン', 'チリン', 'カラン'],
}

function wordTexture(text: string, color: string) {
  const key = text + color
  let t = cache.get(key)
  if (!t) {
    const v = document.createElement('canvas')
    v.width = 320
    v.height = 96
    const c = v.getContext('2d')!
    c.font = '900 52px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.lineWidth = 15
    c.strokeStyle = '#ffffff'
    c.strokeText(text, 160, 50)
    c.fillStyle = color
    c.fillText(text, 160, 50)
    bleed(c, '#ffffff')
    t = new THREE.CanvasTexture(v)
    t.colorSpace = THREE.SRGBColorSpace
    cache.set(key, t)
  }
  return t
}

interface Bit { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; size: number; spin: number; g: number; wide: number }

/** 着地や通過の、かわいいつぶつぶ・輪・文字 */
export class Effects {
  readonly group = new THREE.Group()
  private bits: Bit[] = []
  private free: THREE.Sprite[] = []
  private rings: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; life: number; size: number }[] = []

  private sprite(map: THREE.Texture) {
    const s = this.free.pop() ?? new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true, toneMapped: false }))
    s.material.map = map
    s.material.opacity = 1
    s.material.rotation = 0
    s.material.needsUpdate = true
    this.group.add(s)
    return s
  }

  burst(at: THREE.Vector3, out: THREE.Vector3, kinds: Fx[], color: string, n: number, power = 1, scale = 1) {
    if (this.bits.length > 170) return
    const side = new THREE.Vector3(out.z, 0, -out.x)
    kinds.forEach((kind, j) => {
      const count = Math.round(j ? n * 0.45 : n)
      // 重さのちがいで、舞う・はねる・のぼるを分ける
      const float = kind === 'bubble' || kind === 'ghost' || kind === 'puff' || kind === 'note' || kind === 'heart'
      const flutter = kind === 'petal' || kind === 'leaf' || kind === 'snow' || kind === 'bat'
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + Math.random() * 0.5
        const s = this.sprite(fxTexture(kind, j ? '#ffffff' : color))
        const r = (40 + Math.random() * 30) * scale
        s.position.copy(at).addScaledVector(side, Math.cos(a) * r).addScaledVector(out, Math.sin(a) * r * (Math.sin(a) > 0 ? 0.35 : 0.8))
        s.position.y += 4
        const sp = (130 + Math.random() * 120) * power
        const v = new THREE.Vector3().addScaledVector(side, Math.cos(a) * sp).addScaledVector(out, Math.sin(a) * sp * (Math.sin(a) > 0 ? 0.25 : 0.7))
        v.y = (float ? 90 : 190) * power * (0.6 + Math.random() * 0.7)
        const max = (float || flutter ? 1.15 : 0.75) * (0.8 + Math.random() * 0.4)
        this.bits.push({ s, v, life: max, max, size: (kind === 'puff' ? 46 : kind === 'crumb' ? 17 : 29) * (0.7 + Math.random() * 0.6) * scale, spin: (Math.random() - 0.5) * 6, g: float ? -30 : flutter ? 170 : 620, wide: 1 })
      }
    })
  }

  word(at: THREE.Vector3, sound: SoundName, color: string, size = 34) {
    const list = WORDS[sound]
    this.text(at, list[Math.floor(Math.random() * list.length)], color, size)
  }

  text(at: THREE.Vector3, text: string, color: string, size: number, life = 0.85) {
    const s = this.sprite(wordTexture(text, color))
    s.position.copy(at)
    this.bits.push({ s, v: new THREE.Vector3(0, size * 2, 0), life, max: life, size, spin: 0, g: size, wide: 320 / 96 })
  }

  ring(at: THREE.Vector3, color: string, size: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
    m.rotation.x = -Math.PI / 2
    m.position.copy(at)
    this.group.add(m)
    this.rings.push({ m, life: 0.45, size })
  }

  clear() {
    for (const b of this.bits) b.life = 0
    for (const r of this.rings) r.life = 0
    this.update(0)
  }

  update(dt: number) {
    for (const b of this.bits) {
      b.life -= dt
      b.v.y -= b.g * dt
      b.v.multiplyScalar(1 - Math.min(0.5, dt * (b.wide > 1 ? 1 : 2.2)))
      b.s.position.addScaledVector(b.v, dt)
      const t = 1 - b.life / b.max
      const pop = Math.min(1, t * 9) * (1 + 0.25 * Math.max(0, 1 - t * 5))
      const z = b.size * pop * (b.wide > 1 ? 1 : 1 - t * 0.45)
      b.s.scale.set(z * b.wide, z, 1)
      b.s.material.rotation += b.spin * dt
      b.s.material.opacity = Math.min(1, Math.max(0, b.life / b.max) * 2.6)
    }
    this.bits = this.bits.filter((b) => {
      if (b.life > 0) return true
      this.group.remove(b.s)
      this.free.push(b.s)
      return false
    })
    for (const r of this.rings) {
      r.life -= dt
      const t = 1 - r.life / 0.45
      r.m.scale.setScalar(r.size * (0.45 + 0.75 * Math.sqrt(Math.max(0, t))))
      r.m.material.opacity = Math.max(0, 0.85 * (1 - t))
    }
    this.rings = this.rings.filter((r) => {
      if (r.life > 0) return true
      this.group.remove(r.m)
      r.m.geometry.dispose()
      r.m.material.dispose()
      return false
    })
  }
}
