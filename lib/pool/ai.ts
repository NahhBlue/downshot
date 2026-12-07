import {
  BALL_E,
  BALL_R,
  FOOT_SPOT,
  HEAD_STRING_X,
  MAX_SPEED,
  TABLE_H,
  TABLE_W,
  speedToPower,
  speedToTravel,
} from './constants'
import {
  POCKETS,
  cushionPathClear,
  distPointSeg,
  nearestPocket,
  rayExitParam,
} from './geometry'
import { type Ball, cloneBalls, isValidCuePlacement, simulateShot } from './physics'
import {
  type Difficulty,
  type MatchState,
  type PlayerIndex,
  applyOutcome,
  evaluateShot,
  isOnEight,
  targetsFor,
} from './rules'

export interface AIPlan {
  angle: number
  power: number
  spinX: number
  spinY: number
  calledPocket: number | null
  cuePos: { x: number; y: number } | null
}

interface Profile {
  angleErr: number
  powerErr: number
  topK: number
  powerMults: number[]
  spins: [number, number][]
  randomAngles: number
  position: boolean
  safety: boolean
  sloppy: number
}

const PROFILES: Record<Difficulty, Profile> = {
  easy: {
    angleErr: 2.4,
    powerErr: 0.14,
    topK: 3,
    powerMults: [1.5],
    spins: [[0, 0]],
    randomAngles: 0,
    position: false,
    safety: false,
    sloppy: 0.4,
  },
  medium: {
    angleErr: 0.95,
    powerErr: 0.07,
    topK: 4,
    powerMults: [1.35],
    spins: [[0, 0]],
    randomAngles: 10,
    position: false,
    safety: false,
    sloppy: 0.1,
  },
  hard: {
    angleErr: 0.32,
    powerErr: 0.035,
    topK: 6,
    powerMults: [1.15, 1.55],
    spins: [
      [0, 0],
      [0, -0.5],
    ],
    randomAngles: 18,
    position: true,
    safety: true,
    sloppy: 0,
  },
  insane: {
    angleErr: 0.05,
    powerErr: 0.01,
    topK: 9,
    powerMults: [1.1, 1.4, 1.8],
    spins: [
      [0, 0],
      [0, 0.55],
      [0, -0.55],
    ],
    randomAngles: 28,
    position: true,
    safety: true,
    sloppy: 0,
  },
}

export interface Candidate {
  target: number
  pocket: number
  angle: number
  speed: number
  ease: number
}

