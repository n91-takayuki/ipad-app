// やさしいBGM。コースごとの種から、このゲームだけの曲を組み立てる（既存の曲は使わない）
import { rng } from './sim'
import { audio, musicBus } from './sound'

type Voice = 'box' | 'koto' | 'flute' | 'marimba' | 'celesta'
interface Tune {
  bpm: number
  beats: number // 1小節の拍
  root: number // MIDI番号
  scale: number[]
  chords: number[][] // ルートからの半音。1小節に1つ
  voice: Voice
  seed: number
}

const TUNES: Record<string, Tune> = {
  christmas: { bpm: 84, beats: 3, root: 65, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2], [0, 4, 7], [-8, -5, -1], [5, 9, 12], [-5, -1, 5]], voice: 'celesta', seed: 11 },
  newyear: { bpm: 68, beats: 4, root: 62, scale: [0, 2, 5, 7, 9], chords: [[0, 7, 12], [-3, 5, 9], [-5, 2, 7], [0, 5, 9], [-3, 0, 7], [-5, 2, 7], [0, 5, 9], [0, 7, 12]], voice: 'koto', seed: 22 },
  spring: { bpm: 76, beats: 4, root: 67, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-8, -5, -1], [5, 9, 12], [0, 4, 7], [2, 5, 9], [-5, -1, 2]], voice: 'flute', seed: 33 },
  summer: { bpm: 82, beats: 4, root: 60, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 11], [-3, 0, 7], [5, 9, 16], [-5, 2, 5], [0, 4, 11], [4, 7, 11], [5, 9, 12], [-5, 0, 2]], voice: 'marimba', seed: 44 },
  halloween: { bpm: 80, beats: 3, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [-5, -1, 2], [0, 3, 7], [3, 7, 10], [-4, 0, 3], [-5, -1, 2]], voice: 'box', seed: 55 },
}

interface Note { beat: number; len: number; midi: number }

/** A A' B A の4つのまとまり × 8小節のメロディー */
function compose(t: Tune, seed: number): Note[] {
  const r = rng(seed)
  const three = [[0, 2], [0, 1, 2], [0, 1.5, 2], [0]]
  const four = [[0, 2], [0, 1, 2], [0, 1.5, 2, 3], [0, 2, 3], [0, 3]]
  const rhythms = t.beats === 3 ? three : four
  const ladder: number[] = []
  for (let o = -1; o <= 2; o++) for (const s of t.scale) ladder.push(s + 12 * o)
  const usable = ladder.filter((n) => n >= -3 && n <= 19)
  const nearest = (n: number, set: number[]) => set.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a))
  const phrase = (high: number) => {
    const list: Note[] = []
    let at = nearest(high, usable)
    const motif = [0, 1, 2].map(() => rhythms[Math.floor(r() * rhythms.length)])
    for (let bar = 0; bar < 8; bar++) {
      const end = bar % 4 === 3
      const beats = end ? [0] : motif[bar % 4]
      const chord = t.chords[bar].flatMap((c) => [c, c + 12, c + 24]).filter((c) => t.scale.includes(((c % 12) + 12) % 12))
      beats.forEach((b, i) => {
        if (i === 0) at = nearest(at + (r() - 0.5) * 5, chord)
        else {
          const step = Math.max(0, Math.min(usable.length - 1, usable.indexOf(nearest(at, usable)) + (r() < 0.5 ? -1 : 1) * (r() < 0.8 ? 1 : 2)))
          at = usable[step]
        }
        if (at > 17) at -= 12
        if (bar === 7 && i === 0) at = nearest(at, [0, 12])
        list.push({ beat: bar * t.beats + b, len: (beats[i + 1] ?? t.beats) - b, midi: t.root + at })
      })
    }
    return list
  }
  const a = phrase(7)
  const b = phrase(12)
  const a2 = a.map((n, i) => (i % 5 === 4 ? { ...n, midi: t.root + nearest(n.midi - t.root + 3, usable) } : n))
  return [a, a2, b, a].flatMap((p, i) => p.map((n) => ({ ...n, beat: n.beat + i * 8 * t.beats })))
}

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

export class Music {
  private tune: Tune = TUNES.christmas
  private songs: Note[][] = []
  private bar = 0
  private next = 0
  private timer = 0
  private bus: GainNode | null = null
  private wet: ConvolverNode | null = null
  private busOf: BaseAudioContext | null = null
  private id = ''
  on = true
  /** 登った割合。高く登るほど楽器がふえる */
  height = 0

  private prepare(c: BaseAudioContext) {
    if (this.busOf === c) return
    this.busOf = c
    this.bus = c.createGain()
    this.bus.gain.value = this.on ? 1 : 0
    const n = Math.floor(c.sampleRate * 2.2)
    const ir = c.createBuffer(2, n, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      let low = 0
      for (let i = 0; i < n; i++) {
        low += ((Math.random() * 2 - 1) - low) * 0.35
        d[i] = low * (1 - i / n) ** 3
      }
    }
    this.wet = c.createConvolver()
    this.wet.buffer = ir
    const w = c.createGain()
    w.gain.value = 0.5
    this.wet.connect(w).connect(this.bus)
    this.bus.connect(musicBus!)
  }

