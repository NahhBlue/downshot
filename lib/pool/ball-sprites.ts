import { type BallSetDef, ballColor } from './cosmetics'

const TEX_W = 256
const TEX_H = 128

export type Mat3 = Float64Array

export function identityMat(): Mat3 {
  return new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
}

/** Orientation with the number facing the viewer and the stripe axis lying flat at a random twist. */
export function randomBallOrientation(): Mat3 {
  const a = Math.random() * Math.PI * 2
  const c = Math.cos(a)
  const s = Math.sin(a)
  const tilt = (Math.random() - 0.5) * 0.9
  const m = new Float64Array([0, c, -s, 0, s, c, 1, 0, 0])
  rotateMat(m, -s, c, tilt)
  return m
}

/** Pre-multiplies m by a rotation of `angle` around the in-plane axis (kx, ky, 0). */
export function rotateMat(m: Mat3, kx: number, ky: number, angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const t = 1 - c
  const r00 = c + t * kx * kx
  const r01 = t * kx * ky
  const r02 = s * ky
  const r10 = t * kx * ky
  const r11 = c + t * ky * ky
  const r12 = -s * kx
  const r20 = -s * ky
  const r21 = s * kx
  const r22 = c
  const out = new Float64Array(9)
  for (let j = 0; j < 3; j++) {
    const m0 = m[j]
    const m1 = m[3 + j]
    const m2 = m[6 + j]
    out[j] = r00 * m0 + r01 * m1 + r02 * m2
    out[3 + j] = r10 * m0 + r11 * m1 + r12 * m2
    out[6 + j] = r20 * m0 + r21 * m1 + r22 * m2
  }
  m.set(out)
}

export function orthonormalize(m: Mat3) {
  let ax = m[0]
  let ay = m[3]
  let az = m[6]
  let l = Math.hypot(ax, ay, az) || 1
  ax /= l
  ay /= l
  az /= l
  let bx = m[1]
  let by = m[4]
  let bz = m[7]
  const d = ax * bx + ay * by + az * bz
  bx -= d * ax
  by -= d * ay
  bz -= d * az
  l = Math.hypot(bx, by, bz) || 1
  bx /= l
  by /= l
  bz /= l
  const cx = ay * bz - az * by
  const cy = az * bx - ax * bz
  const cz = ax * by - ay * bx
  m[0] = ax
  m[3] = ay
  m[6] = az
  m[1] = bx
  m[4] = by
  m[7] = bz
  m[2] = cx
  m[5] = cy
  m[8] = cz
}

