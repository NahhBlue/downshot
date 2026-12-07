'use client'

import { useEffect, useRef } from 'react'
import { BallSprites } from '@/lib/pool/ball-sprites'
import { FULL_H, FULL_W, RAIL } from '@/lib/pool/constants'
import { type BallSetDef, type CueDef, type EffectDef, type TableDef, ballColor } from '@/lib/pool/cosmetics'
import { Particles } from '@/lib/pool/particles'
import { drawCueStick, drawTable } from '@/lib/pool/renderer'

function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = c.clientWidth
    const h = c.clientHeight
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    draw(ctx, w, h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}

export function CuePreview({ cue }: { cue: CueDef }) {
  const ref = useCanvas(
    (ctx, w, h) => {
      const len = 430
      const scale = (w - 16) / (len + 8)
      ctx.save()
      ctx.translate(8, h / 2)
      ctx.scale(scale, scale * 1.6)
      drawCueStick(ctx, cue, 0, 0, Math.PI, 1, len, false)
      ctx.restore()
    },
    [cue.id],
  )
  return <canvas ref={ref} className="h-12 w-full" aria-hidden="true" />
}

export function TablePreview({ table }: { table: TableDef }) {
  const ref = useCanvas(
    (ctx, w, h) => {
      const k = Math.min(w / FULL_W, h / FULL_H)
      const ox = (w - FULL_W * k) / 2
      const oy = (h - FULL_H * k) / 2
      ctx.save()
      ctx.translate(ox, oy)
      ctx.scale(k, k)
      ctx.translate(RAIL, RAIL)
      drawTable(ctx, table, k)
      ctx.restore()
    },
    [table.id],
  )
  return <canvas ref={ref} className="aspect-[2/1] w-full" aria-hidden="true" />
}

export function BallSetPreview({ set }: { set: BallSetDef }) {
  const ref = useCanvas(
    (ctx, w, h) => {
      const ids = [0, 1, 9, 3, 12, 8]
      const r = Math.min(h * 0.36, w / (ids.length * 2.4))
      const sprites = new BallSprites(set)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      sprites.setPixelSize(r * 2 * dpr)
      const gap = (w - ids.length * r * 2) / (ids.length + 1)
      ids.forEach((id, i) => {
        const x = gap + r + i * (r * 2 + gap)
        const y = h / 2
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.beginPath()
        ctx.ellipse(x + r * 0.2, y + r * 0.3, r, r * 0.9, 0, 0, Math.PI * 2)
        ctx.fill()
        if (set.glow && id !== 0) {
          ctx.save()
          ctx.shadowColor = ballColor(set, id)
          ctx.shadowBlur = 12
          ctx.fillStyle = ballColor(set, id)
          ctx.beginPath()
          ctx.arc(x, y, r * 0.9, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.drawImage(sprites.get(id), x - r, y - r, r * 2, r * 2)
      })
    },
    [set.id],
  )
  return <canvas ref={ref} className="h-16 w-full" aria-hidden="true" />
}

export function EffectPreview({ effect, playKey, finale = false }: { effect: EffectDef; playKey: number; finale?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = c.clientWidth
    const h = c.clientHeight
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
    const ctx = c.getContext('2d')
    if (!ctx) return
    const p = new Particles()
    const scale = h / 200
    const colors = ['#F4C20D', '#1F4FB8', '#D7261E', '#0F7B3F', '#F26B1D']
    const cx = w / 2 / scale
    const cy = h / 2 / scale
    if (finale && effect.kind === 'nuke') p.nuke(cx, cy, true)
    else p.spawn(effect.kind, cx, cy, colors[playKey % colors.length], effect.palette)
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000))
      last = t
      p.update(dt)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.fillStyle = '#10151c'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0)
      ctx.fillStyle = '#05070a'
      ctx.beginPath()
      ctx.arc(w / 2 / scale, h / 2 / scale, 22, 0, Math.PI * 2)
      ctx.fill()
      p.draw(ctx)
      if (p.active) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [effect, playKey, finale])
  return <canvas ref={ref} className="h-28 w-full" aria-hidden="true" />
}
