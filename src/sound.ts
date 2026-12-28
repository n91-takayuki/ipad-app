// 音はすべてその場で合成する（音声ファイルなし、オフラインでも鳴る）
import type { SoundName } from './items'

let ctx: BaseAudioContext | null = null
let out: GainNode
let noise: AudioBuffer
export let musicBus: GainNode | null = null

function setup(c: BaseAudioContext) {
  ctx = c
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -12
  comp.ratio.value = 4
  comp.connect(c.destination)
  out = c.createGain()
  out.gain.value = 2.2
  out.connect(comp)
  musicBus = c.createGain()
  musicBus.gain.value = 0.5
  musicBus.connect(comp)
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}

export const audio = () => ctx

/** 画面にさわったときに呼ぶ（iPadはさわるまで音を出せない） */
export function unlock() {
  if (!ctx) {
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback' // 消音モードでも鳴らす
    setup(new AudioContext())
  }
  const c = ctx as AudioContext
  if (c.state !== 'running') void c.resume()
}

/** アプリを閉じている間は、音を止める */
export function sleep(on: boolean) {
  if (!ctx) return
  const c = ctx as AudioContext
  void (on ? c.suspend() : c.resume())
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

function tone(at: number, points: [number, number][], peak: number, len: number, to: AudioNode, type: OscillatorType = 'sine', attack = 0.01) {
  const o = ctx!.createOscillator()
  const g = ctx!.createGain()
  o.type = type
  o.frequency.setValueAtTime(points[0][1], at)
  for (const [t, f] of points.slice(1)) o.frequency.exponentialRampToValueAtTime(f, at + t)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(to)
  o.start(at)
  o.stop(at + len + 0.02)
}

function hiss(at: number, len: number, type: BiquadFilterType, freq: number, q: number, peak: number, to: AudioNode, end = freq, attack = 0.004) {
  const s = ctx!.createBufferSource()
  const f = ctx!.createBiquadFilter()
  const g = ctx!.createGain()
  s.buffer = noise
  s.loop = true
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(freq, at)
  f.frequency.exponentialRampToValueAtTime(end, at + len)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + Math.min(attack, len / 2))
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  s.connect(f).connect(g).connect(to)
  s.start(at, rnd(0, 0.9))
  s.stop(at + len + 0.02)
}

