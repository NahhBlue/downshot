import { planAIShot, type AIPlan } from './ai'
import { Sfx } from './audio'
import { BallSprites } from './ball-sprites'
import {
  BALL_R,
  FOOT_SPOT,
  FULL_H,
  FULL_W,
  HEAD_SPOT,
  HEAD_STRING_X,
  PHYS_DT,
  PLAYER_COLORS,
  RAIL,
  TABLE_H,
  TABLE_W,
} from './constants'
import { ballColor, getBallSet, getCue, getEffect, getTable } from './cosmetics'
import { POCKETS } from './geometry'
import { Particles } from './particles'
import {
  type Ball,
  type ShotEvents,
  allStopped,
  applyCueStrike,
  createEvents,
  isValidCuePlacement,
  stepPhysics,
} from './physics'
import { type GuideInfo, type SinkingBall, type View, buildTableCanvas, drawFrame } from './renderer'
import {
  type Difficulty,
  type Group,
  type MatchState,
  type Mode,
  type PlayerIndex,
  SOLIDS,
  STRIPES,
  applyOutcome,
  createMatch,
  evaluateShot,
  groupBalls,
  isOnEight,
  targetsFor,
} from './rules'
import type { SavedMatch, Settings } from './save'

export type Phase = 'idle' | 'placing' | 'aiming' | 'striking' | 'rolling' | 'ai' | 'over'

export interface EngineConfig {
  mode: Mode
  difficulty: Difficulty
  names: [string, string]
  tableId: string
  ballSetId: string
  cueIds: [string, string]
  effectIds: [string, string]
  settings: Settings
  resume?: SavedMatch | null
  breaker?: PlayerIndex
}

export interface ShotSummary {
  shooter: PlayerIndex
  humanShooter: boolean
  potted: number
  foul: boolean
  multiPot: number
  run: number
}

export interface GameResult {
  mode: Mode
  difficulty: Difficulty
  winner: PlayerIndex
  winnerName: string
  loserName: string
  reason: string
  humanWon: boolean | null
  breakAndRun: boolean
  flawless: boolean
  bestRun: number
  practiceShots?: number
  finale?: boolean
}

export interface EngineCallbacks {
  onSave?: (m: SavedMatch | null) => void
  onShot?: (s: ShotSummary) => void
  onGameOver?: (r: GameResult) => void
}

export interface HudPlayer {
  name: string
  group: Group | null
  isAI: boolean
  remaining: number[]
  color: string
  onEight: boolean
  fouls: number
}

export interface HudMessage {
  id: number
  text: string
  sub?: string
  tone: 'info' | 'foul' | 'good'
}

export interface HudState {
  mode: Mode
  difficulty: Difficulty
  phase: Phase
  current: PlayerIndex
  players: [HudPlayer, HudPlayer]
  isBreak: boolean
  ballInHand: boolean
  kitchenOnly: boolean
  needsCall: boolean
  calledPocket: number | null
  openTable: boolean
  power: number
  spinX: number
  spinY: number
  message: HudMessage | null
  aiThinking: boolean
  humanTurn: boolean
  practiceShots: number
  ballsLeft: number
  winner: PlayerIndex | null
  paused: boolean
}

interface AIState {
  stage: 'think' | 'place' | 'aim' | 'power' | 'hold'
  gen: Generator<void, AIPlan>
  plan: AIPlan | null
  t: number
  minThink: number
  startAim: number
  placeFrom: { x: number; y: number } | null
}

export const POCKET_NAMES = ['top-left', 'top-middle', 'top-right', 'bottom-left', 'bottom-middle', 'bottom-right']

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function shuffle<T>(arr: T[]) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function fitTable(availW: number, availH: number) {
  const vertical = availH > availW * 1.15
  const aspect = vertical ? FULL_H / FULL_W : FULL_W / FULL_H
  let w = availW
  let h = w / aspect
  if (h > availH) {
    h = availH
    w = h * aspect
  }
  return { cssW: Math.floor(w), cssH: Math.floor(h), vertical }
}

export class PoolEngine {
  balls: Ball[] = []
  match: MatchState
  phase: Phase = 'idle'

  private cfg: EngineConfig
  private cb: EngineCallbacks
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private view: View = { k: 1, vertical: false, shakeX: 0, shakeY: 0 }
  private dpr = 1
  private tableCanvas: HTMLCanvasElement | null = null
  private sprites: BallSprites
  private particles = new Particles()
  private sfx = new Sfx()
  private raf = 0
  private lastT = 0
  private acc = 0
  private time = 0
  private aim = 0
  private power = 0
  private spinX = 0
  private spinY = 0
  private pulling: { startX: number; startY: number } | null = null
  private pointerIsDown = false
  private touchAiming = false
  private placingPos = { x: HEAD_SPOT.x, y: HEAD_SPOT.y, valid: true }
  private hoverPocket: number | null = null
  private strike: { t: number; dur: number; angle: number; power: number; sx: number; sy: number; from: number } | null =
    null
  private strikePull = 0
  private events: ShotEvents = createEvents()
  private onTableBefore = new Set<number>()
  private lastPos = new Map<number, { x: number; y: number }>()
  private sinking: SinkingBall[] = []
  private ai: AIState | null = null
  private message: HudMessage | null = null
  private messageId = 0
  private shake = 0
  /** 8-ball pot with a finale-capable effect, held until the shot settles so we know if it won. */
  private pendingFinale: { x: number; y: number; kind: 'nuke' | 'blackhole'; color: string } | null = null
  private paused = false
  private cueAlpha = 0
  private stopTimer = 0
  private practiceShots = 0
  private guide: GuideInfo | null = null
  private listeners = new Set<() => void>()
  private snapshot: HudState
  private destroyed = false