function buildTexture(set: BallSetDef, id: number): Uint8ClampedArray {
  const c = document.createElement('canvas')
  c.width = TEX_W
  c.height = TEX_H
  const g = c.getContext('2d') as CanvasRenderingContext2D
  const color = ballColor(set, id)
  const isStripe = id >= 9
  g.fillStyle = isStripe ? set.stripeBase : color
  g.fillRect(0, 0, TEX_W, TEX_H)
  if (isStripe) {
    g.fillStyle = color
    g.fillRect(0, TEX_H * 0.31, TEX_W, TEX_H * 0.38)
  }
  if (id === 0) {
    g.fillStyle = set.cueDot
    for (const x of [0, TEX_W / 2, TEX_W]) {
      g.beginPath()
      g.arc(x, TEX_H / 2, 6, 0, Math.PI * 2)
      g.fill()
    }
    for (const x of [TEX_W / 4, (TEX_W * 3) / 4]) {
      g.beginPath()
      g.arc(x, TEX_H / 2, 6, 0, Math.PI * 2)
      g.fill()
    }
    g.fillRect(0, 0, TEX_W, 5)
    g.fillRect(0, TEX_H - 5, TEX_W, 5)
  } else {
    for (const x of [0, TEX_W / 2, TEX_W]) {
      g.fillStyle = set.numberDisk
      g.beginPath()
      g.arc(x, TEX_H / 2, 17, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = set.numberText
      g.font = `bold ${id > 9 ? 17 : 20}px ui-sans-serif, system-ui, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.save()
      g.translate(x, TEX_H / 2 + 1)
      g.rotate(Math.PI / 2)
      g.fillText(String(id), 0, 0)
      if (id === 6 || id === 9) {
        g.fillRect(-5, 9, 10, 2)
      }
      g.restore()
    }
  }
  return g.getImageData(0, 0, TEX_W, TEX_H).data
}

interface PixelLUT {
  size: number
  nx: Float32Array
  ny: Float32Array
  nz: Float32Array
  shade: Float32Array
  spec: Float32Array
  alpha: Uint8ClampedArray
}

function buildLUT(size: number, glow: boolean): PixelLUT {
  const n = size * size
  const lut: PixelLUT = {
    size,
    nx: new Float32Array(n),
    ny: new Float32Array(n),
    nz: new Float32Array(n),
    shade: new Float32Array(n),
    spec: new Float32Array(n),
    alpha: new Uint8ClampedArray(n),
  }
  const r = size / 2
  let lx = -0.45
  let ly = -0.55
  let lz = 0.7
  const ll = Math.hypot(lx, ly, lz)
  lx /= ll
  ly /= ll
  lz /= ll
  let hx = lx
  let hy = ly
  let hz = lz + 1
  const hl = Math.hypot(hx, hy, hz)
  hx /= hl
  hy /= hl
  hz /= hl
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const i = py * size + px
      let x = (px + 0.5 - r) / r
      let y = (py + 0.5 - r) / r
      const d = Math.hypot(x, y)
      const edge = (1 - d) * r + 0.5
      const a = edge <= 0 ? 0 : edge >= 1 ? 1 : edge
      lut.alpha[i] = a * 255
      if (a === 0) continue
      if (d > 0.999) {
        x /= d * 1.001
        y /= d * 1.001
      }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      lut.nx[i] = x
      lut.ny[i] = y
      lut.nz[i] = z
      const diff = Math.max(0, x * lx + y * ly + z * lz)
      const base = glow ? 0.55 : 0.3
      lut.shade[i] = (base + (1 - base) * diff) * (0.78 + 0.22 * z)
      const nh = Math.max(0, x * hx + y * hy + z * hz)
      lut.spec[i] = Math.pow(nh, 60) * 1.0 + Math.pow(nh, 8) * 0.08
    }
  }
  return lut
}

interface SpriteEntry {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  image: ImageData
  tex: Uint8ClampedArray
  rot: Mat3
  dirty: boolean
  rotations: number
}

export class BallSprites {
  private set: BallSetDef
  private lut: PixelLUT | null = null
  private entries = new Map<number, SpriteEntry>()

  constructor(set: BallSetDef) {
    this.set = set
  }

  setBallSet(set: BallSetDef) {
    this.set = set
    for (const [id, e] of this.entries) {
      e.tex = buildTexture(set, id)
      e.dirty = true
    }
    if (this.lut) this.lut = buildLUT(this.lut.size, !!set.glow)
  }

  setPixelSize(size: number) {
    const s = Math.max(12, Math.min(96, Math.round(size)))
    if (this.lut && this.lut.size === s) return
    this.lut = buildLUT(s, !!this.set.glow)
    for (const e of this.entries.values()) {
      e.canvas.width = s
      e.canvas.height = s
      e.image = e.ctx.createImageData(s, s)
      e.dirty = true
    }
  }

  private entry(id: number): SpriteEntry {
    let e = this.entries.get(id)
    if (!e) {
      const size = this.lut?.size ?? 24
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
      e = {
        canvas,
        ctx,
        image: ctx.createImageData(size, size),
        tex: buildTexture(this.set, id),
        rot: randomBallOrientation(),
        dirty: true,
        rotations: 0,
      }
      this.entries.set(id, e)
    }
    return e
  }

  resetOrientation(id: number) {
    const e = this.entry(id)
    e.rot = randomBallOrientation()
    e.dirty = true
  }

  getRotation(id: number) {
    return this.entry(id).rot
  }

  setRotation(id: number, m: ArrayLike<number>) {
    const e = this.entry(id)
    e.rot.set(m)
    orthonormalize(e.rot)
    e.dirty = true
  }

  roll(id: number, dx: number, dy: number, radius: number) {
    const d = Math.hypot(dx, dy)
    if (d < 1e-4) return
    const e = this.entry(id)
    rotateMat(e.rot, -dy / d, dx / d, d / radius)
    e.rotations++
    if (e.rotations % 24 === 0) orthonormalize(e.rot)
    e.dirty = true
  }

  get(id: number): HTMLCanvasElement {
    const e = this.entry(id)
    if (e.dirty && this.lut) {
      this.paint(e)
      e.dirty = false
    }
    return e.canvas
  }

  private paint(e: SpriteEntry) {
    const lut = this.lut as PixelLUT
    const { size, nx, ny, nz, shade, spec, alpha } = lut
    const out = e.image.data
    const tex = e.tex
    const m = e.rot
    const gloss = this.set.gloss
    const inv2pi = 1 / (Math.PI * 2)
    const invPi = 1 / Math.PI
    const n = size * size
    for (let i = 0; i < n; i++) {
      const o = i * 4
      const a = alpha[i]
      if (a === 0) {
        out[o + 3] = 0
        continue
      }
      const x = nx[i]
      const y = ny[i]
      const z = nz[i]
      const lx = m[0] * x + m[3] * y + m[6] * z
      const ly = m[1] * x + m[4] * y + m[7] * z
      let lz = m[2] * x + m[5] * y + m[8] * z
      if (lz > 1) lz = 1
      else if (lz < -1) lz = -1
      let u = (Math.atan2(ly, lx) * inv2pi + 0.5) * TEX_W
      let v = (0.5 - Math.asin(lz) * invPi) * TEX_H
      u = u | 0
      v = v | 0
      if (u >= TEX_W) u = TEX_W - 1
      if (v >= TEX_H) v = TEX_H - 1
      if (u < 0) u = 0
      if (v < 0) v = 0
      const t = (v * TEX_W + u) * 4
      const sh = shade[i]
      const sp = spec[i] * gloss * 255
      out[o] = tex[t] * sh + sp
      out[o + 1] = tex[t + 1] * sh + sp
      out[o + 2] = tex[t + 2] * sh + sp
      out[o + 3] = a
    }
    e.ctx.putImageData(e.image, 0, 0)
  }
}