  play(course: string) {
    const c = audio()
    if (!c) return
    this.prepare(c)
    if (this.id === course) return
    this.id = course
    this.tune = TUNES[course]
    this.songs = [compose(this.tune, this.tune.seed), compose(this.tune, this.tune.seed + 1000)]
    this.bar = 0
    this.next = c.currentTime + 0.15
    if (!this.timer) this.timer = window.setInterval(() => this.fill(), 120)
  }

  toggle() {
    this.on = !this.on
    if (this.bus) this.bus.gain.setTargetAtTime(this.on ? 1 : 0, this.busOf!.currentTime, 0.15)
    return this.on
  }

  /** 着地の音がよく聞こえるように、少しだけBGMを下げる */
  duck() {
    if (!this.bus || !this.on) return
    const g = this.bus.gain
    const t = this.busOf!.currentTime
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0.6, t, 0.02)
    g.setTargetAtTime(1, t + 0.25, 0.3)
  }

  private fill() {
    const c = audio()
    if (!c || c.state !== 'running') return
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.1
    while (this.next < c.currentTime + 0.7) this.writeBar()
  }

  /** テスト用：先の分をまとめて書く */
  renderBars(course: string, bars: number, height: number) {
    this.height = height
    this.id = course
    this.tune = TUNES[course]
    this.songs = [compose(this.tune, this.tune.seed), compose(this.tune, this.tune.seed + 1000)]
    this.prepare(audio()!)
    this.next = 0.05
    for (let i = 0; i < bars; i++) this.writeBar()
  }

  private writeBar() {
    const t = this.tune
    const beat = 60 / t.bpm
    const at = this.next
    const inSong = this.bar % 32
    const song = this.songs[Math.floor(this.bar / 32) % 2]
    const from = inSong * t.beats
    const chord = t.chords[inSong % 8]
    for (const n of song) if (n.beat >= from && n.beat < from + t.beats) this.lead(at + (n.beat - from) * beat, hz(n.midi), n.len * beat, t.voice, 0.16)
    // やわらかい和音とベース
    for (const c of chord) this.pad(at, hz(t.root + c - (c > 9 ? 12 : 0)), t.beats * beat, 0.03)
    this.soft(at, hz(t.root + chord[0] - 24), beat * 1.6, 0.13)
    // 伴奏のつぶ
    const arp = [chord[0], chord[1], chord[2], chord[1] + 12]
    const div = t.beats === 3 ? 3 : 4
    for (let i = 1; i < div; i++) this.lead(at + i * beat, hz(t.root + arp[i % 4]), beat, 'box', 0.045)
    if (this.height > 0.3) for (let i = 0; i < div; i++) this.lead(at + (i + 0.5) * beat, hz(t.root + arp[(i + 2) % 4] + 12), beat, 'celesta', 0.03)
    if (this.height > 0.6 && inSong % 2 === 0) this.lead(at + beat, hz(t.root + chord[2] + 12), beat * 2, 'flute', 0.05)
    this.bar++
    this.next = at + t.beats * beat
  }

  private env(at: number, attack: number, peak: number, len: number) {
    const g = this.busOf!.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    g.connect(this.bus!)
    g.connect(this.wet!)
    return g
  }

  private osc(at: number, f: number, len: number, to: AudioNode, type: OscillatorType = 'sine', level = 1) {
    const c = this.busOf!
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.value = level
    o.connect(g).connect(to)
    o.start(at)
    o.stop(at + len + 0.05)
    return o
  }

  private lead(at: number, f: number, len: number, v: Voice, peak: number) {
    if (v === 'flute') {
      const e = this.env(at, 0.09, peak * 0.8, Math.max(0.5, len * 1.15))
      const o = this.osc(at, f, len * 1.2 + 0.4, e)
      this.osc(at, f * 2, len * 1.2 + 0.4, e, 'sine', 0.13)
      const lfo = this.busOf!.createOscillator()
      const depth = this.busOf!.createGain()
      lfo.frequency.value = 4.6
      depth.gain.value = f * 0.004
      lfo.connect(depth).connect(o.frequency)
      lfo.start(at + 0.2)
      lfo.stop(at + len * 1.2 + 0.4)
      return
    }
    const [decay, parts] = ({
      box: [1.5, [[1, 1], [3.01, 0.12], [5.4, 0.05]]],
      celesta: [1.8, [[1, 1], [4, 0.13]]],
      marimba: [0.8, [[1, 1], [3.93, 0.16], [9.2, 0.03]]],
      koto: [1.6, [[1, 0.8], [2, 0.34], [3, 0.16], [4, 0.09], [5, 0.05]]],
    } as Record<string, [number, number[][]]>)[v]
    const e = this.env(at, 0.006, peak, decay)
    for (const [m, l] of parts) this.osc(at, f * m, decay, e, 'sine', l)
  }

  private pad(at: number, f: number, len: number, peak: number) {
    const e = this.env(at, len * 0.35, peak, len * 1.3)
    this.osc(at, f, len * 1.3, e, 'triangle')
    this.osc(at, f * 1.004, len * 1.3, e, 'sine', 0.8)
  }

  private soft(at: number, f: number, len: number, peak: number) {
    this.osc(at, f, len, this.env(at, 0.03, peak, len))
  }
}
