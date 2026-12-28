// 音はすべてその場で合成する（音声ファイルなし、オフラインでも鳴る）
export type Sound = 'puni' | 'mochi' | 'pari' | 'saku' | 'shari'

let ctx: BaseAudioContext | null = null
let out: AudioNode
let noise: AudioBuffer

function setup(c: BaseAudioContext) {
  ctx = c
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 5
  const g = c.createGain()
  g.gain.value = 2.6
  g.connect(comp).connect(c.destination)
  out = g
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}

/** 画面にさわったときに呼ぶ（iPadはさわるまで音を出せない） */
export function unlock() {
  if (!ctx) {
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback' // 消音モードでも鳴らす
    setup(new AudioContext())
  }
  const c = ctx as unknown as AudioContext
  if (c.state !== 'running') void c.resume()
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

function tone(at: number, points: [number, number][], peak: number, len: number, to: AudioNode, type: OscillatorType = 'sine') {
  const o = ctx!.createOscillator()
  const g = ctx!.createGain()
  o.type = type
  o.frequency.setValueAtTime(points[0][1], at)
  for (const [t, f] of points.slice(1)) o.frequency.exponentialRampToValueAtTime(f, at + t)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(to)
  o.start(at)
  o.stop(at + len + 0.02)
}

function hiss(at: number, len: number, type: BiquadFilterType, freq: number, q: number, peak: number, to: AudioNode, end = freq) {
  const s = ctx!.createBufferSource()
  const f = ctx!.createBiquadFilter()
  const g = ctx!.createGain()
  s.buffer = noise
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(freq, at)
  f.frequency.exponentialRampToValueAtTime(end, at + len)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.004, len / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  s.connect(f).connect(g).connect(to)
  s.start(at, rnd(0, 0.7), len + 0.02)
}

export function squish(kind: Sound, volume = 1, pan = 0) {
  if (!ctx) return
  const t = ctx.currentTime + 0.005
  const g = ctx.createGain()
  const p = ctx.createStereoPanner()
  g.gain.value = volume
  p.pan.value = pan
  g.connect(p).connect(out)
  const r = rnd(0.88, 1.14)
  switch (kind) {
    case 'puni':
      tone(t, [[0, 300 * r], [0.07, 130 * r], [0.2, 250 * r]], 0.55, 0.26, g)
      hiss(t, 0.16, 'bandpass', 500 * r, 3, 0.35, g, 1500 * r)
      break
    case 'mochi':
      tone(t, [[0, 190 * r], [0.1, 85 * r], [0.3, 150 * r]], 0.7, 0.36, g)
      hiss(t + 0.02, 0.22, 'bandpass', 900 * r, 4, 0.4, g, 350 * r)
      hiss(t + 0.24, 0.05, 'bandpass', 1300 * r, 5, 0.25, g)
      break
    case 'pari':
      hiss(t, 0.02, 'highpass', 2600 * r, 1, 0.4, g)
      for (let i = 0; i < 11; i++) hiss(t + rnd(0.01, 0.17), rnd(0.005, 0.016), 'highpass', rnd(3000, 6500), 1, rnd(0.12, 0.34), g)
      tone(t, [[0, 900 * r], [0.03, 300]], 0.2, 0.05, g, 'triangle')
      break
    case 'saku':
      for (let i = 0; i < 4; i++) hiss(t + i * 0.034 + rnd(0, 0.01), 0.045, 'bandpass', rnd(1500, 2900) * r, 1.2, 0.75 - i * 0.13, g)
      tone(t, [[0, 170 * r], [0.06, 80]], 0.35, 0.09, g)
      break
    case 'shari':
      for (let i = 0; i < 16; i++) hiss(t + rnd(0, 0.26), rnd(0.008, 0.028), 'bandpass', rnd(4200, 8500), 5, rnd(0.25, 0.7), g)
      break
  }
}

export function jumpSound() {
  if (ctx) tone(ctx.currentTime, [[0, 260], [0.12, 560]], 0.13, 0.16, out)
}

export function chime(goal: boolean) {
  if (!ctx) return
  const notes = goal ? [523, 659, 784, 1047, 1319] : [784, 1047]
  notes.forEach((f, i) => tone(ctx!.currentTime + 0.12 + i * 0.11, [[0, f]], 0.2, 0.7, out))
}

export function fallSound() {
  if (ctx) tone(ctx.currentTime, [[0, 480], [0.3, 190]], 0.16, 0.34, out)
}

export function pokeSound() {
  if (!ctx) return
  squish('puni', 0.7)
  tone(ctx.currentTime + 0.05, [[0, 1500], [0.05, 2100], [0.1, 1700]], 0.07, 0.12, out)
}

/** テスト用：1音だけ書き出して音量を調べる */
export async function renderForTest(kind: Sound): Promise<{ peak: number; rms: number }> {
  const saved = ctx
  const savedOut = out
  const savedNoise = noise
  const c = new OfflineAudioContext(2, 22050, 44100)
  setup(c)
  squish(kind)
  const d = (await c.startRendering()).getChannelData(0)
  ctx = saved
  out = savedOut
  noise = savedNoise
  let peak = 0
  let sum = 0
  for (const v of d) {
    peak = Math.max(peak, Math.abs(v))
    sum += v * v
  }
  return { peak, rms: Math.sqrt(sum / d.length) }
}
