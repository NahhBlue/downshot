import {
  BALL_E,
  BALL_R,
  CUSHION_E,
  CUSHION_FRICTION,
  DRAG,
  DRAW_TRANSFER,
  FOOT_SPOT,
  HEAD_SPOT,
  PHYS_DT,
  ROLL_DECEL,
  SIDE_SPIN_K,
  TABLE_H,
  TABLE_W,
  TOP_SPIN_K,
  powerToSpeed,
} from './constants'
import { CUSHIONS, capturePocket, isInsidePlayfield } from './geometry'

export interface Ball {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  active: boolean
  top: number
  side: number
}

export interface ShotEvents {
  firstContact: number | null
  railAfterContact: boolean
  railBalls: Set<number>
  pocketed: { id: number; pocket: number }[]
}

export interface PhysicsHooks {
  onBallHit?: (a: Ball, b: Ball, speed: number) => void
  onCushion?: (b: Ball, speed: number) => void
  onPocket?: (b: Ball, pocket: number) => void
}

export const createEvents = (): ShotEvents => ({
  firstContact: null,
  railAfterContact: false,
  railBalls: new Set(),
  pocketed: [],
})

const D = BALL_R * 2
const D2 = D * D
const SAFE_MIN = BALL_R + 1.5
const SAFE_MAX_X = TABLE_W - BALL_R - 1.5
const SAFE_MAX_Y = TABLE_H - BALL_R - 1.5

export function stepPhysics(balls: Ball[], dt: number, ev: ShotEvents, hooks?: PhysicsHooks) {
  const n = balls.length

  for (let i = 0; i < n; i++) {
    const b = balls[i]
    if (!b.active) continue
    const sp2 = b.vx * b.vx + b.vy * b.vy
    if (sp2 > 0) {
      const sp = Math.sqrt(sp2)
      const dec = (ROLL_DECEL + DRAG * sp) * dt
      if (dec >= sp) {
        b.vx = 0
        b.vy = 0
      } else {
        const f = (sp - dec) / sp
        b.vx *= f
        b.vy *= f
        b.x += b.vx * dt
        b.y += b.vy * dt
      }
    }
    if (b.id === 0) {
      b.top *= 1 - 1.4 * dt
      b.side *= 1 - 0.8 * dt
      if (Math.abs(b.top) < 0.5) b.top = 0
      if (Math.abs(b.side) < 0.5) b.side = 0
    }
  }

  for (let i = 0; i < n; i++) {
    const a = balls[i]
    if (!a.active) continue
    for (let j = i + 1; j < n; j++) {
      const c = balls[j]
      if (!c.active) continue
      const dx = c.x - a.x
      if (dx > D || dx < -D) continue
      const dy = c.y - a.y
      if (dy > D || dy < -D) continue
      const d2 = dx * dx + dy * dy
      if (d2 >= D2) continue
      let dist = Math.sqrt(d2)
      let nx: number
      let ny: number
      if (dist < 1e-6) {
        nx = 1
        ny = 0
        dist = 0
      } else {
        nx = dx / dist
        ny = dy / dist
      }
      const overlap = (D - dist) / 2
      a.x -= nx * overlap
      a.y -= ny * overlap
      c.x += nx * overlap
      c.y += ny * overlap

      const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny
      if (rel <= 0) continue

      const cue = a.id === 0 ? a : c.id === 0 ? c : null
      const isFirst = cue !== null && ev.firstContact === null
      let preX = 0
      let preY = 0
      if (isFirst && cue) {
        const s = Math.hypot(cue.vx, cue.vy)
        if (s > 0) {
          preX = cue.vx / s
          preY = cue.vy / s
        }
      }

      const imp = (rel * (1 + BALL_E)) / 2
      a.vx -= imp * nx
      a.vy -= imp * ny
      c.vx += imp * nx
      c.vy += imp * ny

      if (isFirst && cue) {
        ev.firstContact = cue === a ? c.id : a.id
        if (cue.top !== 0) {
          cue.vx += preX * cue.top * DRAW_TRANSFER
          cue.vy += preY * cue.top * DRAW_TRANSFER
          cue.top = 0
        }
      }
      hooks?.onBallHit?.(a, c, rel)
    }
  }

  for (let i = 0; i < n; i++) {
    const b = balls[i]
    if (!b.active) continue
    if (b.x > SAFE_MIN && b.x < SAFE_MAX_X && b.y > SAFE_MIN && b.y < SAFE_MAX_Y) continue
    for (let s = 0; s < CUSHIONS.length; s++) {
      const seg = CUSHIONS[s]
      const sx = seg.bx - seg.ax
      const sy = seg.by - seg.ay
      const len2 = sx * sx + sy * sy
      let t = ((b.x - seg.ax) * sx + (b.y - seg.ay) * sy) / len2
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const qx = seg.ax + sx * t
      const qy = seg.ay + sy * t
      const dx = b.x - qx
      const dy = b.y - qy
      const d2 = dx * dx + dy * dy
      if (d2 >= BALL_R * BALL_R || d2 < 1e-9) continue
      const dist = Math.sqrt(d2)
      const nx = dx / dist
      const ny = dy / dist
      b.x = qx + nx * BALL_R
      b.y = qy + ny * BALL_R
      const vn = b.vx * nx + b.vy * ny
      if (vn >= 0) continue

      const speed = Math.hypot(b.vx, b.vy)
      const inX = speed > 0 ? b.vx / speed : 0
      const inY = speed > 0 ? b.vy / speed : 0

      const tx = b.vx - vn * nx
      const ty = b.vy - vn * ny
      const outN = -vn * CUSHION_E
      b.vx = nx * outN + tx * CUSHION_FRICTION
      b.vy = ny * outN + ty * CUSHION_FRICTION

      if (b.id === 0) {
        if (b.side !== 0) {
          b.vx += -inY * b.side * 0.25
          b.vy += inX * b.side * 0.25
          b.side *= 0.4
        }
        b.top *= 0.6
      }

      if (ev.firstContact !== null) ev.railAfterContact = true
      if (b.id !== 0) ev.railBalls.add(b.id)
      hooks?.onCushion?.(b, -vn)
    }
  }

  for (let i = 0; i < n; i++) {
    const b = balls[i]
    if (!b.active) continue
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) {
      b.x = b.id === 0 ? HEAD_SPOT.x : FOOT_SPOT.x
      b.y = TABLE_H / 2
      b.vx = 0
      b.vy = 0
      continue
    }
    const p = capturePocket(b.x, b.y)
    if (p >= 0) {
      b.active = false
      ev.pocketed.push({ id: b.id, pocket: p })
      hooks?.onPocket?.(b, p)
    }
  }
}