  constructor(cfg: EngineConfig, cb: EngineCallbacks = {}) {
    this.cfg = cfg
    this.cb = cb
    this.sprites = new BallSprites(getBallSet(cfg.ballSetId))
    this.applySettings(cfg.settings)

    if (cfg.resume && cfg.resume.v === 1) {
      this.match = {
        ...cfg.resume.match,
        players: [
          { ...cfg.resume.match.players[0], isAI: false },
          { ...cfg.resume.match.players[1], isAI: cfg.resume.match.mode === 'ai' },
        ],
      }
      this.balls = cfg.resume.balls.map((b) => ({ id: b.id, x: b.x, y: b.y, vx: 0, vy: 0, active: b.active, top: 0, side: 0 }))
      for (const b of cfg.resume.balls) {
        if (b.rot && b.rot.length === 9) this.sprites.setRotation(b.id, b.rot)
      }
      const cue = this.cueBall()
      if (!cue.active) {
        cue.active = true
        this.match.ballInHand = true
        const spot = this.findFreeSpot(HEAD_SPOT.x, HEAD_SPOT.y, false)
        cue.x = spot.x
        cue.y = spot.y
      }
    } else {
      const breaker = cfg.breaker ?? 0
      this.match = createMatch(cfg.mode, cfg.difficulty, cfg.names, cfg.mode === 'practice' ? 0 : breaker)
      this.rackBalls()
    }
    this.aim = 0
    this.snapshot = this.buildHud()
    this.startTurn(true)
  }

