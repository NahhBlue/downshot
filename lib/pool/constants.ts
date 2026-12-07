export const TABLE_W = 1000
export const TABLE_H = 500
export const BALL_R = 11.5
export const RAIL = 52
export const FULL_W = TABLE_W + RAIL * 2
export const FULL_H = TABLE_H + RAIL * 2

export const HEAD_STRING_X = TABLE_W * 0.25
export const HEAD_SPOT = { x: TABLE_W * 0.25, y: TABLE_H / 2 }
export const FOOT_SPOT = { x: TABLE_W * 0.73, y: TABLE_H / 2 }

export const MAX_SPEED = 2400
export const PHYS_DT = 1 / 400
export const ROLL_DECEL = 190
export const DRAG = 0.18
export const BALL_E = 0.95
export const CUSHION_E = 0.76
export const CUSHION_FRICTION = 0.97

export const TOP_SPIN_K = 0.9
export const SIDE_SPIN_K = 0.6
export const DRAW_TRANSFER = 0.5

export const PLAYER_COLORS = ['#F2B544', '#4CC9F0'] as const

export function powerToSpeed(power: number) {
  const p = Math.max(0, Math.min(1, power))
  return MAX_SPEED * Math.pow(p, 1.25)
}

export function speedToPower(speed: number) {
  const s = Math.max(0, Math.min(MAX_SPEED, speed))
  return Math.pow(s / MAX_SPEED, 1 / 1.25)
}

/** Distance a ball travels before stopping from speed v under the friction model. */
export function stoppingDistance(v: number) {
  if (v <= 0) return 0
  return v / DRAG - (ROLL_DECEL / (DRAG * DRAG)) * Math.log(1 + (DRAG * v) / ROLL_DECEL)
}

/** Initial speed required to travel `dist` and still be moving at `endSpeed`. */
export function speedToTravel(dist: number, endSpeed = 0) {
  const target = dist + stoppingDistance(endSpeed)
  let lo = endSpeed
  let hi = 9000
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) / 2
    if (stoppingDistance(mid) < target) lo = mid
    else hi = mid
  }
  return hi
}