export function allStopped(balls: Ball[]) {
  for (const b of balls) {
    if (b.active && (b.vx !== 0 || b.vy !== 0)) return false
  }
  return true
}

export function cloneBalls(balls: Ball[]): Ball[] {
  return balls.map((b) => ({ ...b }))
}

export function applyCueStrike(cue: Ball, angle: number, power: number, spinX: number, spinY: number) {
  const speed = powerToSpeed(power)
  cue.vx = Math.cos(angle) * speed
  cue.vy = Math.sin(angle) * speed
  cue.top = spinY * speed * TOP_SPIN_K
  cue.side = spinX * speed * SIDE_SPIN_K
}

export function simulateShot(
  balls: Ball[],
  angle: number,
  power: number,
  spinX: number,
  spinY: number,
  maxTime = 12,
) {
  const sim = cloneBalls(balls)
  const cue = sim.find((b) => b.id === 0)
  const ev = createEvents()
  if (!cue || !cue.active) return { balls: sim, ev }
  applyCueStrike(cue, angle, power, spinX, spinY)
  const steps = Math.ceil(maxTime / PHYS_DT)
  for (let i = 0; i < steps; i++) {
    stepPhysics(sim, PHYS_DT, ev)
    if ((i & 7) === 0 && allStopped(sim)) break
  }
  return { balls: sim, ev }
}

export function isValidCuePlacement(balls: Ball[], x: number, y: number, kitchenOnly: boolean, headX: number) {
  if (!isInsidePlayfield(x, y)) return false
  if (kitchenOnly && x > headX) return false
  for (const b of balls) {
    if (!b.active || b.id === 0) continue
    if ((b.x - x) ** 2 + (b.y - y) ** 2 < (D + 0.5) ** 2) return false
  }
  return true
}
