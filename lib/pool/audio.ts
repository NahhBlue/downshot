import type { EffectKind } from './cosmetics'

export class Sfx {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private lastClack = 0
  private lastCushion = 0
  enabled = true
  volume = 0.7

  ensure() {
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.ctx.destination)
      const len = this.ctx.sampleRate * 0.5
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  setVolume(v: number) {
    this.volume = v
    if (this.master) this.master.gain.value = v
  }

  private ready() {
    return this.enabled && this.ctx && this.master && this.ctx.state === 'running'
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0, slideTo?: number) {
    if (!this.ready()) return
    const ctx = this.ctx as AudioContext
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(this.master as GainNode)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  private burst(freq: number, q: number, dur: number, gain: number, delay = 0) {
    if (!this.ready() || !this.noise) return
    const ctx = this.ctx as AudioContext
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(this.master as GainNode)
    src.start(t, Math.random() * 0.3)
    src.stop(t + dur + 0.02)
  }

  clack(speed: number) {
    const now = performance.now()
    if (now - this.lastClack < 22 || speed < 25) return
    this.lastClack = now
    const v = Math.min(1, speed / 1400)
    this.burst(3200 + Math.random() * 600, 6, 0.05, 0.15 + v * 0.75)
    this.tone(1800 + Math.random() * 300, 0.04, 0.05 + v * 0.15, 'triangle')
  }

  cushion(speed: number) {
    const now = performance.now()
    if (now - this.lastCushion < 35 || speed < 40) return
    this.lastCushion = now
    const v = Math.min(1, speed / 1400)
    this.tone(110, 0.12, 0.1 + v * 0.35, 'sine', 0, 70)
    this.burst(500, 2, 0.06, 0.05 + v * 0.15)
  }

  cue(power: number) {
    this.burst(2400, 3, 0.04, 0.2 + power * 0.6)
    this.tone(700, 0.05, 0.1 + power * 0.2, 'triangle', 0, 300)
  }

  pocket() {
    this.tone(160, 0.18, 0.4, 'sine', 0, 70)
    this.burst(900, 4, 0.08, 0.25, 0.02)
    this.burst(700, 4, 0.06, 0.15, 0.09)
  }

  effect(kind: EffectKind) {
    switch (kind) {
      case 'sparks':
        this.burst(6000, 1, 0.25, 0.12)
        break
      case 'shockwave':
        this.tone(220, 0.4, 0.25, 'sine', 0, 55)
        break
      case 'confetti':
        this.tone(880, 0.12, 0.12, 'triangle')
        this.tone(1320, 0.14, 0.1, 'triangle', 0.07)
        break
      case 'pixels':
        this.tone(660, 0.07, 0.12, 'square')
        this.tone(990, 0.09, 0.1, 'square', 0.06)
        break
      case 'stars':
        this.tone(1568, 0.25, 0.1, 'sine')
        this.tone(2093, 0.3, 0.08, 'sine', 0.06)
        break
      case 'vortex':
        this.tone(900, 0.5, 0.14, 'sine', 0, 120)
        break
      case 'fireworks':
        this.burst(300, 1, 0.3, 0.3)
        this.burst(2000, 1, 0.2, 0.15, 0.2)
        this.burst(2400, 1, 0.2, 0.12, 0.35)
        break
      case 'lightning':
        this.burst(4000, 0.7, 0.18, 0.3)
        this.tone(80, 0.3, 0.25, 'sawtooth', 0.02, 40)
        break
      case 'inferno':
        this.burst(250, 0.8, 0.6, 0.35)
        break
      case 'blackhole':
        this.tone(320, 1.4, 0.3, 'sine', 0, 28)
        this.tone(160, 1.4, 0.18, 'triangle', 0.05, 20)
        this.burst(180, 0.6, 1.2, 0.2, 0.1)
        this.burst(3000, 0.8, 0.2, 0.25, 1.45)
        break
      case 'nuke':
        this.tone(1400, 0.22, 0.08, 'sine', 0, 500)
        this.boom(0.22, 0.9, 0.55)
        break
      case 'glitch':
        for (let i = 0; i < 7; i++) {
          this.tone(200 + Math.random() * 1800, 0.05, 0.1, 'square', i * 0.06)
        }
        this.burst(5000, 0.5, 0.12, 0.15, 0.2)
        break
    }
  }

  nukeFinale() {
    this.tone(1800, 1.2, 0.1, 'sine', 0.1, 260)
    this.tone(900, 0.12, 0.08, 'square', 0)
    this.tone(900, 0.12, 0.08, 'square', 0.3)
    this.tone(900, 0.12, 0.08, 'square', 0.6)
    this.boom(1.35, 2.8, 1)
    this.boom(1.6, 2.2, 0.6)
  }

  /** Deep drone that sinks in pitch while the table warps, then a bright collapse burst. */
  blackholeFinale() {
    this.tone(220, 3.1, 0.28, 'sine', 0, 30)
    this.tone(110, 3.1, 0.22, 'triangle', 0.05, 18)
    this.tone(55, 3.2, 0.2, 'sawtooth', 0.1, 25)
    this.burst(160, 0.5, 3, 0.18, 0.2)
    this.burst(4000, 1, 0.4, 0.35, 3.25)
    this.boom(3.25, 2.2, 0.8)
  }

  private boom(delay: number, dur: number, gain: number) {
    if (!this.ready() || !this.noise) return
    const ctx = this.ctx as AudioContext
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(1800, t)
    f.frequency.exponentialRampToValueAtTime(90, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(this.master as GainNode)
    src.start(t)
    src.stop(t + dur + 0.05)
    this.tone(70, dur * 0.7, gain * 0.6, 'sine', delay, 28)
  }

  foul() {
    this.tone(220, 0.18, 0.18, 'square')
    this.tone(160, 0.25, 0.18, 'square', 0.15)
  }

  turn() {
    this.tone(660, 0.08, 0.08, 'sine')
  }

  win() {
    ;[523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 0.18, 'triangle', i * 0.12))
  }

  lose() {
    ;[392, 330, 262].forEach((f, i) => this.tone(f, 0.4, 0.15, 'triangle', i * 0.16))
  }

  dispose() {
    void this.ctx?.close()
    this.ctx = null
  }
}
