/**
 * Screen-space gravitational lensing used by the Black Hole finale.
 *
 * The canvas is copied into a scratch buffer, then redrawn as a stack of
 * concentric circles (outermost first). Each circle samples the copy scaled
 * down and rotated around the singularity, so content near the centre looks
 * dragged inward and twisted, while the edges barely move. The space that
 * opens up at the table's edges is filled with a deep-space colour.
 */

/** Number of concentric bands. More bands = smoother warp but more draw calls. */
const BANDS = 30
const VOID_COLOR = '#04050a'

let scratch: HTMLCanvasElement | null = null

function getScratch(w: number, h: number) {
  if (!scratch) scratch = document.createElement('canvas')
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w
    scratch.height = h
  }
  return scratch
}

/**
 * @param ctx    Canvas to distort in place.
 * @param cx,cy  Singularity centre in device pixels.
 * @param amount 0 = no distortion, 1 = full pull.
 * @param reach  Radius in device pixels where the pull is strongest.
 * @param spin   Extra twist in radians applied at the centre at full strength.
 */
export function applyWarp(ctx: CanvasRenderingContext2D, cx: number, cy: number, amount: number, reach: number, spin = 2.6) {
  if (amount <= 0.002 || reach <= 0) return
  const canvas = ctx.canvas
  const w = canvas.width
  const h = canvas.height
  if (!w || !h) return

  const copy = getScratch(w, h)
  const sctx = copy.getContext('2d')
  if (!sctx) return
  sctx.setTransform(1, 0, 0, 1, 0, 0)
  sctx.clearRect(0, 0, w, h)
  sctx.drawImage(canvas, 0, 0)

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = VOID_COLOR
  ctx.fillRect(0, 0, w, h)

  // Farthest canvas corner from the centre, so the outermost band covers everything.
  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy))

  for (let i = 0; i < BANDS; i++) {
    // Bias band spacing toward the centre where distortion changes fastest.
    const r = maxR * (1 - i / BANDS) ** 1.7
    if (r < 1) break
    const d = r / reach
    const falloff = 1 / (1 + d * d)
    // A pixel shown at radius r is sampled from radius (r + pull), i.e. pulled inward.
    const pull = amount * reach * 1.1 * falloff
    const scale = r / (r + pull)
    const twist = amount * spin * falloff

    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.clip()
    ctx.translate(cx, cy)
    ctx.rotate(twist)
    ctx.scale(scale, scale)
    ctx.translate(-cx, -cy)
    ctx.drawImage(copy, 0, 0)
    ctx.restore()
  }

  // Darken toward the event horizon so the pull reads as light being lost.
  const shadow = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach * 1.6)
  shadow.addColorStop(0, `rgba(0,0,0,${0.75 * amount})`)
  shadow.addColorStop(0.45, `rgba(0,0,0,${0.3 * amount})`)
  shadow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = shadow
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}