/** pitch: 種類や高さによる音のちがい、power: 着地の強さ 0〜1 */
export function squish(kind: SoundName, volume = 1, pan = 0, pitch = 1) {
  if (!ctx) return
  const t = ctx.currentTime + 0.005
  const g = ctx.createGain()
  const p = ctx.createStereoPanner()
  g.gain.value = volume
  p.pan.value = pan
  g.connect(p).connect(out)
  const r = pitch * rnd(0.94, 1.07)
  switch (kind) {
    case 'puni': // 弾力のある、ぬれた感じ
      tone(t, [[0, 300 * r], [0.07, 130 * r], [0.2, 250 * r]], 0.55, 0.26, g)
      hiss(t, 0.16, 'bandpass', 500 * r, 3, 0.35, g, 1500 * r)
      break
    case 'mochi': // 低くてねばる
      tone(t, [[0, 190 * r], [0.1, 85 * r], [0.3, 150 * r]], 0.7, 0.36, g)
      hiss(t + 0.02, 0.22, 'bandpass', 900 * r, 4, 0.4, g, 350 * r)
      hiss(t + 0.24, 0.05, 'bandpass', 1300 * r, 5, 0.25, g)
      break
    case 'pari': // うすい物が割れる
      hiss(t, 0.02, 'highpass', 2600 * r, 1, 0.35, g)
      for (let i = 0; i < 11; i++) hiss(t + rnd(0.01, 0.17), rnd(0.005, 0.016), 'highpass', rnd(3000, 6500) * r, 1, rnd(0.12, 0.32), g)
      tone(t, [[0, 900 * r], [0.03, 300]], 0.2, 0.05, g, 'triangle')
      break
    case 'saku': // 焼き菓子をかじる
      for (let i = 0; i < 4; i++) hiss(t + i * 0.034 + rnd(0, 0.01), 0.045, 'bandpass', rnd(1500, 2900) * r, 1.2, 0.75 - i * 0.13, g)
      tone(t, [[0, 170 * r], [0.06, 80]], 0.35, 0.09, g)
      break
    case 'shari': // 細かい氷
      for (let i = 0; i < 18; i++) hiss(t + rnd(0, 0.28), rnd(0.008, 0.028), 'bandpass', rnd(4200, 8500) * r, 5, rnd(0.3, 0.8), g)
      break
    case 'poyo': // ばねのようにゆれる
      tone(t, [[0, 170 * r], [0.06, 420 * r], [0.13, 230 * r], [0.2, 390 * r], [0.28, 260 * r], [0.36, 340 * r]], 0.5, 0.42, g)
      break
    case 'fuwa': // 綿にしずむ、息のような音
      hiss(t, 0.42, 'lowpass', 1500 * r, 0.6, 0.42, g, 320 * r, 0.09)
      tone(t, [[0, 210 * r], [0.25, 130 * r]], 0.22, 0.32, g, 'sine', 0.05)
      break
    case 'kyu': // ゴムがこすれる
      tone(t, [[0, 620 * r], [0.05, 940 * r], [0.12, 760 * r], [0.17, 1050 * r]], 0.13, 0.2, g, 'triangle')
      hiss(t, 0.17, 'bandpass', 1900 * r, 9, 0.5, g, 2900 * r)
      tone(t, [[0, 230 * r], [0.12, 120 * r]], 0.35, 0.18, g)
      break
    case 'shuwa': // 炭酸
      hiss(t, 0.55, 'highpass', 4200, 0.7, 0.16, g, 7500, 0.03)
      for (let i = 0; i < 9; i++) {
        const a = t + rnd(0.02, 0.45)
        const f = rnd(700, 1700) * r
        tone(a, [[0, f], [0.03, f * 1.7]], 0.1, 0.045, g)
      }
      tone(t, [[0, 260 * r], [0.12, 140 * r]], 0.35, 0.18, g)
      break
    case 'poko': // 中が空っぽの、丸い音
      tone(t, [[0, 420 * r], [0.05, 240 * r]], 0.6, 0.13, g)
      tone(t + 0.075, [[0, 560 * r], [0.05, 330 * r]], 0.28, 0.11, g)
      hiss(t, 0.02, 'bandpass', 1500, 2, 0.4, g)
      break
    case 'koro': // ガラス玉や鈴
      for (const [d, f, v] of [[0, 1568, 0.2], [0.07, 2093, 0.15], [0.15, 2637, 0.1]]) {
        tone(t + d, [[0, f * r]], v, 0.5, g, 'sine', 0.003)
        tone(t + d, [[0, f * r * 2.76]], v * 0.25, 0.16, g, 'sine', 0.003)
      }
      break
  }
}

export function jumpSound() {
  if (ctx) tone(ctx.currentTime, [[0, 260], [0.12, 560]], 0.11, 0.16, out)
}

export function bounceSound() {
  if (ctx) tone(ctx.currentTime, [[0, 200], [0.09, 520], [0.4, 980]], 0.2, 0.46, out)
}

export function crumbleSound() {
  if (!ctx) return
  squish('saku', 0.7)
  tone(ctx.currentTime, [[0, 330], [0.3, 120]], 0.14, 0.32, out)
}

export function chime(goal: boolean) {
  if (!ctx) return
  const notes = goal ? [523, 659, 784, 1047, 1319, 1568] : [784, 988, 1175]
  notes.forEach((f, i) => tone(ctx!.currentTime + 0.12 + i * 0.1, [[0, f]], 0.16, 0.8, out))
}

export function fallSound() {
  if (ctx) tone(ctx.currentTime, [[0, 480], [0.3, 190]], 0.13, 0.34, out)
}

export function pokeSound() {
  if (!ctx) return
  squish('puni', 0.7)
  tone(ctx.currentTime + 0.05, [[0, 1500], [0.05, 2100], [0.1, 1700]], 0.06, 0.12, out)
}

/** テスト用：書き出して波形を返す */
export async function renderForTest(seconds: number, play: () => void): Promise<Float32Array> {
  const saved = { ctx, out, noise, musicBus }
  const c = new OfflineAudioContext(2, 44100 * seconds, 44100)
  setup(c)
  play()
  const d = (await c.startRendering()).getChannelData(0)
  ;({ ctx, out, noise, musicBus } = saved)
  return d
}
