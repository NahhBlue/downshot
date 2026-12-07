/**
 * Particle system for pot effects.
 *
 * Everything here is drawn in table coordinates (the renderer sets up the
 * transform). Effects are composed from a handful of primitives:
 *   - particles  : sparks, confetti, flames, smoke, glyphs, spiral streams
 *   - rings      : expanding or contracting circles
 *   - bolts      : lightning segments
 *   - holes      : black hole cores with an accretion disk
 *   - warps      : screen-space gravitational lensing (Black Hole finale)
 *   - missiles   : incoming strike for the Tactical Nuke
 *   - reticles   : target lock shown before the big nuke lands
 *   - slices     : RGB tear bars for System Glitch
 *   - delayed    : callbacks scheduled on the effect timeline
 */
import type { EffectKind } from './cosmetics'
import { applyWarp } from './warp'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ParticleKind = 'dot' | 'spark' | 'rect' | 'star' | 'pixel' | 'flame' | 'smoke' | 'glyph'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  kind: ParticleKind
  rot: number
  vr: number
  drag: number
  /** Character drawn by 'glyph' particles. */
  ch?: string
  /** When set, the particle orbits inward instead of moving by velocity. */
  spiral?: { cx: number; cy: number; ang: number; rad: number; speed: number }
}

interface Ring {
  x: number
  y: number
  r: number
  /** Radius change per second. Negative values make the ring contract. */
  vr: number
  life: number
  max: number
  color: string
  width: number
}

interface Bolt {
  pts: [number, number][]
  life: number
  max: number
  color: string
}

interface Delayed {
  t: number
  fn: () => void
}

interface Hole {
  x: number
  y: number
  /** Base radius of the event horizon. */
  r: number
  life: number
  max: number
  color: string
  /** Finale holes open slower, grow over time, and collapse with a bang. */
  finale?: boolean
}

interface Warp {
  x: number
  y: number
  life: number
  max: number
  /** Radius of strongest pull, in table units. */
  reach: number
  /** Time when the singularity collapses and the warp snaps back. */
  collapseAt: number
}

interface Missile {
  sx: number
  sy: number
  tx: number
  ty: number
  life: number
  max: number
  scale: number
}

interface Reticle {
  x: number
  y: number
  r: number
  life: number
  max: number
}

interface Slice {
  x: number
  y: number
  w: number
  h: number
  color: string
  life: number
  max: number
  jitter: number
}

// ---------------------------------------------------------------------------
// Helpers and palettes
// ---------------------------------------------------------------------------

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)]
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

const FIRE = ['#FFFFFF', '#FFE08A', '#FF9A1F', '#FF4D1A', '#B3200E'] as const
const FIRE_TRAIL = FIRE.slice(1)
const SMOKE = ['#5B5048', '#3D3631', '#7A6A5C'] as const
const GLITCH = ['#FF2A6D', '#05D9E8', '#FFFFFF'] as const
const GLYPHS = '01#%&@$!?<>/'
const ACCRETION = ['#FFD9A0', '#FFFFFF', '#FF8A3D'] as const

/** Hard cap so heavy effects can't tank the frame rate. */
const MAX_PARTICLES = 1600

/** Black Hole finale timeline (seconds). */
const BH_FINALE = {
  /** Warp starts building after the hole opens. */
  warpStart: 0.35,
  /** Singularity collapses and everything snaps back. */
  collapse: 3.2,
  /** How long the snap-back takes. */
  snap: 0.14,
}

// ---------------------------------------------------------------------------
// Particle system
// ---------------------------------------------------------------------------

export class Particles {
  particles: Particle[] = []
  rings: Ring[] = []
  bolts: Bolt[] = []
  delayed: Delayed[] = []
  holes: Hole[] = []
  warps: Warp[] = []
  missiles: Missile[] = []
  reticles: Reticle[] = []
  slices: Slice[] = []

  /** Full-screen flash overlay (0..1). */
  flash = 0
  flashDecay = 2
  flashColor = '#FFF4D6'

