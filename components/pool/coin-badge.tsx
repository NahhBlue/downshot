import { cn } from '@/lib/utils'

export function CoinBadge({ coins, className }: { coins: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary',
        className,
      )}
    >
      <span aria-hidden="true" className="size-3 rounded-full bg-primary shadow-[inset_-1px_-1px_2px_rgba(0,0,0,0.35)]" />
      <span className="sr-only">Coins:</span>
      {coins.toLocaleString()}
    </span>
  )
}