function gauss() {
  let u = 0
  let v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function ballPathClear(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  balls: Ball[],
  exclude: number[],
  clearance = BALL_R * 2 - 0.4,
) {
  for (const b of balls) {
    if (!b.active || exclude.includes(b.id)) continue
    if (distPointSeg(b.x, b.y, ax, ay, bx, by) < clearance) return false
  }
  return true
}

/** Finds the best direction to send an object ball into a pocket, or null if the pocket is blocked. */
function pocketLine(tb: Ball, pocketIdx: number, balls: Ball[]) {
  const p = POCKETS[pocketIdx]
  const base = Math.atan2(p.y - tb.y, p.x - tb.x)
  const dist = Math.hypot(p.x - tb.x, p.y - tb.y)
  const spread = Math.atan2(36, Math.max(dist, 1))
  const steps = 13
  const passing: number[] = []
  for (let i = 0; i < steps; i++) {
    const a = base - spread + (2 * spread * i) / (steps - 1)
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const t = rayExitParam(tb.x, tb.y, ux, uy)
    if (!Number.isFinite(t)) continue
    const ex = tb.x + ux * t
    const ey = tb.y + uy * t
    const np = nearestPocket(ex, ey)
    if (np.index !== pocketIdx || np.dist > 32) continue
    if (!cushionPathClear(tb.x, tb.y, ex, ey, 0.5)) continue
    if (!ballPathClear(tb.x, tb.y, ex, ey, balls, [tb.id, 0])) continue
    passing.push(a)
  }
  if (!passing.length) return null
  const a = passing[Math.floor(passing.length / 2)]
  const width = passing.length / steps
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const t = rayExitParam(tb.x, tb.y, ux, uy)
  return { ux, uy, dist: t, width }
}

export function findCandidates(balls: Ball[], cx: number, cy: number, targets: number[]): Candidate[] {
  const out: Candidate[] = []
  for (const id of targets) {
    const tb = balls.find((b) => b.id === id && b.active)
    if (!tb) continue
    for (let pi = 0; pi < POCKETS.length; pi++) {
      const line = pocketLine(tb, pi, balls)
      if (!line) continue
      const gx = tb.x - line.ux * BALL_R * 2
      const gy = tb.y - line.uy * BALL_R * 2
      const vx = gx - cx
      const vy = gy - cy
      const d1 = Math.hypot(vx, vy)
      if (d1 < 1) continue
      const ax = vx / d1
      const ay = vy / d1
      const cos = ax * line.ux + ay * line.uy
      if (cos < 0.22) continue
      if (!ballPathClear(cx, cy, gx, gy, balls, [0, id])) continue
      if (!cushionPathClear(cx, cy, gx, gy, 0.5)) continue
      const vObj = speedToTravel(line.dist + 20, 80)
      const vContact = vObj / ((cos * (1 + BALL_E)) / 2)
      const v0 = speedToTravel(d1, vContact)
      let ease = cos * cos * (1 / (1 + d1 / 800)) * (1 / (1 + line.dist / 650)) * (0.4 + 0.6 * line.width)
      if (v0 > MAX_SPEED) ease *= 0.25
      out.push({ target: id, pocket: pi, angle: Math.atan2(ay, ax), speed: Math.min(v0, MAX_SPEED), ease })
    }
  }
  out.sort((a, b) => b.ease - a.ease)
  return out
}

function activeSet(balls: Ball[]) {
  return new Set(balls.filter((b) => b.active).map((b) => b.id))
}

function cueOf(balls: Ball[]) {
  return balls.find((b) => b.id === 0) as Ball
}

function scoreResult(
  simBalls: Ball[],
  ev: ReturnType<typeof simulateShot>['ev'],
  match: MatchState,
  onTableBefore: Set<number>,
  called: number | null,
  profile: Profile,
) {
  const me = match.current
  const tmp: MatchState = { ...match, calledPocket: called }
  const out = evaluateShot(tmp, onTableBefore, ev)
  if (out.gameOver) return out.winner === me ? 10000 : -10000
  if (out.foul) return -600
  const after = applyOutcome(tmp, out)
  const onAfter = activeSet(simBalls)
  const cue = cueOf(simBalls)
  if (!out.switchTurn) {
    let s = 400 + out.pottedOwn * 40
    if (profile.position && cue.active) {
      const next = findCandidates(simBalls, cue.x, cue.y, targetsFor(after, onAfter, me))
      s += next.length ? next[0].ease * 320 : -160
    }
    return s
  }
  let s = -80
  if (profile.safety && cue.active) {
    const opp = (1 - me) as PlayerIndex
    const oc = findCandidates(simBalls, cue.x, cue.y, targetsFor(after, onAfter, opp))
    s += oc.length ? -oc[0].ease * 260 : 120
  }
  return s
}

function breakPlan(balls: Ball[], difficulty: Difficulty): AIPlan {
  const yOff = difficulty === 'insane' ? (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * 140
  const cuePos = { x: HEAD_STRING_X - 8, y: TABLE_H / 2 + yOff }
  let apex = balls[1]
  let bd = Infinity
  for (const b of balls) {
    if (!b.active || b.id === 0) continue
    const d = (b.x - FOOT_SPOT.x) ** 2 + (b.y - FOOT_SPOT.y) ** 2
    if (d < bd) {
      bd = d
      apex = b
    }
  }
  const angle = Math.atan2(apex.y - cuePos.y, apex.x - cuePos.x) + gauss() * 0.004
  const power = { easy: 0.78, medium: 0.88, hard: 0.95, insane: 1 }[difficulty]
  return { angle, power: Math.min(1, power + gauss() * 0.02), spinX: 0, spinY: 0, calledPocket: null, cuePos }
}

function chooseCuePlacement(balls: Ball[], match: MatchState) {
  const onTable = activeSet(balls)
  const targets = targetsFor(match, onTable, match.current)
  let best: { x: number; y: number; score: number } | null = null
  for (const id of targets) {
    const tb = balls.find((b) => b.id === id && b.active)
    if (!tb) continue
    for (let pi = 0; pi < POCKETS.length; pi++) {
      const line = pocketLine(tb, pi, balls)
      if (!line) continue
      const gx = tb.x - line.ux * BALL_R * 2
      const gy = tb.y - line.uy * BALL_R * 2
      for (const dist of [80, 140, 210]) {
        for (const off of [0, 0.22, -0.22]) {
          const c = Math.cos(off)
          const s = Math.sin(off)
          const dx = line.ux * c - line.uy * s
          const dy = line.ux * s + line.uy * c
          const x = gx - dx * dist
          const y = gy - dy * dist
          if (!isValidCuePlacement(balls, x, y, match.kitchenOnly, HEAD_STRING_X)) continue
          if (!ballPathClear(x, y, gx, gy, balls, [0, id])) continue
          if (!cushionPathClear(x, y, gx, gy, 0.5)) continue
          const score =
            Math.cos(off) ** 2 * (1 / (1 + dist / 800)) * (1 / (1 + line.dist / 650)) * (0.4 + 0.6 * line.width) +
            (off !== 0 ? 0.02 : 0)
          if (!best || score > best.score) best = { x, y, score }
        }
      }
    }
  }
  if (best) return { x: best.x, y: best.y }
  for (let i = 0; i < 400; i++) {
    const x = BALL_R + 2 + Math.random() * ((match.kitchenOnly ? HEAD_STRING_X : TABLE_W) - BALL_R * 2 - 4)
    const y = BALL_R + 2 + Math.random() * (TABLE_H - BALL_R * 2 - 4)
    if (isValidCuePlacement(balls, x, y, match.kitchenOnly, HEAD_STRING_X)) return { x, y }
  }
  return { x: HEAD_STRING_X - 40, y: TABLE_H / 2 }
}

function withNoise(plan: AIPlan, profile: Profile): AIPlan {
  return {
    ...plan,
    angle: plan.angle + (gauss() * profile.angleErr * Math.PI) / 180,
    power: Math.max(0.05, Math.min(1, plan.power * (1 + gauss() * profile.powerErr))),
  }
}

/**
 * Plans an AI shot. Implemented as a generator so the planner can spread
 * its physics simulations across animation frames without blocking the UI.
 */
export function* planAIShot(balls0: Ball[], match: MatchState, difficulty: Difficulty): Generator<void, AIPlan> {
  const profile = PROFILES[difficulty]
  const balls = cloneBalls(balls0)
  const cue = cueOf(balls)

  if (match.isBreak) return breakPlan(balls, difficulty)

  let cuePos: { x: number; y: number } | null = null
  if (match.ballInHand || !cue.active) {
    cuePos = chooseCuePlacement(balls, match)
    cue.x = cuePos.x
    cue.y = cuePos.y
    cue.active = true
    cue.vx = 0
    cue.vy = 0
    yield
  }

  const onTable = activeSet(balls)
  const me = match.current
  const targets = targetsFor(match, onTable, me)
  const onEight = isOnEight(match, onTable, me)
  const cands = findCandidates(balls, cue.x, cue.y, targets)
  yield

  if (difficulty === 'easy') {
    if (cands.length) {
      const pick =
        Math.random() < profile.sloppy ? cands[Math.floor(Math.random() * Math.min(3, cands.length))] : cands[0]
      return withNoise(
        {
          angle: pick.angle,
          power: speedToPower(Math.min(MAX_SPEED, pick.speed * profile.powerMults[0])),
          spinX: 0,
          spinY: 0,
          calledPocket: onEight ? pick.pocket : null,
          cuePos,
        },
        profile,
      )
    }
    const tb = balls.find((b) => b.active && targets.includes(b.id))
    const angle = tb ? Math.atan2(tb.y - cue.y, tb.x - cue.x) : Math.random() * Math.PI * 2
    const np = tb ? nearestPocket(tb.x, tb.y).index : 0
    return withNoise({ angle, power: 0.45, spinX: 0, spinY: 0, calledPocket: onEight ? np : null, cuePos }, profile)
  }

  let best: (AIPlan & { score: number }) | null = null
  for (const c of cands.slice(0, profile.topK)) {
    const called = onEight ? c.pocket : null
    for (const pm of profile.powerMults) {
      for (const [sx, sy] of profile.spins) {
        const power = speedToPower(Math.min(MAX_SPEED, c.speed * pm))
        const res = simulateShot(balls, c.angle, power, sx, sy)
        const score = scoreResult(res.balls, res.ev, match, onTable, called, profile)
        if (!best || score > best.score) {
          best = { angle: c.angle, power, spinX: sx, spinY: sy, calledPocket: called, cuePos, score }
        }
        yield
      }
    }
  }

  if ((!best || best.score < 150) && profile.randomAngles > 0) {
    const eightBall = balls.find((b) => b.id === 8 && b.active)
    for (let i = 0; i < profile.randomAngles; i++) {
      let angle = (i / profile.randomAngles) * Math.PI * 2 + Math.random() * 0.1
      const aimAt = targets.length ? balls.find((b) => b.id === targets[i % targets.length] && b.active) : null
      if (aimAt && i % 2 === 0) {
        angle = Math.atan2(aimAt.y - cue.y, aimAt.x - cue.x) + (Math.random() - 0.5) * 0.12
      }
      for (const power of [0.38, 0.62]) {
        const res = simulateShot(balls, angle, power, 0, 0)
        let called: number | null = null
        if (onEight) {
          const sunk = res.ev.pocketed.find((p) => p.id === 8)
          called = sunk ? sunk.pocket : eightBall ? nearestPocket(eightBall.x, eightBall.y).index : 0
        }
        const score = scoreResult(res.balls, res.ev, match, onTable, called, profile)
        if (!best || score > best.score) {
          best = { angle, power, spinX: 0, spinY: 0, calledPocket: called, cuePos, score }
        }
        yield
      }
    }
  }

  if (!best) {
    const tb = balls.find((b) => b.active && targets.includes(b.id))
    const angle = tb ? Math.atan2(tb.y - cue.y, tb.x - cue.x) : 0
    const np = tb ? nearestPocket(tb.x, tb.y).index : 0
    return withNoise({ angle, power: 0.5, spinX: 0, spinY: 0, calledPocket: onEight ? np : null, cuePos }, profile)
  }

  const { score: _score, ...plan } = best
  return withNoise(plan, profile)
}