  /** Particle count multiplier from the "Effect intensity" setting. */
  intensity = 1
  /** Caps flashes and warps for players who prefer reduced motion. */
  calm = false
  /** Called when an effect wants to shake the camera; strength is in table units. */
  onImpact?: (strength: number) => void

  get active() {
    return (
      this.particles.length > 0 ||
      this.rings.length > 0 ||
      this.bolts.length > 0 ||
      this.delayed.length > 0 ||
      this.holes.length > 0 ||
      this.warps.length > 0 ||
      this.missiles.length > 0 ||
      this.reticles.length > 0 ||
      this.slices.length > 0 ||
      this.flash > 0
    )
  }

  clear() {
    this.particles = []
    this.rings = []
    this.bolts = []
    this.delayed = []
    this.holes = []
    this.warps = []
    this.missiles = []
    this.reticles = []
    this.slices = []
    this.flash = 0
  }

  // -------------------------------------------------------------------------
  // Primitive builders
  // -------------------------------------------------------------------------

  private add(p: Partial<Particle> & { x: number; y: number }) {
    if (this.particles.length >= MAX_PARTICLES) return
    const particle: Particle = {
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      size: 3,
      color: '#fff',
      kind: 'dot',
      rot: 0,
      vr: 0,
      drag: 2,
      ...p,
    }
    if (particle.kind === 'glyph' && !particle.ch) particle.ch = pick(GLYPHS.split(''))
    this.particles.push(particle)
  }