  // ---------- public API ----------

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }

  getSnapshot = () => this.snapshot

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.particles.onImpact = (strength) => {
      const s = this.cfg.settings
      if (s.screenShake && !s.reduceMotion) this.shake = Math.max(this.shake, strength)
    }
    if (!this.raf) {
      this.lastT = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  resize(cssW: number, cssH: number, dpr: number, vertical: boolean) {
    if (!this.canvas) return
    this.dpr = Math.min(2, dpr || 1)
    const pxW = Math.max(1, Math.round(cssW * this.dpr))
    const pxH = Math.max(1, Math.round(cssH * this.dpr))
    this.canvas.width = pxW
    this.canvas.height = pxH
    this.view.vertical = vertical
    this.view.k = pxW / (vertical ? FULL_H : FULL_W)
    this.tableCanvas = buildTableCanvas(getTable(this.cfg.tableId), this.view.k)
    this.sprites.setPixelSize(BALL_R * 2 * this.view.k)
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.sfx.dispose()
    this.listeners.clear()
  }

  applySettings(s: Settings) {
    this.cfg.settings = s
    this.sfx.enabled = s.sound
    this.sfx.setVolume(s.volume)
    this.particles.intensity = s.effectsIntensity
    this.particles.calm = s.reduceMotion
    this.computeGuide()
  }

  setPaused(p: boolean) {
    this.paused = p
    if (p) this.pulling = null
    this.emit()
  }

  setSpin(x: number, y: number) {
    if (!this.isHumanTurn()) return
    const len = Math.hypot(x, y)
    const m = len > 0.85 ? 0.85 / len : 1
    this.spinX = x * m
    this.spinY = y * m
    this.emit()
  }

  setPowerFromBar(p: number) {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return
    this.power = Math.max(0, Math.min(1, p))
    this.emit()
  }

  releasePowerBar() {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return
    if (this.power > 0.02) this.shoot()
    else {
      this.power = 0
      this.emit()
    }
  }

  callPocket(id: number) {
    if (!this.needsCall()) return
    this.match.calledPocket = id
    this.sfx.turn()
    this.emit()
  }

  unlockAudio() {
    this.sfx.ensure()
  }

  // ---------- input ----------

  private toTable(cssX: number, cssY: number) {
    const X = cssX * this.dpr
    const Y = cssY * this.dpr
    const k = this.view.k
    if (this.view.vertical) return { x: Y / k - RAIL, y: FULL_H - RAIL - X / k }
    return { x: X / k - RAIL, y: Y / k - RAIL }
  }

  pointerDown(cssX: number, cssY: number, type: string, button: number) {
    this.sfx.ensure()
    if (this.paused || !this.isHumanTurn()) return
    const { x, y } = this.toTable(cssX, cssY)
    if (button === 2) {
      this.cancelPull()
      return
    }
    this.pointerIsDown = true
    if (this.phase === 'placing') {
      this.updatePlacing(x, y)
      return
    }
    if (this.phase !== 'aiming') return
    const cue = this.cueBall()
    if (this.match.ballInHand && Math.hypot(x - cue.x, y - cue.y) < BALL_R * 1.8) {
      this.phase = 'placing'
      this.updatePlacing(x, y)
      this.emit()
      return
    }
    if (this.needsCall()) {
      const p = this.pocketAt(x, y)
      if (p !== null) {
        this.callPocket(p)
        this.pointerIsDown = false
        return
      }
    }
    if (type === 'touch' || type === 'pen') {
      this.touchAiming = true
      this.setAimToward(x, y)
      return
    }
    this.pulling = { startX: x, startY: y }
    this.power = 0
    this.emit()
  }

  pointerMove(cssX: number, cssY: number, type: string) {
    if (this.paused || !this.isHumanTurn()) return
    const { x, y } = this.toTable(cssX, cssY)
    if (this.phase === 'placing') {
      if (type === 'mouse' || this.pointerIsDown) this.updatePlacing(x, y)
      return
    }
    if (this.phase !== 'aiming') return
    if (this.needsCall()) this.hoverPocket = this.pocketAt(x, y)
    if (this.pulling) {
      const dx = x - this.pulling.startX
      const dy = y - this.pulling.startY
      const pull = -(dx * Math.cos(this.aim) + dy * Math.sin(this.aim))
      const p = Math.max(0, Math.min(1, pull / 230))
      if (Math.abs(p - this.power) > 0.002) {
        this.power = p
        this.emit()
      }
      return
    }
    if (type === 'mouse' || this.touchAiming) this.setAimToward(x, y)
  }

  pointerUp(cssX: number, cssY: number) {
    const wasDown = this.pointerIsDown
    this.pointerIsDown = false
    this.touchAiming = false
    if (this.paused || !this.isHumanTurn()) return
    if (this.phase === 'placing' && wasDown) {
      const { x, y } = this.toTable(cssX, cssY)
      this.updatePlacing(x, y)
      if (this.placingPos.valid) this.placeCueBall()
      return
    }
    if (this.pulling) {
      this.pulling = null
      if (this.power > 0.03) this.shoot()
      else {
        this.power = 0
        this.emit()
      }
    }
  }

  cancelPull() {
    this.pulling = null
    this.pointerIsDown = false
    this.touchAiming = false
    if (this.phase === 'aiming') {
      this.power = 0
      this.emit()
    }
  }

  key(e: KeyboardEvent): boolean {
    if (this.paused || !this.isHumanTurn()) return false
    const fine = e.shiftKey ? 0.2 : 1.2
    const deg = Math.PI / 180
    if (this.phase === 'placing') {
      const step = e.shiftKey ? 2 : 8
      let { x, y } = this.placingPos
      if (e.key === 'ArrowLeft') x -= step
      else if (e.key === 'ArrowRight') x += step
      else if (e.key === 'ArrowUp') y -= step
      else if (e.key === 'ArrowDown') y += step
      else if (e.key === 'Enter' || e.key === ' ') {
        if (this.placingPos.valid) this.placeCueBall()
        return true
      } else return false
      this.updatePlacing(x, y)
      return true
    }
    if (this.phase !== 'aiming') return false
    if (e.key === 'ArrowLeft' || e.key === 'a') {
      this.aim -= fine * deg
      this.computeGuide()
      return true
    }
    if (e.key === 'ArrowRight' || e.key === 'd') {
      this.aim += fine * deg
      this.computeGuide()
      return true
    }
    if (e.key === 'ArrowUp' || e.key === 'w') {
      this.power = Math.min(1, this.power + 0.04)
      this.emit()
      return true
    }
    if (e.key === 'ArrowDown' || e.key === 's') {
      this.power = Math.max(0, this.power - 0.04)
      this.emit()
      return true
    }
    if (e.key === ' ' || e.key === 'Enter') {
      if (this.power > 0.02) this.shoot()
      else this.flash('Set power first (Up arrow or drag the power bar)', 'info')
      return true
    }
    if (/^[1-6]$/.test(e.key) && this.needsCall()) {
      this.callPocket(Number(e.key) - 1)
      return true
    }
    if (e.key === 'h' && this.match.ballInHand) {
      this.phase = 'placing'
      this.placingPos = { x: this.cueBall().x, y: this.cueBall().y, valid: true }
      this.emit()
      return true
    }
    return false
  }

  // ---------- turn flow ----------

  private cueBall() {
    return this.balls.find((b) => b.id === 0) as Ball
  }

  private activeSet() {
    return new Set(this.balls.filter((b) => b.active).map((b) => b.id))
  }

  isHumanTurn() {
    if (this.phase === 'over' || this.phase === 'idle') return false
    return !this.match.players[this.match.current].isAI
  }

  private needsCall() {
    if (this.match.mode === 'practice' || this.match.isBreak) return false
    if (this.match.players[this.match.current].isAI) return false
    return isOnEight(this.match, this.activeSet(), this.match.current)
  }

  private pocketAt(x: number, y: number) {
    let best: number | null = null
    let bd = 48
    for (const p of POCKETS) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < bd) {
        bd = d
        best = p.id
      }
    }
    return best
  }

  private setAimToward(x: number, y: number) {
    const cue = this.cueBall()
    const dx = x - cue.x
    const dy = y - cue.y
    if (dx * dx + dy * dy < 4) return
    this.aim = Math.atan2(dy, dx)
    this.computeGuide()
  }

  private updatePlacing(x: number, y: number) {
    const maxX = this.match.kitchenOnly ? HEAD_STRING_X : TABLE_W - BALL_R - 0.6
    const fx = Math.max(BALL_R + 0.6, Math.min(maxX, x))
    const cy = Math.max(BALL_R + 0.6, Math.min(TABLE_H - BALL_R - 0.6, y))
    this.placingPos = {
      x: fx,
      y: cy,
      valid: isValidCuePlacement(this.balls, fx, cy, this.match.kitchenOnly, HEAD_STRING_X),
    }
  }

  private placeCueBall() {
    const cue = this.cueBall()
    cue.x = this.placingPos.x
    cue.y = this.placingPos.y
    cue.active = true
    cue.vx = 0
    cue.vy = 0
    this.lastPos.set(0, { x: cue.x, y: cue.y })
    this.phase = 'aiming'
    if (this.match.isBreak) {
      const target = { x: FOOT_SPOT.x, y: FOOT_SPOT.y }
      this.aim = Math.atan2(target.y - cue.y, target.x - cue.x)
    }
    this.computeGuide()
    this.emit()
  }

  private findFreeSpot(px: number, py: number, kitchenOnly: boolean) {
    if (isValidCuePlacement(this.balls, px, py, kitchenOnly, HEAD_STRING_X)) return { x: px, y: py }
    for (let r = 4; r < 600; r += 4) {
      for (let a = 0; a < Math.PI * 2; a += 0.3) {
        const x = px + Math.cos(a) * r
        const y = py + Math.sin(a) * r
        if (isValidCuePlacement(this.balls, x, y, kitchenOnly, HEAD_STRING_X)) return { x, y }
      }
    }
    return { x: px, y: py }
  }

  private rackBalls() {
    const order = new Array<number>(15).fill(0)
    const solids = shuffle(SOLIDS.filter((id) => id !== 1))
    const stripes = shuffle(STRIPES)
    order[0] = 1
    order[4] = 8
    const cornerSolid = solids.pop() as number
    const cornerStripe = stripes.pop() as number
    if (Math.random() < 0.5) {
      order[10] = cornerSolid
      order[14] = cornerStripe
    } else {
      order[10] = cornerStripe
      order[14] = cornerSolid
    }
    const rest = shuffle([...solids, ...stripes])
    for (let i = 0; i < 15; i++) if (order[i] === 0) order[i] = rest.pop() as number

    const gap = 0.08
    const d = BALL_R * 2 + gap
    const balls: Ball[] = [
      { id: 0, x: HEAD_SPOT.x, y: HEAD_SPOT.y, vx: 0, vy: 0, active: true, top: 0, side: 0 },
    ]
    let idx = 0
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k <= r; k++) {
        balls.push({
          id: order[idx++],
          x: FOOT_SPOT.x + r * d * Math.cos(Math.PI / 6),
          y: TABLE_H / 2 + (k - r / 2) * d,
          vx: 0,
          vy: 0,
          active: true,
          top: 0,
          side: 0,
        })
      }
    }
    balls.sort((a, b) => a.id - b.id)
    this.balls = balls
    for (const b of balls) this.sprites.resetOrientation(b.id)
    this.lastPos.clear()
    this.sinking = []
    this.placingPos = { x: HEAD_SPOT.x, y: HEAD_SPOT.y, valid: true }
  }

  private startTurn(initial = false) {
    if (this.match.winner !== null) {
      this.phase = 'over'
      this.emit()
      return
    }
    this.power = 0
    this.spinX = 0
    this.spinY = 0
    this.pulling = null
    this.hoverPocket = null
    const cur = this.match.players[this.match.current]
    const cue = this.cueBall()
    if (this.match.ballInHand) {
      const pref = cue.active ? { x: cue.x, y: cue.y } : { x: HEAD_SPOT.x, y: HEAD_SPOT.y }
      if (this.match.kitchenOnly) pref.x = Math.min(pref.x, HEAD_SPOT.x)
      const spot = this.findFreeSpot(pref.x, pref.y, this.match.kitchenOnly)
      cue.x = spot.x
      cue.y = spot.y
      cue.active = true
      cue.vx = 0
      cue.vy = 0
      this.lastPos.set(0, { x: cue.x, y: cue.y })
      this.placingPos = { x: spot.x, y: spot.y, valid: true }
    }
    if (cur.isAI) {
      this.enterAI()
    } else if (this.match.ballInHand) {
      this.phase = 'placing'
    } else {
      this.phase = 'aiming'
    }
    if (this.match.isBreak) {
      this.aim = Math.atan2(FOOT_SPOT.y - cue.y, FOOT_SPOT.x - cue.x)
    }
    this.computeGuide()
    if (!initial) this.save()
    this.emit()
  }

  private enterAI() {
    this.phase = 'ai'
    this.ai = {
      stage: 'think',
      gen: planAIShot(this.balls, this.match, this.match.difficulty),
      plan: null,
      t: 0,
      minThink: 0.55 + Math.random() * 0.5,
      startAim: this.aim,
      placeFrom: null,
    }
  }

  private shoot() {
    if (this.phase !== 'aiming' || !this.isHumanTurn()) return
    if (this.needsCall() && this.match.calledPocket === null) {
      this.flash('Call your pocket first', 'foul', 'Tap or click the pocket you want the 8-ball in')
      this.power = 0
      this.emit()
      return
    }
    this.beginStrike(this.aim, this.power, this.spinX, this.spinY)
  }

  private beginStrike(angle: number, power: number, sx: number, sy: number) {
    this.strike = { t: 0, dur: 0.07 + (1 - power) * 0.08, angle, power, sx, sy, from: power * 110 }
    this.phase = 'striking'
    this.pulling = null
    this.guide = null
    this.emit()
  }

  private launch() {
    const s = this.strike
    if (!s) return
    const cue = this.cueBall()
    this.onTableBefore = this.activeSet()
    this.events = createEvents()
    applyCueStrike(cue, s.angle, s.power, s.sx, s.sy)
    this.sfx.cue(s.power)
    this.match.ballInHand = false
    this.match.kitchenOnly = false
    this.strike = null
    this.acc = 0
    this.stopTimer = 0
    this.phase = 'rolling'
    this.emit()
  }

  private hooks = {
    onBallHit: (_a: Ball, _b: Ball, speed: number) => this.sfx.clack(speed),
    onCushion: (_b: Ball, speed: number) => this.sfx.cushion(speed * 0.8),
    onPocket: (b: Ball, pocket: number) => this.onPocket(b, pocket),
  }

  private onPocket(b: Ball, pocketIdx: number) {
    const p = POCKETS[pocketIdx]
    this.sinking.push({ id: b.id, x: b.x, y: b.y, px: p.x, py: p.y, t: 0 })
    this.sfx.pocket()
    const ex = p.x + (TABLE_W / 2 - p.x) * 0.03
    const ey = p.y + (TABLE_H / 2 - p.y) * 0.08
    if (b.id === 0) {
      this.particles.scratch(ex, ey)
    } else {
      const shooter = this.match.current
      const eff = getEffect(this.cfg.effectIds[shooter])
      const color = ballColor(getBallSet(this.cfg.ballSetId), b.id)
      const hasFinale = eff.kind === 'nuke' || eff.kind === 'blackhole'
      if (hasFinale && b.id === 8 && this.cfg.settings.legendaryFinale) {
        this.pendingFinale = { x: ex, y: ey, kind: eff.kind as 'nuke' | 'blackhole', color }
      } else {
        this.particles.spawn(eff.kind, ex, ey, color, eff.palette)
        this.sfx.effect(eff.kind)
      }
    }
    if (this.cfg.settings.screenShake && !this.cfg.settings.reduceMotion) this.shake = Math.max(this.shake, 5)
  }

  /**
   * Plays a held 8-ball effect once the shot outcome is known.
   * Winning plays the full-table finale; otherwise the normal pot effect plays.
   * Returns true when a finale was launched (the results screen waits for it).
   */
  private firePendingFinale(won: boolean) {
    const f = this.pendingFinale
    this.pendingFinale = null
    if (!f) return false
    if (won) {
      if (f.kind === 'nuke') {
        this.particles.nuke(f.x, f.y, true)
        this.sfx.nukeFinale()
      } else {
        this.particles.blackholeFinale(f.x, f.y, f.color)
        this.sfx.blackholeFinale()
      }
      return true
    }
    this.particles.spawn(f.kind, f.x, f.y, f.color)
    this.sfx.effect(f.kind)
    return false
  }

  private respotEight() {
    const eight = this.balls.find((b) => b.id === 8)
    if (!eight) return
    this.sinking = this.sinking.filter((s) => s.id !== 8)
    eight.active = true
    eight.vx = 0
    eight.vy = 0
    for (let dx = 0; dx < 400; dx += 2) {
      for (const sign of [1, -1]) {
        const x = FOOT_SPOT.x + dx * sign
        if (x < BALL_R || x > TABLE_W - BALL_R) continue
        const clear = this.balls.every(
          (b) => !b.active || b.id === 8 || (b.x - x) ** 2 + (b.y - FOOT_SPOT.y) ** 2 >= (BALL_R * 2 + 0.5) ** 2,
        )
        if (clear) {
          eight.x = x
          eight.y = FOOT_SPOT.y
          this.lastPos.set(8, { x, y: FOOT_SPOT.y })
          return
        }
      }
    }
  }

  private settle() {
    const shooter = this.match.current
    const shooterName = this.match.players[shooter].name
    const humanShooter = !this.match.players[shooter].isAI
    const out = evaluateShot(this.match, this.onTableBefore, this.events)
    const multiPot = this.match.isBreak ? 0 : out.pottedCount

    if (this.match.mode === 'practice') {
      this.practiceShots++
      this.match = applyOutcome(this.match, out)
      const left = this.balls.filter((b) => b.active && b.id !== 0).length
      this.cb.onShot?.({ shooter: 0, humanShooter: true, potted: out.pottedCount, foul: out.foul, multiPot, run: this.match.currentRun })
      if (out.messages[0]) this.flash(out.messages[0].text, out.messages[0].tone)
      else if (out.pottedCount > 0) this.flash(`${left} ball${left === 1 ? '' : 's'} left`, 'good')
      if (out.foul) this.sfx.foul()
      const finale = this.firePendingFinale(left === 0)
      if (left === 0) {
        this.phase = 'over'
        this.match.winner = 0
        this.sfx.win()
        this.cb.onSave?.(null)
        this.cb.onGameOver?.({
          mode: 'practice',
          difficulty: this.match.difficulty,
          winner: 0,
          winnerName: this.match.players[0].name,
          loserName: '',
          reason: `Rack cleared in ${this.practiceShots} shots`,
          humanWon: true,
          breakAndRun: false,
          flawless: this.match.foulsBy[0] === 0,
          bestRun: this.match.bestRunBy[0],
          practiceShots: this.practiceShots,
          finale,
        })
        this.emit()
        return
      }
      this.match.current = 0
      this.startTurn()
      return
    }

    if (out.respotEight) this.respotEight()
    this.match = applyOutcome(this.match, out)

    if (out.rerack) this.rackBalls()

    this.cb.onShot?.({
      shooter,
      humanShooter,
      potted: out.pottedOwn,
      foul: out.foul,
      multiPot,
      run: this.match.currentRun,
    })

    const finale = this.firePendingFinale(out.gameOver && this.match.winner === shooter)

    if (out.gameOver && this.match.winner !== null) {
      const winner = this.match.winner
      const loser = (1 - winner) as PlayerIndex
      this.phase = 'over'
      const humanWon = this.match.mode === 'ai' ? winner === 0 : null
      if (humanWon === false) this.sfx.lose()
      else this.sfx.win()
      this.flash(`${this.match.players[winner].name} wins!`, 'good', out.endReason)
      this.cb.onSave?.(null)
      this.cb.onGameOver?.({
        mode: this.match.mode,
        difficulty: this.match.difficulty,
        winner,
        winnerName: this.match.players[winner].name,
        loserName: this.match.players[loser].name,
        reason: out.endReason,
        humanWon,
        breakAndRun: winner === this.match.breaker && this.match.shotsBy[loser] === 0,
        flawless: this.match.foulsBy[winner] === 0,
        bestRun: this.match.bestRunBy[winner],
        finale,
      })
      this.emit()
      return
    }

    const next = this.match.players[this.match.current]
    let main = ''
    let sub: string | undefined
    let tone: HudMessage['tone'] = 'info'
    if (out.assignedGroup) {
      main = `${shooterName} takes ${out.assignedGroup}`
      tone = 'good'
    }
    if (out.foul) {
      main = `Foul — ${out.foulReason}`
      tone = 'foul'
      sub = `${next.name} has ball in hand`
      this.sfx.foul()
    } else if (out.rerack) {
      main = out.messages[0]?.text ?? 'Re-rack'
      tone = 'foul'
      sub = `${next.name} breaks`
    } else if (this.match.current !== shooter) {
      if (!main) main = `${next.name}'s turn`
      else sub = `${next.name}'s turn`
      if (out.messages[0] && !out.assignedGroup) sub = out.messages[0].text
      this.sfx.turn()
    } else if (out.pottedOwn > 0) {
      if (!main) main = out.messages[0]?.text ?? (this.match.currentRun >= 3 ? `${this.match.currentRun} in a row!` : 'Nice shot!')
      tone = 'good'
      if (isOnEight(this.match, this.activeSet(), shooter)) sub = 'On the 8-ball — call your pocket'
    }
    if (main) this.flash(main, tone, sub)
    this.startTurn()
  }

  save() {
    if (this.match.winner !== null) return
    if (this.phase === 'rolling' || this.phase === 'striking') return
    const data: SavedMatch = {
      v: 1,
      match: this.match,
      balls: this.balls.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        active: b.active,
        rot: Array.from(this.sprites.getRotation(b.id)),
      })),
      savedAt: Date.now(),
    }
    this.cb.onSave?.(data)
  }

  private flash(text: string, tone: HudMessage['tone'], sub?: string) {
    this.message = { id: ++this.messageId, text, tone, sub }
    this.emit()
  }

  // ---------- guide ----------

  private computeGuide() {
    if (this.phase !== 'aiming' || !this.isHumanTurn() || this.cfg.settings.aimGuide === 'off') {
      this.guide = null
      return
    }
    const short = this.cfg.settings.aimGuide === 'short'
    const cue = this.cueBall()
    const dx = Math.cos(this.aim)
    const dy = Math.sin(this.aim)
    const D2 = (BALL_R * 2) ** 2
    let bestT = Infinity
    let hit: Ball | null = null
    for (const b of this.balls) {
      if (!b.active || b.id === 0) continue
      const fx = b.x - cue.x
      const fy = b.y - cue.y
      const proj = fx * dx + fy * dy
      if (proj <= 0) continue
      const perp2 = fx * fx + fy * fy - proj * proj
      if (perp2 > D2) continue
      const t = proj - Math.sqrt(D2 - perp2)
      if (t < bestT) {
        bestT = t
        hit = b
      }
    }
    let tw = Infinity
    let axis: 'x' | 'y' = 'x'
    const minB = BALL_R
    if (dx > 0) {
      const t = (TABLE_W - minB - cue.x) / dx
      if (t < tw) {
        tw = t
        axis = 'x'
      }
    }
    if (dx < 0) {
      const t = (minB - cue.x) / dx
      if (t < tw) {
        tw = t
        axis = 'x'
      }
    }
    if (dy > 0) {
      const t = (TABLE_H - minB - cue.y) / dy
      if (t < tw) {
        tw = t
        axis = 'y'
      }
    }
    if (dy < 0) {
      const t = (minB - cue.y) / dy
      if (t < tw) {
        tw = t
        axis = 'y'
      }
    }
    const maxLen = short ? 260 : Infinity
    if (hit && bestT <= tw) {
      const t = Math.max(0, bestT)
      const ex = cue.x + dx * Math.min(t, maxLen)
      const ey = cue.y + dy * Math.min(t, maxLen)
      if (t > maxLen) {
        this.guide = { cx: cue.x, cy: cue.y, ex, ey, hitId: null }
        return
      }
      const nx = (hit.x - ex) / (BALL_R * 2)
      const ny = (hit.y - ey) / (BALL_R * 2)
      const dot = dx * nx + dy * ny
      const tx = dx - dot * nx
      const ty = dy - dot * ny
      const tl = Math.hypot(tx, ty)
      const targets = targetsFor(this.match, this.activeSet(), this.match.current)
      const invalid = this.match.mode !== 'practice' && !this.match.isBreak && !targets.includes(hit.id)
      this.guide = {
        cx: cue.x,
        cy: cue.y,
        ex,
        ey,
        hitId: hit.id,
        invalid,
        objFrom: { x: hit.x, y: hit.y },
        objDir: { x: nx, y: ny, len: short ? 45 : 50 + 200 * Math.max(0, dot) },
        cueDir: tl > 0.01 ? { x: tx / tl, y: ty / tl, len: short ? 0 : 110 * tl } : undefined,
      }
      return
    }
    const t = Math.max(0, tw)
    const ex = cue.x + dx * Math.min(t, maxLen)
    const ey = cue.y + dy * Math.min(t, maxLen)
    this.guide = {
      cx: cue.x,
      cy: cue.y,
      ex,
      ey,
      hitId: null,
      bounce: !short && t <= maxLen ? { x: axis === 'x' ? -dx : dx, y: axis === 'y' ? -dy : dy, len: 120 } : undefined,
    }
  }

  // ---------- loop ----------

  private frame = (t: number) => {
    if (this.destroyed) return
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(0.05, Math.max(0, (t - this.lastT) / 1000))
    this.lastT = t
    if (!this.paused) this.update(dt)
    this.render()
  }

  private update(dt: number) {
    this.time += dt

    if (this.phase === 'striking' && this.strike) {
      this.strike.t += dt
      const p = Math.min(1, this.strike.t / this.strike.dur)
      this.strikePull = this.strike.from * (1 - p * p) - 2 * p
      if (p >= 1) this.launch()
    }

    if (this.phase === 'rolling') {
      this.acc += dt
      let steps = 0
      while (this.acc >= PHYS_DT && steps < 40) {
        stepPhysics(this.balls, PHYS_DT, this.events, this.hooks)
        this.acc -= PHYS_DT
        steps++
      }
      if (this.acc > PHYS_DT * 4) this.acc = 0
      if (allStopped(this.balls)) {
        this.stopTimer += dt
        if (this.stopTimer > 0.15) {
          this.phase = 'idle'
          this.settle()
        }
      } else {
        this.stopTimer = 0
      }
    }

    if (this.phase === 'ai') this.updateAI(dt)

    for (const b of this.balls) {
      const last = this.lastPos.get(b.id)
      if (b.active && last) {
        const dx = b.x - last.x
        const dy = b.y - last.y
        if ((dx !== 0 || dy !== 0) && dx * dx + dy * dy < 900) this.sprites.roll(b.id, dx, dy, BALL_R)
      }
      if (last) {
        last.x = b.x
        last.y = b.y
      } else this.lastPos.set(b.id, { x: b.x, y: b.y })
    }

    for (let i = this.sinking.length - 1; i >= 0; i--) {
      this.sinking[i].t += dt
      if (this.sinking[i].t > 0.3) this.sinking.splice(i, 1)
    }
    this.particles.update(dt)
    this.shake *= Math.exp(-9 * dt)
    if (this.shake < 0.05) this.shake = 0

    const cueVisible =
      this.phase === 'aiming' ||
      this.phase === 'striking' ||
      (this.phase === 'ai' && this.ai !== null && this.ai.stage !== 'think' && this.ai.stage !== 'place')
    const target = cueVisible ? 1 : 0
    this.cueAlpha += (target - this.cueAlpha) * Math.min(1, dt * (cueVisible ? 10 : 5))
  }

  private updateAI(dt: number) {
    const ai = this.ai
    if (!ai) return
    ai.t += dt
    if (ai.stage === 'think') {
      if (!ai.plan) {
        const start = performance.now()
        while (performance.now() - start < 7) {
          const r = ai.gen.next()
          if (r.done) {
            ai.plan = r.value
            break
          }
        }
      }
      if (ai.plan && ai.t >= ai.minThink) {
        const plan = ai.plan
        this.spinX = plan.spinX
        this.spinY = plan.spinY
        if (plan.calledPocket !== null && !this.match.isBreak) {
          this.match.calledPocket = plan.calledPocket
          this.flash(
            `${this.match.players[this.match.current].name} calls the 8 ${POCKET_NAMES[plan.calledPocket]}`,
            'info',
          )
        }
        ai.t = 0
        if (plan.cuePos) {
          const cue = this.cueBall()
          ai.placeFrom = { x: cue.x, y: cue.y }
          ai.stage = 'place'
        } else {
          ai.startAim = this.aim
          ai.stage = 'aim'
        }
        this.emit()
      }
      return
    }
    const plan = ai.plan as AIPlan
    if (ai.stage === 'place') {
      const p = Math.min(1, ai.t / 0.45)
      const e = easeInOut(p)
      const cue = this.cueBall()
      const from = ai.placeFrom ?? { x: cue.x, y: cue.y }
      const to = plan.cuePos ?? from
      cue.x = from.x + (to.x - from.x) * e
      cue.y = from.y + (to.y - from.y) * e
      this.lastPos.set(0, { x: cue.x, y: cue.y })
      if (p >= 1) {
        ai.stage = 'aim'
        ai.t = 0
        ai.startAim = this.aim
      }
      return
    }
    if (ai.stage === 'aim') {
      const dur = 0.75
      const p = Math.min(1, ai.t / dur)
      let delta = plan.angle - ai.startAim
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      this.aim = ai.startAim + delta * easeInOut(p)
      if (p >= 1) {
        this.aim = plan.angle
        ai.stage = 'power'
        ai.t = 0
      }
      return
    }
    if (ai.stage === 'power') {
      const p = Math.min(1, ai.t / 0.5)
      this.power = plan.power * easeInOut(p)
      this.emit()
      if (p >= 1) {
        ai.stage = 'hold'
        ai.t = 0
      }
      return
    }
    if (ai.stage === 'hold' && ai.t > 0.18) {
      this.ai = null
      this.beginStrike(plan.angle, plan.power, plan.spinX, plan.spinY)
    }
  }

  private render() {
    const ctx = this.ctx
    if (!ctx) return
    const cur = this.match.current
    const color = PLAYER_COLORS[cur]
    const showGlow =
      this.match.mode !== 'practice' &&
      !this.match.isBreak &&
      this.phase !== 'over' &&
      this.phase !== 'rolling' &&
      this.phase !== 'striking'
    let glowIds: number[] = []
    if (showGlow) {
      const onTable = this.activeSet()
      glowIds = targetsFor(this.match, onTable, cur)
    }
    const cueId = this.cfg.cueIds[cur]
    let cuePull = 0
    if (this.phase === 'striking') cuePull = this.strikePull
    else if (this.phase === 'rolling' || this.phase === 'idle') cuePull = -2
    else cuePull = this.power * 110

    this.view.shakeX = this.shake ? (Math.random() - 0.5) * this.shake * this.view.k : 0
    this.view.shakeY = this.shake ? (Math.random() - 0.5) * this.shake * this.view.k : 0

    drawFrame(
      ctx,
      {
        balls: this.balls,
        sprites: this.sprites,
        ballSet: getBallSet(this.cfg.ballSetId),
        cue: getCue(cueId),
        showCue: this.cueAlpha > 0.02,
        cueAlpha: this.cueAlpha,
        aimAngle: this.aim,
        cuePull,
        guide: this.guide,
        guideColor: color,
        glowIds,
        glowColor: color,
        time: this.time,
        placing:
          this.phase === 'placing'
            ? this.placingPos
            : null,
        kitchenOnly: this.match.kitchenOnly,
        pocketCall: {
          active: this.phase === 'aiming' && this.needsCall() && this.match.calledPocket === null,
          called: this.phase === 'over' ? null : this.match.calledPocket,
          color,
          hover: this.hoverPocket,
        },
        sinking: this.sinking,
        particles: this.particles,
      },
      this.view,
      this.tableCanvas,
    )
  }

  // ---------- hud ----------

  private buildHud(): HudState {
    const onTable = this.activeSet()
    const mk = (i: PlayerIndex): HudPlayer => {
      const p = this.match.players[i]
      return {
        name: p.name,
        group: p.group,
        isAI: p.isAI,
        remaining: p.group ? groupBalls(p.group).filter((id) => onTable.has(id)) : [],
        color: PLAYER_COLORS[i],
        onEight: isOnEight(this.match, onTable, i),
        fouls: this.match.foulsBy[i],
      }
    }
    return {
      mode: this.match.mode,
      difficulty: this.match.difficulty,
      phase: this.phase,
      current: this.match.current,
      players: [mk(0), mk(1)],
      isBreak: this.match.isBreak,
      ballInHand: this.match.ballInHand,
      kitchenOnly: this.match.kitchenOnly,
      needsCall: this.phase === 'aiming' && this.needsCall(),
      calledPocket: this.match.calledPocket,
      openTable: !this.match.players[0].group,
      power: this.power,
      spinX: this.spinX,
      spinY: this.spinY,
      message: this.message,
      aiThinking: this.phase === 'ai',
      humanTurn: this.isHumanTurn(),
      practiceShots: this.practiceShots,
      ballsLeft: [...onTable].filter((id) => id !== 0).length,
      winner: this.match.winner,
      paused: this.paused,
    }
  }

  private emit() {
    this.snapshot = this.buildHud()
    this.listeners.forEach((l) => l())
  }
}

