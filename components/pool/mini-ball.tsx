import { type BallSetDef, ballColor } from '@/lib/pool/cosmetics'
import { cn } from '@/lib/utils'

interface MiniBallProps {
  id: number
  set: BallSetDef
  size?: number
  dim?: boolean
  className?: string
}

export function MiniBall({ id, set, size = 18, dim = false, className }: MiniBallProps) {
  const color = ballColor(set, id)
  const stripe = id >= 9
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full transition-all duration-300',
        dim && 'scale-75 opacity-25 grayscale',
        className,
      )}
      style={{
        width: size,
        height: size,
        background: stripe
          ? `linear-gradient(180deg, ${set.stripeBase} 0 27%, ${color} 27% 73%, ${set.stripeBase} 73% 100%)`
          : color,
        boxShadow: 'inset -2px -3px 5px rgba(0,0,0,0.38), inset 2px 2px 3px rgba(255,255,255,0.35)',
      }}
    >
      {id > 0 && (
        <span
          className="flex items-center justify-center rounded-full font-mono font-bold leading-none"
          style={{
            width: size * 0.56,
            height: size * 0.56,
            background: set.numberDisk,
            color: set.numberText,
            fontSize: Math.max(7, size * 0.32),
          }}
        >
          {id}
        </span>
      )}
    </span>
  )
}