  /** Radial burst of `n` particles (scaled by intensity) with random speed in `opts.speed`. */
  private burst(x: number, y: number, n: number, opts: Partial<Particle> & { speed: [number, number] }, colors: readonly string[]) {
    const count = Math.round(n * this.intensity)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const s = rand(opts.speed[0], opts.speed[1])
      this.add({
        ...opts,
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color: pick(colors),
        rot: Math.random() * Math.PI * 2,
        vr: rand(-8, 8),
        max: (opts.max ?? 1) * rand(0.7, 1.2),
      })
    }
  }

  /** Particles that orbit inward toward (x, y), like matter falling into a hole. */
  private spiralIn(x: number, y: number, n: number, radius: [number, number], colors: readonly string[], life: [number, number]) {
    const count = Math.round(n * this.intensity)
    for (let i = 0; i < count; i++) {
      this.add({
        x,
        y,
        kind: 'dot',
        size: rand(1.2, 3),
        color: pick(colors),
        max: rand(life[0], life[1]),
        spiral: { cx: x, cy: y, ang: Math.random() * Math.PI * 2, rad: rand(radius[0], radius[1]), speed: rand(2.5, 5.5) },
      })
    }
  }

  private setFlash(rawAmount: number, decay: number, color = '#FFF4D6') {
    const amount = this.calm ? Math.min(rawAmount, 0.12) : rawAmount
    if (amount >= this.flash) {
      this.flash = amount
      this.flashDecay = decay
      this.flashColor = color
    }
  }

  private after(t: number, fn: () => void) {
    this.delayed.push({ t, fn })
  }

  ring(x: number, y: number, color: string, opts: Partial<Ring> = {}) {
    this.rings.push({ x, y, r: 6, vr: 260, life: 0, max: 0.6, color, width: 3, ...opts })
  }

  private makeBolt(x: number, y: number, angle: number, len: number, color: string): Bolt {
    const pts: [number, number][] = [[x, y]]
    const segs = 7
    for (let i = 1; i <= segs; i++) {
      const t = (i / segs) * len
      const jitter = i === segs ? 0 : rand(-14, 14)
      pts.push([x + Math.cos(angle) * t - Math.sin(angle) * jitter, y + Math.sin(angle) * t + Math.cos(angle) * jitter])
    }
    return { pts, life: 0, max: 0.28, color }
  }

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  /** Grey puff and red ring when the cue ball is scratched. */
  scratch(x: number, y: number) {
    this.burst(x, y, 22, { speed: [20, 90], kind: 'smoke', size: 10, max: 1.1, drag: 1.5 }, ['#9aa3ad', '#6b737c'])
    this.ring(x, y, '#E5484D', { vr: 160, max: 0.5, width: 2 })
  }

  /** Plays the standard (non-finale) version of a pot effect. */
  spawn(kind: EffectKind, x: number, y: number, ballColor: string, palette?: string[]) {
    const colors = palette && palette.length ? palette : [ballColor, '#ffffff']
    switch (kind) {
      case 'sparks':
        this.burst(x, y, 46, { speed: [140, 520], kind: 'spark', size: 2, max: 0.6, drag: 3.2 }, [ballColor, '#FFF6D6', '#ffffff'])
        this.ring(x, y, ballColor, { vr: 200, max: 0.35, width: 2 })
        break
      case 'shockwave':
        this.ring(x, y, ballColor, { vr: 320, max: 0.7, width: 5 })
        this.after(0.1, () => this.ring(x, y, '#ffffff', { vr: 260, max: 0.6, width: 2 }))
        this.after(0.2, () => this.ring(x, y, ballColor, { vr: 200, max: 0.5, width: 2 }))
        this.burst(x, y, 14, { speed: [60, 160], kind: 'dot', size: 2.5, max: 0.5 }, [ballColor])
        break
      case 'confetti':
        this.burst(x, y, 70, { speed: [120, 420], kind: 'rect', size: 5, max: 1.6, drag: 2.4 }, colors)
        break
      case 'pixels':
        this.burst(x, y, 40, { speed: [80, 300], kind: 'pixel', size: 6, max: 0.9, drag: 2.6 }, [ballColor, '#ffffff', ballColor])
        break
      case 'stars':
        this.burst(x, y, 22, { speed: [90, 300], kind: 'star', size: 7, max: 1.1, drag: 2.4 }, colors)
        this.ring(x, y, colors[0], { vr: 220, max: 0.4, width: 2 })
        break
      case 'vortex': {
        const n = Math.round(60 * this.intensity)
        for (let i = 0; i < n; i++) {
          this.add({
            x,
            y,
            kind: 'dot',
            size: rand(1.5, 3.5),
            color: i % 3 === 0 ? '#ffffff' : ballColor,
            max: rand(0.7, 1.1),
            spiral: { cx: x, cy: y, ang: (i / n) * Math.PI * 6, rad: rand(40, 90), speed: rand(5, 9) },
          })
        }
        this.ring(x, y, ballColor, { r: 80, vr: -110, max: 0.7, width: 2 })
        break
      }
      case 'fireworks': {
        this.burst(x, y, 50, { speed: [160, 440], kind: 'spark', size: 2, max: 0.9, drag: 2.2 }, colors)
        for (let i = 0; i < 3; i++) {
          const ox = x + rand(-90, 90)
          const oy = y + rand(-90, 90)
          const c = pick(colors)
          this.after(0.18 + i * 0.16, () => {
            this.burst(ox, oy, 34, { speed: [80, 260], kind: 'spark', size: 2, max: 0.8, drag: 2.4 }, [c, '#ffffff'])
            this.ring(ox, oy, c, { vr: 180, max: 0.35, width: 2 })
          })
        }
        break
      }
      case 'lightning': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + rand(-0.3, 0.3)
          this.bolts.push(this.makeBolt(x, y, a, rand(70, 140), pick(colors)))
        }
        this.after(0.12, () => {
          for (let i = 0; i < 4; i++) {
            this.bolts.push(this.makeBolt(x, y, Math.random() * Math.PI * 2, rand(60, 110), pick(colors)))
          }
        })
        this.burst(x, y, 24, { speed: [120, 380], kind: 'spark', size: 1.5, max: 0.4, drag: 3 }, colors)
        this.ring(x, y, '#ffffff', { vr: 380, max: 0.25, width: 3 })
        break
      }
      case 'inferno':
        this.burst(x, y, 60, { speed: [40, 220], kind: 'flame', size: 9, max: 0.9, drag: 1.6 }, colors)
        this.burst(x, y, 20, { speed: [200, 420], kind: 'spark', size: 1.6, max: 0.6, drag: 2.8 }, ['#FFE08A', '#ffffff'])
        this.ring(x, y, colors[1], { vr: 240, max: 0.45, width: 4 })
        break
      case 'blackhole':
        this.blackhole(x, y, ballColor)
        break
      case 'nuke':
        this.nuke(x, y, false)
        break
      case 'glitch':
        this.glitch(x, y, ballColor)
        break
    }
  }

  /** Small singularity at the pocket that swallows a stream of light, then pops. */
  blackhole(x: number, y: number, ballColor: string) {
    const max = 1.6
    this.holes.push({ x, y, r: 18, life: 0, max, color: ballColor })
    this.spiralIn(x, y, 110, [70, 190], [ballColor, ...ACCRETION], [1, 1.45])
    this.ring(x, y, '#FFFFFF', { r: 170, vr: -130, max: 1.1, width: 1.2 })
    this.after(0.35, () => this.ring(x, y, ballColor, { r: 130, vr: -100, max: 1, width: 1.5 }))
    this.after(max - 0.12, () => {
      this.burst(x, y, 48, { speed: [220, 640], kind: 'spark', size: 2, max: 0.5, drag: 3 }, ['#FFFFFF', ballColor, '#FFD9A0'])
      this.ring(x, y, '#FFFFFF', { vr: 560, max: 0.4, width: 3 })
      this.setFlash(0.22, 2.4, '#E9F1FF')
      this.onImpact?.(5)
    })
  }

  /**
   * Black Hole finale for winning on the 8-ball.
   * The singularity opens, then space itself bends: the whole table is dragged
   * toward the pocket and twisted while light streams in. At the peak it
   * collapses, everything snaps back, and a blinding burst rolls outward.
   */
  blackholeFinale(x: number, y: number, ballColor: string) {
    const { collapse, snap } = BH_FINALE
    const stream = [ballColor, ...ACCRETION]

    this.holes.push({ x, y, r: 26, life: 0, max: collapse + snap, color: ballColor, finale: true })
    this.warps.push({ x, y, life: 0, max: collapse + snap, reach: 260, collapseAt: collapse })

    // Continuous streams of matter pulled in from across the table.
    for (let t = 0.1; t < collapse - 0.4; t += 0.07) {
      const progress = t / collapse
      this.after(t, () => this.spiralIn(x, y, 10 + progress * 14, [180, 640], stream, [1.3, 1.9]))
    }

    // Contracting rings sell the inward pull.
    for (const t of [0.4, 1.1, 1.8, 2.4]) {
      this.after(t, () => this.ring(x, y, '#FFFFFF', { r: 460, vr: -330, max: 1.3, width: 1.4 }))
    }

    // Low rumble that builds toward the collapse.
    for (let k = 0; k < 6; k++) this.after(0.4 + k * 0.45, () => this.onImpact?.(2 + k * 1.4))

    // Collapse and outburst.
    this.after(collapse + snap * 0.6, () => {
      this.setFlash(0.95, 0.85, '#EAF2FF')
      this.onImpact?.(28)
      this.ring(x, y, '#FFFFFF', { vr: 1600, max: 1, width: 10 })
      this.after(0.08, () => this.ring(x, y, ballColor, { vr: 1150, max: 1.1, width: 6 }))
      this.after(0.18, () => this.ring(x, y, '#8FB8FF', { vr: 700, max: 1.4, width: 14 }))
      this.burst(x, y, 180, { speed: [300, 1400], kind: 'spark', size: 2.4, max: 1, drag: 2 }, ['#FFFFFF', '#CFE0FF', ballColor])
      this.burst(x, y, 90, { speed: [60, 420], kind: 'dot', size: 2.6, max: 1.4, drag: 1.6 }, stream)
      this.after(0.3, () => this.onImpact?.(14))
      this.after(0.65, () => this.onImpact?.(7))
    })
  }

  /** `big` is the full-table finale used when the 8-ball wins the game. */
  nuke(x: number, y: number, big: boolean) {
    const lead = big ? 0.75 : 0
    const flight = big ? 0.6 : 0.22
    if (big) this.reticles.push({ x, y, r: 110, life: 0, max: lead + flight })
    const sx = x - (big ? 260 : 110)
    const sy = y - (big ? 560 : 240)
    const launch = () => this.missiles.push({ sx, sy, tx: x, ty: y, life: 0, max: flight, scale: big ? 1.5 : 0.8 })
    if (lead > 0) this.after(lead, launch)
    else launch()
    this.after(lead + flight, () => this.detonate(x, y, big))
  }

  private detonate(x: number, y: number, big: boolean) {
    const s = big ? 1 : 0.4
    this.setFlash(big ? 1 : 0.35, big ? 0.7 : 2.6)
    this.onImpact?.(big ? 30 : 7)
    if (big) {
      this.after(0.25, () => this.onImpact?.(22))
      this.after(0.55, () => this.onImpact?.(14))
      this.after(0.9, () => this.onImpact?.(8))
    }
    this.burst(x, y, big ? 170 : 50, { speed: [40 * s, 520 * s], kind: 'flame', size: big ? 26 : 11, max: big ? 1.7 : 0.8, drag: 1.4 }, FIRE)
    this.burst(x, y, big ? 140 : 30, { speed: [320 * s, 1300 * s], kind: 'spark', size: big ? 2.6 : 1.8, max: big ? 1 : 0.5, drag: 2.2 }, ['#FFFFFF', '#FFE08A', '#FF9A1F'])
    this.ring(x, y, '#FFFFFF', { vr: big ? 1500 : 520, max: big ? 1.1 : 0.5, width: big ? 12 : 4 })
    this.after(0.08, () => this.ring(x, y, '#FF9A1F', { vr: big ? 1100 : 380, max: big ? 1.2 : 0.55, width: big ? 8 : 3 }))
    this.after(0.2, () => this.ring(x, y, '#B8AFA6', { vr: big ? 520 : 200, max: big ? 1.8 : 0.8, width: big ? 18 : 6 }))
    this.after(0.12, () =>
      this.burst(x, y, big ? 110 : 26, { speed: [30, big ? 300 : 110], kind: 'smoke', size: big ? 38 : 14, max: big ? 2.8 : 1.3, drag: 1.1 }, SMOKE),
    )
    if (big) {
      // Secondary explosions scattered across the table.
      for (let i = 0; i < 6; i++) {
        const a = rand(0, Math.PI * 2)
        const d = rand(160, 420)
        const ox = x + Math.cos(a) * d
        const oy = y + Math.sin(a) * d
        this.after(0.3 + i * 0.14, () => {
          this.burst(ox, oy, 36, { speed: [40, 260], kind: 'flame', size: 14, max: 0.9, drag: 1.6 }, FIRE)
          this.ring(ox, oy, '#FFE08A', { vr: 340, max: 0.45, width: 3 })
        })
      }
    }
  }

  /** RGB tear bars, pixel debris and stray code characters. */
  glitch(x: number, y: number, ballColor: string) {
    const n = Math.round(22 * this.intensity)
    const colors = [...GLITCH, ballColor]
    for (let i = 0; i < n; i++) {
      this.after(rand(0, 0.5), () =>
        this.slices.push({
          x: x + rand(-170, 170),
          y: y + rand(-120, 120),
          w: rand(40, 240),
          h: rand(2, 14),
          color: pick(colors),
          life: 0,
          max: rand(0.1, 0.28),
          jitter: rand(6, 26),
        }),
      )
    }
    this.burst(x, y, 34, { speed: [60, 260], kind: 'pixel', size: 6, max: 0.8, drag: 2.6 }, GLITCH)
    this.burst(x, y, 26, { speed: [40, 180], kind: 'glyph', size: 14, max: 1.1, drag: 2 }, ['#05D9E8', '#FF2A6D', '#FFFFFF'])
    this.ring(x - 4, y, '#FF2A6D', { vr: 300, max: 0.4, width: 3 })
    this.ring(x + 4, y, '#05D9E8', { vr: 300, max: 0.4, width: 3 })
    this.after(0.18, () => this.setFlash(0.12, 4, '#05D9E8'))
    this.after(0.34, () => this.setFlash(0.1, 4, '#FF2A6D'))
  }

  // -------------------------------------------------------------------------
  // Simulation
  // -------------------------------------------------------------------------

  update(rawDt: number) {
    // Guard against negative/NaN deltas (e.g. first rAF frame), which would corrupt positions.
    const dt = Number.isFinite(rawDt) ? Math.max(0, rawDt) : 0

    for (let i = this.delayed.length - 1; i >= 0; i--) {
      const d = this.delayed[i]
      d.t -= dt
      if (d.t <= 0) {
        this.delayed.splice(i, 1)
        d.fn()
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life += dt
      if (p.life >= p.max) {
        this.particles.splice(i, 1)
        continue
      }
      if (p.spiral) {
        // Angular speed rises as the radius shrinks (conservation of angular momentum, roughly).
        const s = p.spiral
        s.ang += s.speed * dt * (1 + 60 / (s.rad + 10))
        s.rad = Math.max(0, s.rad - s.rad * 2.2 * dt)
        p.x = s.cx + Math.cos(s.ang) * s.rad
        p.y = s.cy + Math.sin(s.ang) * s.rad
        continue
      }
      const f = Math.exp(-p.drag * dt)
      p.vx *= f
      p.vy *= f
      if (p.kind === 'flame' || p.kind === 'smoke') p.vy -= 30 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]
      r.life += dt
      r.r = Math.max(0, r.r + r.vr * dt)
      if (r.life >= r.max) this.rings.splice(i, 1)
    }

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i]
      m.life += dt
      if (m.life >= m.max) {
        this.missiles.splice(i, 1)
        continue
      }
      const { x, y } = this.missilePos(m)
      this.add({ x, y, kind: 'flame', size: 7 * m.scale, max: 0.35, color: pick(FIRE_TRAIL), drag: 4 })
      this.add({ x, y, kind: 'smoke', size: 6 * m.scale, max: 0.7, color: pick(SMOKE), drag: 3 })
    }

    // Simple timed primitives: advance life and drop when expired.
    for (const list of [this.bolts, this.holes, this.warps, this.reticles, this.slices] as { life: number; max: number }[][]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].life += dt
        if (list[i].life >= list[i].max) list.splice(i, 1)
      }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - this.flashDecay * dt)
  }

  private missilePos(m: Missile) {
    // Accelerating approach so the strike feels like it's diving in.
    const t = (m.life / m.max) ** 1.6
    return { x: m.sx + (m.tx - m.sx) * t, y: m.sy + (m.ty - m.sy) * t }
  }

  /** Current event-horizon radius for a hole, following its open/grow/collapse curve. */
  private holeRadius(h: Hole) {
    if (h.finale) {
      const { collapse, snap } = BH_FINALE
      const open = easeOut(clamp01(h.life / 0.5))
      const grow = 1 + 0.7 * clamp01((h.life - 0.5) / (collapse - 0.5))
      const shrink = h.life > collapse ? Math.max(0, 1 - (h.life - collapse) / snap) : 1
      return h.r * open * grow * shrink
    }
    const t = h.life / h.max
    const grow = easeOut(Math.min(1, h.life / 0.25))
    const shrink = t > 0.86 ? Math.max(0, 1 - (t - 0.86) / 0.14) : 1
    return h.r * grow * shrink
  }

  /** Warp strength 0..1 for a finale warp at its current time. */
  private warpAmount(w: Warp) {
    const { warpStart, snap } = BH_FINALE
    let amount: number
    if (w.life < warpStart) amount = 0
    else if (w.life < w.collapseAt) amount = easeInOut(clamp01((w.life - warpStart) / (w.collapseAt - warpStart - 0.2)))
    else amount = Math.max(0, 1 - (w.life - w.collapseAt) / snap)
    return this.calm ? amount * 0.35 : amount
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  /**
   * Draw order matters:
   *  1. effects that should be bent by gravity (rings, sparks, flames, ...)
   *  2. the warp, which distorts everything already on the canvas
   *  3. black hole cores, missiles and flash, which sit on top undistorted
   */
  draw(ctx: CanvasRenderingContext2D) {
    if (!this.active) return
    ctx.save()
    this.drawReticles(ctx)
    this.drawRings(ctx)
    ctx.globalCompositeOperation = 'lighter'
    this.drawBolts(ctx)
    this.drawSlices(ctx)
    this.drawParticles(ctx)
    ctx.restore()

    this.drawWarps(ctx)

    ctx.save()
    this.drawHoles(ctx)
    this.drawMissiles(ctx)
    if (this.flash > 0) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = Math.min(1, this.flash)
      ctx.fillStyle = this.flashColor
      ctx.fillRect(-5000, -5000, 10000, 10000)
    }
    ctx.restore()
  }

  private drawReticles(ctx: CanvasRenderingContext2D) {
    for (const r of this.reticles) {
      const t = r.life / r.max
      const rad = r.r * (1 - 0.6 * easeOut(t)) + 18
      ctx.save()
      ctx.translate(r.x, r.y)
      ctx.rotate(r.life * 2.2)
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(r.life * 26)
      ctx.strokeStyle = '#FF3B30'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(0, 0, rad, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(0, 0, rad * 0.55, 0, Math.PI * 2)
      ctx.stroke()
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * rad * 0.7, Math.sin(a) * rad * 0.7)
        ctx.lineTo(Math.cos(a) * (rad + 14), Math.sin(a) * (rad + 14))
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D) {
    for (const r of this.rings) {
      const t = r.life / r.max
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.strokeStyle = r.color
      ctx.lineWidth = r.width * (1 - t * 0.6)
      ctx.beginPath()
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  private drawBolts(ctx: CanvasRenderingContext2D) {
    for (const b of this.bolts) {
      const t = b.life / b.max
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.strokeStyle = b.color
      ctx.lineWidth = 2.5 * (1 - t) + 0.5
      ctx.lineJoin = 'round'
      ctx.beginPath()
      b.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
      ctx.stroke()
      // Soft outer glow pass.
      ctx.globalAlpha *= 0.35
      ctx.lineWidth = 7
      ctx.stroke()
    }
  }

  private drawSlices(ctx: CanvasRenderingContext2D) {
    for (const s of this.slices) {
      const t = s.life / s.max
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.85
      ctx.fillStyle = s.color
      const off = (Math.random() - 0.5) * s.jitter
      ctx.fillRect(s.x - s.w / 2 + off, s.y, s.w, s.h)
      ctx.globalAlpha *= 0.4
      ctx.fillRect(s.x - s.w / 2 - off * 1.6, s.y + s.h + 2, s.w * 0.6, Math.max(1, s.h * 0.4))
    }
  }

  /** Expects 'lighter' compositing on entry; switches temporarily for opaque kinds. */
  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const t = p.life / p.max
      const fade = Math.max(0, 1 - t)
      ctx.fillStyle = p.color
      ctx.strokeStyle = p.color
      switch (p.kind) {
        case 'smoke':
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = fade * 0.35
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size * (0.6 + t), 0, Math.PI * 2)
          ctx.fill()
          ctx.globalCompositeOperation = 'lighter'
          break
        case 'dot':
          ctx.globalAlpha = fade
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
          break
        case 'spark':
          ctx.globalAlpha = fade
          ctx.lineWidth = p.size
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04)
          ctx.stroke()
          break
        case 'rect':
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = fade
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
          ctx.restore()
          ctx.globalCompositeOperation = 'lighter'
          break
        case 'pixel':
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = fade
          ctx.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.size * fade + 2, p.size * fade + 2)
          ctx.globalCompositeOperation = 'lighter'
          break
        case 'glyph':
          ctx.globalAlpha = fade
          ctx.font = `bold ${p.size}px ui-monospace, monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(p.ch ?? '0', p.x + (Math.random() < 0.15 ? rand(-4, 4) : 0), p.y)
          break
        case 'star': {
          ctx.globalAlpha = fade
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          const s = p.size * (0.6 + 0.4 * fade)
          ctx.beginPath()
          for (let k = 0; k < 10; k++) {
            const rr = k % 2 === 0 ? s : s * 0.42
            const a = (k / 10) * Math.PI * 2
            if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
            else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
          }
          ctx.closePath()
          ctx.fill()
          ctx.restore()
          break
        }
        case 'flame': {
          ctx.globalAlpha = fade
          const s = Math.max(0.1, p.size * (1 - t * 0.7))
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s)
          g.addColorStop(0, p.color)
          g.addColorStop(1, 'rgba(0,0,0,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(p.x, p.y, s, 0, Math.PI * 2)
          ctx.fill()
          break
        }
      }
    }
  }

  /** Converts each warp centre to device pixels and bends the canvas around it. */
  private drawWarps(ctx: CanvasRenderingContext2D) {
    if (!this.warps.length) return
    const m = ctx.getTransform()
    const pxPerUnit = Math.hypot(m.a, m.b)
    for (const w of this.warps) {
      const p = m.transformPoint(new DOMPoint(w.x, w.y))
      applyWarp(ctx, p.x, p.y, this.warpAmount(w), w.reach * pxPerUnit)
    }
  }

  private drawHoles(ctx: CanvasRenderingContext2D) {
    for (const h of this.holes) {
      const r = this.holeRadius(h)
      if (r <= 0.5) continue
      const diskScale = h.finale ? 1.25 : 1

      // Hot glow around the horizon.
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 1
      const g = ctx.createRadialGradient(h.x, h.y, r, h.x, h.y, r * 3.4)
      g.addColorStop(0, 'rgba(255,170,90,0.55)')
      g.addColorStop(0.4, 'rgba(255,120,60,0.18)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(h.x, h.y, r * 3.4, 0, Math.PI * 2)
      ctx.fill()

      // Tilted accretion disk: several spinning arcs squashed vertically.
      ctx.save()
      ctx.translate(h.x, h.y)
      ctx.scale(1, 0.42)
      ctx.lineCap = 'round'
      for (let k = 0; k < 4; k++) {
        const a0 = h.life * (7 - k) + k * 1.7
        ctx.strokeStyle = k % 2 ? '#FFD9A0' : h.color
        ctx.lineWidth = (3.4 - k * 0.6) * diskScale
        ctx.globalAlpha = 0.9 - k * 0.15
        ctx.beginPath()
        ctx.arc(0, 0, r * (1.35 + k * 0.32) * diskScale, a0, a0 + Math.PI * 1.25)
        ctx.stroke()
      }
      ctx.restore()

      // Event horizon with a thin photon ring.
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000000'
      ctx.beginPath()
      ctx.arc(h.x, h.y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,230,200,0.75)'
      ctx.lineWidth = h.finale ? 2 : 1.2
      ctx.stroke()
    }
  }

  private drawMissiles(ctx: CanvasRenderingContext2D) {
    ctx.globalCompositeOperation = 'source-over'
    for (const m of this.missiles) {
      const { x, y } = this.missilePos(m)
      const ang = Math.atan2(m.ty - m.sy, m.tx - m.sx)
      const s = m.scale
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ang)
      ctx.globalAlpha = 1
      // Body
      ctx.fillStyle = '#C9CED6'
      ctx.beginPath()
      ctx.moveTo(14 * s, 0)
      ctx.quadraticCurveTo(8 * s, -5 * s, -14 * s, -4.5 * s)
      ctx.lineTo(-14 * s, 4.5 * s)
      ctx.quadraticCurveTo(8 * s, 5 * s, 14 * s, 0)
      ctx.fill()
      // Fins
      ctx.fillStyle = '#E5484D'
      ctx.beginPath()
      ctx.moveTo(-8 * s, -4 * s)
      ctx.lineTo(-16 * s, -9 * s)
      ctx.lineTo(-15 * s, -3 * s)
      ctx.moveTo(-8 * s, 4 * s)
      ctx.lineTo(-16 * s, 9 * s)
      ctx.lineTo(-15 * s, 3 * s)
      ctx.fill()
      // Warning band
      ctx.fillStyle = '#F2C14E'
      ctx.fillRect(2 * s, -4.6 * s, 2.5 * s, 9.2 * s)
      ctx.restore()
    }
  }
}
