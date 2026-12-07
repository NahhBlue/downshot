'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils'

interface PowerBarProps {
  power: number
  enabled: boolean
  onChange: (p: number) => void
  onRelease: () => void
}

export function PowerBar({ power, enabled, onChange, onRelease }: PowerBarProps) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const fromEvent = (clientX: number) => {
    const el = ref.current
    if (!el) return 0
    const r = el.getBoundingClientRect()
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width))
  }

  const pct = Math.round(power * 100)

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span id="power-label">Power</span>
        <span className="font-mono tabular-nums text-foreground">{pct}%</span>
      </div>
      <div
        ref={ref}
        role="slider"
        tabIndex={enabled ? 0 : -1}
        aria-labelledby="power-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-disabled={!enabled}
        aria-describedby="power-help"
        className={cn(
          'relative h-9 touch-none select-none overflow-hidden rounded-xl border border-border bg-secondary/60 outline-none focus-visible:ring-2 focus-visible:ring-ring',
          enabled ? 'cursor-ew-resize' : 'cursor-not-allowed opacity-50',
        )}
        onPointerDown={(e) => {
          if (!enabled) return
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          onChange(fromEvent(e.clientX))
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return
          onChange(fromEvent(e.clientX))
        }}
        onPointerUp={() => {
          if (!dragging.current) return
          dragging.current = false
          onRelease()
        }}
        onPointerCancel={() => {
          dragging.current = false
          onChange(0)
        }}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-xl"
          style={{
            width: `${pct}%`,
            background:
              'linear-gradient(90deg, color-mix(in oklch, var(--primary) 55%, transparent), var(--primary) 70%, var(--destructive))',
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex">
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} className="flex-1 border-r border-background/30 last:border-r-0" />
          ))}
        </div>
      </div>
      <span id="power-help" className="sr-only">
        Drag to set power and release to shoot. Keyboard: arrow up and down adjust power, space shoots.
      </span>
    </div>
  )
}
