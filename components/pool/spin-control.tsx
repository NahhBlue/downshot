'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils'

interface SpinControlProps {
  x: number
  y: number
  enabled: boolean
  onChange: (x: number, y: number) => void
}

function describe(x: number, y: number) {
  const parts: string[] = []
  if (y > 0.15) parts.push('follow')
  if (y < -0.15) parts.push('draw')
  if (x < -0.15) parts.push('left english')
  if (x > 0.15) parts.push('right english')
  return parts.length ? parts.join(' + ') : 'center ball'
}

export function SpinControl({ x, y, enabled, onChange }: SpinControlProps) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const update = (clientX: number, clientY: number) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const nx = ((clientX - r.left) / r.width) * 2 - 1
    const ny = ((clientY - r.top) / r.height) * 2 - 1
    onChange(nx, -ny)
  }

  const dotX = 50 + x * 50
  const dotY = 50 - y * 50

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        ref={ref}
        role="group"
        aria-label={`Cue ball spin: ${describe(x, y)}. Drag the dot to add spin, double-click to reset.`}
        tabIndex={enabled ? 0 : -1}
        className={cn(
          'relative size-14 touch-none select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-16',
          enabled ? 'cursor-crosshair' : 'cursor-not-allowed opacity-50',
        )}
        style={{
          background: 'radial-gradient(circle at 35% 30%, #ffffff, #e9e6dd 55%, #a9a69c 100%)',
        }}
        onPointerDown={(e) => {
          if (!enabled) return
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          update(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => dragging.current && update(e.clientX, e.clientY)}
        onPointerUp={() => {
          dragging.current = false
        }}
        onDoubleClick={() => enabled && onChange(0, 0)}
        onKeyDown={(e) => {
          if (!enabled) return
          const s = 0.1
          if (e.key === 'i') onChange(x, Math.min(1, y + s))
          else if (e.key === 'k') onChange(x, Math.max(-1, y - s))
          else if (e.key === 'j') onChange(Math.max(-1, x - s), y)
          else if (e.key === 'l') onChange(Math.min(1, x + s), y)
          else if (e.key === 'o') onChange(0, 0)
        }}
      >
        <span aria-hidden="true" className="absolute inset-0 m-auto h-px w-full bg-black/10" />
        <span aria-hidden="true" className="absolute inset-0 m-auto h-full w-px bg-black/10" />
        <span
          aria-hidden="true"
          className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive shadow-[0_0_0_2px_rgba(255,255,255,0.8)] transition-[left,top] duration-75"
          style={{ left: `${dotX}%`, top: `${dotY}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground">Spin</span>
    </div>
  )
}
