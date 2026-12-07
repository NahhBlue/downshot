import { BALL_R, HEAD_STRING_X, TABLE_H as H, TABLE_W as W } from './constants'

export interface Seg {
  ax: number
  ay: number
  bx: number
  by: number
}

export interface Pocket {
  id: number
  x: number
  y: number
  r: number
  capture: number
  kind: 'corner' | 'side'
}

export const CORNER_GAP = 36
export const SIDE_GAP = 24
export const JAW_DEPTH = 16
export const CORNER_JAW = 19
export const SIDE_JAW = 4
export const OUT_MARGIN = 7

export const POCKETS: Pocket[] = [
  { id: 0, x: -8, y: -8, r: 26, capture: 16, kind: 'corner' },
  { id: 1, x: W / 2, y: -14, r: 23, capture: 13, kind: 'side' },
  { id: 2, x: W + 8, y: -8, r: 26, capture: 16, kind: 'corner' },
  { id: 3, x: -8, y: H + 8, r: 26, capture: 16, kind: 'corner' },
  { id: 4, x: W / 2, y: H + 14, r: 23, capture: 13, kind: 'side' },
  { id: 5, x: W + 8, y: H + 8, r: 26, capture: 16, kind: 'corner' },
]

const CG = CORNER_GAP
const SG = SIDE_GAP
const JD = JAW_DEPTH
const CJ = CORNER_JAW
const SJ = SIDE_JAW

const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ ax, ay, bx, by })

export const CUSHIONS: Seg[] = [
  seg(CG, 0, W / 2 - SG, 0),
  seg(W / 2 + SG, 0, W - CG, 0),
  seg(CG, H, W / 2 - SG, H),
  seg(W / 2 + SG, H, W - CG, H),
  seg(0, CG, 0, H - CG),
  seg(W, CG, W, H - CG),

  seg(CG, 0, CG - CJ, -JD),
  seg(W / 2 - SG, 0, W / 2 - SG + SJ, -JD),
  seg(W / 2 + SG, 0, W / 2 + SG - SJ, -JD),
  seg(W - CG, 0, W - CG + CJ, -JD),

  seg(CG, H, CG - CJ, H + JD),
  seg(W / 2 - SG, H, W / 2 - SG + SJ, H + JD),
  seg(W / 2 + SG, H, W / 2 + SG - SJ, H + JD),
  seg(W - CG, H, W - CG + CJ, H + JD),

  seg(0, CG, -JD, CG - CJ),
  seg(0, H - CG, -JD, H - CG + CJ),
  seg(W, CG, W + JD, CG - CJ),
  seg(W, H - CG, W + JD, H - CG + CJ),
]

export const CUSHION_POLYS: [number, number][][] = [
  [
    [CG, 0],
    [W / 2 - SG, 0],
    [W / 2 - SG + SJ, -JD],
    [CG - CJ, -JD],
  ],
  [
    [W / 2 + SG, 0],
    [W - CG, 0],
    [W - CG + CJ, -JD],
    [W / 2 + SG - SJ, -JD],
  ],
  [
    [CG, H],
    [W / 2 - SG, H],
    [W / 2 - SG + SJ, H + JD],
    [CG - CJ, H + JD],
  ],
  [
    [W / 2 + SG, H],
    [W - CG, H],
    [W - CG + CJ, H + JD],
    [W / 2 + SG - SJ, H + JD],
  ],
  [
    [0, CG],
    [0, H - CG],
    [-JD, H - CG + CJ],
    [-JD, CG - CJ],
  ],
  [
    [W, CG],
    [W, H - CG],
    [W + JD, H - CG + CJ],
    [W + JD, CG - CJ],
  ],
]

export function nearestPocket(x: number, y: number) {
  let best = 0
  let bd = Infinity
  for (let i = 0; i < POCKETS.length; i++) {
    const p = POCKETS[i]
    const d = (x - p.x) ** 2 + (y - p.y) ** 2
    if (d < bd) {
      bd = d
      best = i
    }
  }
  return { index: best, dist: Math.sqrt(bd) }
}

/** Returns the pocket index a ball at (x, y) has dropped into, or -1. */
export function capturePocket(x: number, y: number) {
  const out = x < -OUT_MARGIN || x > W + OUT_MARGIN || y < -OUT_MARGIN || y > H + OUT_MARGIN
  const { index, dist } = nearestPocket(x, y)
  if (out || dist < POCKETS[index].capture) return index
  return -1
}

export function distPointSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const cx = ax + dx * t
  const cy = ay + dy * t
  return Math.hypot(px - cx, py - cy)
}

function cross(ax: number, ay: number, bx: number, by: number) {
  return ax * by - ay * bx
}

export function segSegDist(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
) {
  const rX = bx - ax
  const rY = by - ay
  const sX = dx - cx
  const sY = dy - cy
  const denom = cross(rX, rY, sX, sY)
  if (Math.abs(denom) > 1e-9) {
    const t = cross(cx - ax, cy - ay, sX, sY) / denom
    const u = cross(cx - ax, cy - ay, rX, rY) / denom
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0
  }
  return Math.min(
    distPointSeg(ax, ay, cx, cy, dx, dy),
    distPointSeg(bx, by, cx, cy, dx, dy),
    distPointSeg(cx, cy, ax, ay, bx, by),
    distPointSeg(dx, dy, ax, ay, bx, by),
  )
}

/** Checks that a ball travelling along a path never touches a cushion or jaw. */
export function cushionPathClear(ax: number, ay: number, bx: number, by: number, margin = 0.3) {
  for (const s of CUSHIONS) {
    if (segSegDist(ax, ay, bx, by, s.ax, s.ay, s.bx, s.by) < BALL_R - margin) return false
  }
  return true
}

/** Parameter along a ray (from inside the table) at which it crosses the pocket capture boundary. */
export function rayExitParam(x: number, y: number, ux: number, uy: number) {
  const m = OUT_MARGIN + 0.5
  let t = Infinity
  if (ux < 0) t = Math.min(t, (x + m) / -ux)
  if (ux > 0) t = Math.min(t, (W + m - x) / ux)
  if (uy < 0) t = Math.min(t, (y + m) / -uy)
  if (uy > 0) t = Math.min(t, (H + m - y) / uy)
  return t
}

export function isInsidePlayfield(x: number, y: number, margin = BALL_R + 0.5) {
  return x >= margin && x <= W - margin && y >= margin && y <= H - margin
}

export function isInKitchen(x: number) {
  return x <= HEAD_STRING_X
}
