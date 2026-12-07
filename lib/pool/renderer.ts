import type { BallSprites } from './ball-sprites'
import { BALL_R, FULL_H, FULL_W, HEAD_STRING_X, RAIL, TABLE_H, TABLE_W, FOOT_SPOT, HEAD_SPOT } from './constants'
import type { BallSetDef, CueDef, TableDef } from './cosmetics'
import { ballColor } from './cosmetics'
import { CUSHION_POLYS, JAW_DEPTH, POCKETS } from './geometry'
import type { Particles } from './particles'
import type { Ball } from './physics'

export interface GuideInfo {
  cx: number
  cy: number
  ex: number
  ey: number
  hitId: number | null
  objFrom?: { x: number; y: number }
  objDir?: { x: number; y: number; len: number }
  cueDir?: { x: number; y: number; len: number }
  bounce?: { x: number; y: number; len: number }
  invalid?: boolean
}

export interface SinkingBall {
  id: number
  x: number
  y: number
  px: number
  py: number
  t: number
}

export interface RenderState {
  balls: Ball[]
  sprites: BallSprites
  ballSet: BallSetDef
  cue: CueDef | null
  showCue: boolean
  cueAlpha: number
  aimAngle: number
  cuePull: number
  guide: GuideInfo | null
  guideColor: string
  glowIds: number[]
  glowColor: string
  time: number
  placing: { x: number; y: number; valid: boolean } | null
  kitchenOnly: boolean
  pocketCall: { active: boolean; called: number | null; color: string; hover: number | null }
  sinking: SinkingBall[]
  particles: Particles
}

export interface View {
  k: number
  vertical: boolean
  shakeX: number
  shakeY: number
}

export function setBaseTransform(ctx: CanvasRenderingContext2D, v: View) {
  if (v.vertical) ctx.setTransform(0, v.k, -v.k, 0, v.k * (FULL_H - RAIL) + v.shakeX, v.k * RAIL + v.shakeY)
  else ctx.setTransform(v.k, 0, 0, v.k, v.k * RAIL + v.shakeX, v.k * RAIL + v.shakeY)
}

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function buildTableCanvas(table: TableDef, k: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(FULL_W * k))
  c.height = Math.max(1, Math.round(FULL_H * k))
  const ctx = c.getContext('2d') as CanvasRenderingContext2D
  ctx.setTransform(k, 0, 0, k, RAIL * k, RAIL * k)
  drawTable(ctx, table, k)
  return c
}

export function drawTable(ctx: CanvasRenderingContext2D, table: TableDef, k: number) {
  const W = TABLE_W
  const H = TABLE_H
  const JD = JAW_DEPTH
  const rand = seeded(7)

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 26 * k
  ctx.shadowOffsetY = 10 * k
  roundRect(ctx, -RAIL, -RAIL, FULL_W, FULL_H, 28)
  const railGrad = ctx.createLinearGradient(0, -RAIL, 0, H + RAIL)
  railGrad.addColorStop(0, table.rail)
  railGrad.addColorStop(0.5, table.railShade)
  railGrad.addColorStop(1, table.rail)
  ctx.fillStyle = railGrad
  ctx.fill()
  ctx.restore()

  ctx.save()
  roundRect(ctx, -RAIL, -RAIL, FULL_W, FULL_H, 28)
  ctx.clip()
  if (table.metalRail) {
    for (let i = 0; i < 6; i++) {
      const g = ctx.createLinearGradient(-RAIL, 0, W + RAIL, 0)
      g.addColorStop(0, 'rgba(255,255,255,0)')
      g.addColorStop(0.2 + i * 0.12, 'rgba(255,255,255,0.07)')
      g.addColorStop(Math.min(1, 0.26 + i * 0.12), 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(-RAIL, -RAIL, FULL_W, FULL_H)
    }
  } else {
    ctx.lineWidth = 0.8
    for (let i = 0; i < 70; i++) {
      const y = -RAIL + rand() * FULL_H
      ctx.strokeStyle = `rgba(0,0,0,${0.06 + rand() * 0.1})`
      ctx.beginPath()
      ctx.moveTo(-RAIL, y)
      for (let x = -RAIL; x <= W + RAIL; x += 40) {
        ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 3 + (rand() - 0.5) * 2)
      }
      ctx.stroke()
    }
  }
  ctx.restore()

  ctx.save()
  roundRect(ctx, -RAIL + 3, -RAIL + 3, FULL_W - 6, FULL_H - 6, 25)
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = table.felt
  ctx.fillRect(-JD, -JD, W + JD * 2, H + JD * 2)
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, W * 0.62)
  vig.addColorStop(0, 'rgba(255,255,255,0.07)')
  vig.addColorStop(0.6, 'rgba(0,0,0,0)')
  vig.addColorStop(1, table.feltShade)
  ctx.fillStyle = vig
  ctx.fillRect(-JD, -JD, W + JD * 2, H + JD * 2)

  const noise = document.createElement('canvas')
  noise.width = 96
  noise.height = 96
  const nctx = noise.getContext('2d') as CanvasRenderingContext2D
  const img = nctx.createImageData(96, 96)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand() * 255
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = 14
  }
  nctx.putImageData(img, 0, 0)
  const pat = ctx.createPattern(noise, 'repeat')
  if (pat) {
    ctx.save()
    ctx.fillStyle = pat
    ctx.globalCompositeOperation = 'overlay'
    ctx.fillRect(-JD, -JD, W + JD * 2, H + JD * 2)
    ctx.restore()
  }

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.clip()
  ctx.strokeStyle = table.patternColor
  ctx.fillStyle = table.patternColor
  if (table.pattern === 'grid') {
    ctx.globalAlpha = 0.07
    ctx.lineWidth = 1
    for (let x = 0; x <= W; x += 50) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, H)
      ctx.stroke()
    }
    for (let y = 0; y <= H; y += 50) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(W, y)
      ctx.stroke()
    }
  } else if (table.pattern === 'hex') {
    ctx.globalAlpha = 0.06
    ctx.lineWidth = 1
    const s = 22
    const hh = s * Math.sqrt(3)
    for (let row = -1; row < H / hh + 2; row++) {
      for (let col = -1; col < W / (s * 1.5) + 2; col++) {
        const cx = col * s * 1.5
        const cy = row * hh + (col % 2 ? hh / 2 : 0)
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i
          const px = cx + Math.cos(a) * s
          const py = cy + Math.sin(a) * s
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.stroke()
      }
    }
  } else if (table.pattern === 'pinstripe') {
    ctx.globalAlpha = 0.08
    ctx.lineWidth = 1.2
    for (let x = -H; x <= W; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, H)
      ctx.lineTo(x + H, 0)
      ctx.stroke()
    }
  } else if (table.pattern === 'logo') {
    ctx.globalAlpha = 0.07
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, 70, 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = 'bold 34px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('DOWNSHOT', W / 2, H / 2)
  } else if (table.pattern === 'stars') {
    // Faint nebula glow plus a seeded starfield across the felt.
    const nebula = ctx.createRadialGradient(W * 0.62, H * 0.45, 10, W * 0.62, H * 0.45, W * 0.45)
    nebula.addColorStop(0, 'rgba(157,107,255,0.22)')
    nebula.addColorStop(0.5, 'rgba(255,94,200,0.06)')
    nebula.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = nebula
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = table.patternColor
    const starRand = seeded(99)
    for (let i = 0; i < 260; i++) {
      const big = starRand() < 0.08
      ctx.globalAlpha = big ? 0.85 : 0.25 + starRand() * 0.35
      ctx.beginPath()
      ctx.arc(starRand() * W, starRand() * H, big ? 1.6 : 0.8, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'
  ctx.setLineDash([6, 8])
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(HEAD_STRING_X, 0)
  ctx.lineTo(HEAD_STRING_X, H)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  for (const p of [HEAD_SPOT, FOOT_SPOT]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  for (const p of POCKETS) {
    ctx.save()
    ctx.fillStyle = table.pocketRing
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r + 7, 0, Math.PI * 2)
    ctx.fill()
    const hg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r)
    hg.addColorStop(0, '#000000')
    hg.addColorStop(0.75, '#050505')
    hg.addColorStop(1, '#1b1b1b')
    ctx.fillStyle = hg
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  for (const poly of CUSHION_POLYS) {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 7 * k
    ctx.fillStyle = table.cushion
    ctx.beginPath()
    poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(poly[0][0], poly[0][1])
    ctx.lineTo(poly[1][0], poly[1][1])
    ctx.stroke()
    ctx.restore()
  }

  ctx.fillStyle = table.diamonds
  const mid = -(JD + RAIL) / 2
  const diamond = (x: number, y: number) => {
    ctx.beginPath()
    ctx.moveTo(x, y - 4)
    ctx.lineTo(x + 3, y)
    ctx.lineTo(x, y + 4)
    ctx.lineTo(x - 3, y)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = 1; i < 8; i++) {
    if (i === 4) continue
    diamond((W * i) / 8, mid)
    diamond((W * i) / 8, H - mid)
  }
  for (let i = 1; i < 4; i++) {
    diamond(mid, (H * i) / 4)
    diamond(W - mid, (H * i) / 4)
  }
}

export function drawCueStick(
  ctx: CanvasRenderingContext2D,
  cue: CueDef,
  tipX: number,
  tipY: number,
  angle: number,
  alpha = 1,
  length = 430,
  shadow = true,
) {
  const L = length
  const w0 = 2.6
  const w1 = 6.4
  const f = L / 430
  const sec = {
    tip: 3 * f,
    ferrule: 11 * f,
    shaftEnd: 236 * f,
    joint: 243 * f,
    forearmEnd: 335 * f,
    wrapEnd: 392 * f,
    buttEnd: L - 5 * f,
  }
  const half = (s: number) => w0 + (w1 - w0) * (s / L)

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(tipX, tipY)
  ctx.rotate(angle + Math.PI)

  if (shadow) {
    ctx.save()
    ctx.translate(5, 9)
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.beginPath()
    ctx.moveTo(0, -w0)
    ctx.lineTo(L, -w1)
    ctx.lineTo(L, w1)
    ctx.lineTo(0, w0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  ctx.beginPath()
  ctx.moveTo(0, -w0)
  ctx.lineTo(L, -w1)
  ctx.arc(L, 0, w1, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(0, w0)
  ctx.closePath()
  ctx.save()
  ctx.clip()

  const band = (s0: number, s1: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color
    ctx.fillRect(s0, -w1 - 2, s1 - s0, (w1 + 2) * 2)
  }

  band(0, sec.tip, '#3E6FB0')
  band(sec.tip, sec.ferrule, '#F4F1E8')
  const shaftGrad = ctx.createLinearGradient(sec.ferrule, 0, sec.shaftEnd, 0)
  shaftGrad.addColorStop(0, cue.shaft)
  shaftGrad.addColorStop(1, cue.shaftEnd)
  band(sec.ferrule, sec.shaftEnd, shaftGrad)
  band(sec.shaftEnd, sec.joint, cue.rings)
  band(sec.joint, sec.forearmEnd, cue.forearm)

  ctx.save()
  ctx.beginPath()
  ctx.rect(sec.joint, -w1 - 2, sec.forearmEnd - sec.joint, (w1 + 2) * 2)
  ctx.clip()
  if (cue.glow) {
    ctx.shadowColor = cue.glow
    ctx.shadowBlur = 8
  }
  ctx.fillStyle = cue.forearmAlt
  ctx.strokeStyle = cue.forearmAlt
  const fa = sec.joint
  const fb = sec.forearmEnd
  const fl = fb - fa
  switch (cue.pattern) {
    case 'points':
      for (const off of [-1, 0, 1]) {
        const y = off * half(fb) * 1.1
        ctx.beginPath()
        ctx.moveTo(fb, y - 3.2)
        ctx.lineTo(fa + fl * 0.12, y)
        ctx.lineTo(fb, y + 3.2)
        ctx.closePath()
        ctx.fill()
      }
      break
    case 'stripes':
      ctx.lineWidth = 3
      for (let s = fa - 20; s < fb + 20; s += 12) {
        ctx.beginPath()
        ctx.moveTo(s, -w1)
        ctx.lineTo(s + 10, w1)
        ctx.stroke()
      }
      break
    case 'carbon':
      for (let s = fa; s < fb; s += 4) {
        for (let y = -w1; y < w1; y += 4) {
          if (((s - fa) / 4 + (y + w1) / 4) % 2 < 1) ctx.fillRect(s, y, 2, 2)
        }
      }
      break
    case 'flames':
      for (let i = 0; i < 5; i++) {
        const y = -w1 + (i + 0.5) * ((w1 * 2) / 5)
        ctx.beginPath()
        ctx.moveTo(fb, y - 2.5)
        ctx.quadraticCurveTo(fa + fl * 0.5, y - 4, fa + fl * (0.1 + (i % 2) * 0.15), y)
        ctx.quadraticCurveTo(fa + fl * 0.5, y + 4, fb, y + 2.5)
        ctx.fill()
      }
      ctx.fillStyle = '#FFE08A'
      for (let i = 0; i < 3; i++) {
        const y = -w1 * 0.6 + i * w1 * 0.6
        ctx.beginPath()
        ctx.moveTo(fb, y - 1.2)
        ctx.quadraticCurveTo(fa + fl * 0.65, y, fa + fl * 0.45, y)
        ctx.quadraticCurveTo(fa + fl * 0.65, y, fb, y + 1.2)
        ctx.fill()
      }
      break
    case 'circuit':
      ctx.lineWidth = 0.9
      for (let i = 0; i < 4; i++) {
        const y = -w1 * 0.7 + i * w1 * 0.47
        ctx.beginPath()
        ctx.moveTo(fa, y)
        ctx.lineTo(fa + fl * (0.25 + i * 0.1), y)
        ctx.lineTo(fa + fl * (0.3 + i * 0.1), y + (i % 2 ? 2 : -2))
        ctx.lineTo(fb, y + (i % 2 ? 2 : -2))
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(fa + fl * (0.25 + i * 0.1), y, 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    case 'petals':
      for (let i = 0; i < 6; i++) {
        const cx = fa + fl * (0.12 + i * 0.16)
        const cy = (i % 2 ? 1 : -1) * w1 * 0.35
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2
          ctx.beginPath()
          ctx.ellipse(cx + Math.cos(a) * 1.8, cy + Math.sin(a) * 1.8, 1.6, 1, a, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      break
    case 'diamonds':
      for (let i = 0; i < 7; i++) {
        const cx = fa + fl * (0.1 + i * 0.13)
        ctx.beginPath()
        ctx.moveTo(cx, -3)
        ctx.lineTo(cx + 3, 0)
        ctx.lineTo(cx, 3)
        ctx.lineTo(cx - 3, 0)
        ctx.closePath()
        ctx.fill()
      }
      break
    case 'rings':
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(fa + fl * (0.12 + i * 0.18), -w1, 2.2, w1 * 2)
      }
      break
    case 'scales': {
      // Overlapping dragon scales: rows of half-circles with a gold edge.
      const sr = 3.4
      for (let row = 0; row < 4; row++) {
        const y = -w1 + row * sr * 1.1
        for (let s = fa + (row % 2) * sr; s < fb + sr; s += sr * 2) {
          ctx.fillStyle = cue.forearmAlt
          ctx.beginPath()
          ctx.arc(s, y, sr, 0, Math.PI)
          ctx.fill()
          ctx.strokeStyle = cue.rings
          ctx.lineWidth = 0.5
          ctx.stroke()
        }
      }
      break
    }
    case 'galaxy': {
      // Nebula swirl plus a scatter of fixed stars (seeded so it's stable every frame).
      const neb = ctx.createLinearGradient(fa, 0, fb, 0)
      neb.addColorStop(0, 'rgba(157,107,255,0)')
      neb.addColorStop(0.45, 'rgba(157,107,255,0.75)')
      neb.addColorStop(0.7, 'rgba(255,94,200,0.45)')
      neb.addColorStop(1, 'rgba(79,124,255,0.2)')
      ctx.fillStyle = neb
      ctx.beginPath()
      ctx.moveTo(fa, 0)
      ctx.bezierCurveTo(fa + fl * 0.3, -w1 * 1.4, fa + fl * 0.6, w1 * 1.4, fb, -w1 * 0.2)
      ctx.lineTo(fb, w1 * 0.6)
      ctx.bezierCurveTo(fa + fl * 0.6, w1 * 1.8, fa + fl * 0.3, -w1 * 0.6, fa, w1 * 0.4)
      ctx.closePath()
      ctx.fill()
      const starRand = seeded(42)
      ctx.fillStyle = '#FFFFFF'
      for (let i = 0; i < 22; i++) {
        const sx = fa + starRand() * fl
        const sy = (starRand() * 2 - 1) * w1
        const size = starRand() < 0.2 ? 1.1 : 0.55
        ctx.fillRect(sx, sy, size, size)
      }
      break
    }
    case 'prism': {
      // Rainbow spectrum split diagonally across the forearm.
      const spectrum = ['#FF3B4E', '#FF9A1F', '#FFE14D', '#3EF2A0', '#4CC9F0', '#6B7BFF', '#C14DFF']
      const bw = fl / (spectrum.length + 1)
      ctx.globalAlpha = 0.9
      spectrum.forEach((c, i) => {
        ctx.fillStyle = c
        const x0 = fa + bw * (i + 0.5)
        ctx.beginPath()
        ctx.moveTo(x0, -w1)
        ctx.lineTo(x0 + bw, -w1)
        ctx.lineTo(x0 + bw * 1.6, w1)
        ctx.lineTo(x0 + bw * 0.6, w1)
        ctx.closePath()
        ctx.fill()
      })
      ctx.globalAlpha = 1
      break
    }
    default:
      break
  }
  ctx.restore()

  band(sec.forearmEnd, sec.forearmEnd + 3, cue.rings)
  band(sec.forearmEnd + 3, sec.wrapEnd, cue.wrap)
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 0.6
  for (let s = sec.forearmEnd + 3; s < sec.wrapEnd; s += 3) {
    ctx.beginPath()
    ctx.moveTo(s, -w1)
    ctx.lineTo(s + 3, w1)
    ctx.stroke()
  }
  band(sec.wrapEnd, sec.wrapEnd + 3, cue.rings)
  band(sec.wrapEnd + 3, sec.buttEnd, cue.butt)
  band(sec.buttEnd, L + w1 + 2, '#0D0D0F')

  const shade = ctx.createLinearGradient(0, -w1, 0, w1)
  shade.addColorStop(0, 'rgba(255,255,255,0.0)')
  shade.addColorStop(0.28, 'rgba(255,255,255,0.32)')
  shade.addColorStop(0.5, 'rgba(255,255,255,0.05)')
  shade.addColorStop(1, 'rgba(0,0,0,0.38)')
  ctx.fillStyle = shade
  ctx.fillRect(0, -w1 - 1, L + w1 + 2, w1 * 2 + 2)
  ctx.restore()

  if (cue.glow) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = alpha * 0.25
    ctx.strokeStyle = cue.glow
    ctx.lineWidth = 2
    ctx.shadowColor = cue.glow
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.moveTo(sec.joint, -half(sec.joint))
    ctx.lineTo(sec.forearmEnd, -half(sec.forearmEnd))
    ctx.stroke()
  }
  ctx.restore()
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  rs: RenderState,
  view: View,
  tableCanvas: HTMLCanvasElement | null,
) {
  const canvas = ctx.canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  setBaseTransform(ctx, view)
  if (tableCanvas) ctx.drawImage(tableCanvas, -RAIL, -RAIL, FULL_W, FULL_H)

  if (rs.placing && rs.kitchenOnly) {
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fillRect(0, 0, HEAD_STRING_X, TABLE_H)
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.setLineDash([6, 6])
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(HEAD_STRING_X, 0)
    ctx.lineTo(HEAD_STRING_X, TABLE_H)
    ctx.stroke()
    ctx.restore()
  }

  if (rs.pocketCall.active || rs.pocketCall.called !== null) {
    const pulse = 0.5 + 0.5 * Math.sin(rs.time * 5)
    for (const p of POCKETS) {
      const isCalled = rs.pocketCall.called === p.id
      const isHover = rs.pocketCall.hover === p.id
      if (!rs.pocketCall.active && !isCalled) continue
      ctx.save()
      ctx.strokeStyle = rs.pocketCall.color
      ctx.globalAlpha = isCalled ? 1 : isHover ? 0.9 : 0.35 + pulse * 0.35
      ctx.lineWidth = isCalled ? 3.5 : 2
      ctx.shadowColor = rs.pocketCall.color
      ctx.shadowBlur = isCalled ? 16 : 8
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r + 4 + (isCalled ? 0 : pulse * 2), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  for (const s of rs.sinking) {
    const t = Math.min(1, s.t / 0.22)
    const x = s.x + (s.px - s.x) * t
    const y = s.y + (s.py - s.y) * t
    const scale = 1 - 0.45 * t
    ctx.save()
    ctx.globalAlpha = 1 - t * 0.7
    ctx.drawImage(rs.sprites.get(s.id), x - BALL_R * scale, y - BALL_R * scale, BALL_R * 2 * scale, BALL_R * 2 * scale)
    ctx.restore()
  }

  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  for (const b of rs.balls) {
    if (!b.active) continue
    ctx.beginPath()
    ctx.ellipse(b.x + 2.8, b.y + 3.8, BALL_R * 1.02, BALL_R * 0.94, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  if (rs.glowIds.length) {
    const pulse = 0.5 + 0.5 * Math.sin(rs.time * 4)
    ctx.save()
    ctx.strokeStyle = rs.glowColor
    ctx.shadowColor = rs.glowColor
    ctx.shadowBlur = 10 + pulse * 8
    ctx.lineWidth = 2.4
    ctx.globalAlpha = 0.65 + pulse * 0.35
    for (const b of rs.balls) {
      if (!b.active || !rs.glowIds.includes(b.id)) continue
      ctx.beginPath()
      ctx.arc(b.x, b.y, BALL_R + 3.5 + pulse * 1.2, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  for (const b of rs.balls) {
    if (!b.active) continue
    if (rs.placing && b.id === 0) continue
    ctx.drawImage(rs.sprites.get(b.id), b.x - BALL_R, b.y - BALL_R, BALL_R * 2, BALL_R * 2)
  }

  if (rs.ballSet.glow) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const b of rs.balls) {
      if (!b.active || b.id === 0) continue
      const g = ctx.createRadialGradient(b.x, b.y, BALL_R * 0.6, b.x, b.y, BALL_R * 2)
      g.addColorStop(0, hexA(ballColor(rs.ballSet, b.id), 0.35))
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(b.x, b.y, BALL_R * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  if (rs.placing) {
    const { x, y, valid } = rs.placing
    ctx.save()
    ctx.globalAlpha = valid ? 1 : 0.55
    ctx.drawImage(rs.sprites.get(0), x - BALL_R, y - BALL_R, BALL_R * 2, BALL_R * 2)
    ctx.globalAlpha = 1
    ctx.strokeStyle = valid ? 'rgba(255,255,255,0.9)' : '#E5484D'
    ctx.lineWidth = 2
    ctx.setLineDash([4, 4])
    ctx.lineDashOffset = -rs.time * 20
    ctx.beginPath()
    ctx.arc(x, y, BALL_R + 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  if (rs.guide) drawGuide(ctx, rs.guide, rs.guideColor)

  if (rs.showCue && rs.cue) {
    const cue = rs.balls.find((b) => b.id === 0)
    if (cue && cue.active) {
      const off = BALL_R + 3 + rs.cuePull
      const tipX = cue.x - Math.cos(rs.aimAngle) * off
      const tipY = cue.y - Math.sin(rs.aimAngle) * off
      drawCueStick(ctx, rs.cue, tipX, tipY, rs.aimAngle, rs.cueAlpha)
    }
  }

  rs.particles.draw(ctx)
}

function drawGuide(ctx: CanvasRenderingContext2D, g: GuideInfo, color: string) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = g.invalid ? 'rgba(229,72,77,0.85)' : 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 1.6
  ctx.setLineDash([7, 6])
  ctx.beginPath()
  ctx.moveTo(g.cx, g.cy)
  ctx.lineTo(g.ex, g.ey)
  ctx.stroke()
  ctx.setLineDash([])

  if (g.hitId !== null) {
    ctx.beginPath()
    ctx.arc(g.ex, g.ey, BALL_R, 0, Math.PI * 2)
    ctx.stroke()
    if (g.invalid) {
      ctx.beginPath()
      ctx.moveTo(g.ex - 5, g.ey - 5)
      ctx.lineTo(g.ex + 5, g.ey + 5)
      ctx.moveTo(g.ex + 5, g.ey - 5)
      ctx.lineTo(g.ex - 5, g.ey + 5)
      ctx.stroke()
    }
  }
  if (g.objFrom && g.objDir && !g.invalid) {
    ctx.strokeStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 6
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(g.objFrom.x, g.objFrom.y)
    ctx.lineTo(g.objFrom.x + g.objDir.x * g.objDir.len, g.objFrom.y + g.objDir.y * g.objDir.len)
    ctx.stroke()
    ctx.shadowBlur = 0
  }
  if (g.cueDir && g.cueDir.len > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(g.ex, g.ey)
    ctx.lineTo(g.ex + g.cueDir.x * g.cueDir.len, g.ey + g.cueDir.y * g.cueDir.len)
    ctx.stroke()
  }
  if (g.bounce) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 1.4
    ctx.setLineDash([4, 6])
    ctx.beginPath()
    ctx.moveTo(g.ex, g.ey)
    ctx.lineTo(g.ex + g.bounce.x * g.bounce.len, g.ey + g.bounce.y * g.bounce.len)
    ctx.stroke()
  }
  ctx.restore()
}

export function hexA(hex: string, a: number) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
