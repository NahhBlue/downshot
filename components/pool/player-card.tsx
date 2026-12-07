import { Bot } from 'lucide-react'
import type { BallSetDef } from '@/lib/pool/cosmetics'
import type { HudPlayer } from '@/lib/pool/engine'
import { SOLIDS, STRIPES } from '@/lib/pool/rules'
import { cn } from '@/lib/utils'
import { MiniBall } from './mini-ball'

interface PlayerCardProps {
  player: HudPlayer
  active: boolean
  ballSet: BallSetDef
  align: 'left' | 'right'
  tag?: string
  eightOnTable: boolean
}

export function PlayerCard({ player, active, ballSet, align, tag, eightOnTable }: PlayerCardProps) {
  const groupIds = player.group === 'solids' ? SOLIDS : player.group === 'stripes' ? STRIPES : []
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center gap-3 rounded-2xl border bg-card/80 px-3 py-2 transition-all duration-300',
        align === 'right' && 'flex-row-reverse text-right',
        active ? 'glow-active border-transparent' : 'border-border opacity-70',
      )}
      style={{ ['--glow-color' as string]: player.color }}
      aria-current={active ? 'true' : undefined}
    >
      <span
        className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full font-semibold md:size-10"
        style={{ background: player.color, color: '#14181f' }}
      >
        {player.isAI ? <Bot className="size-5" aria-hidden="true" /> : player.name.slice(0, 1).toUpperCase() || '?'}
      </span>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1', align === 'right' && 'items-end')}>
        <div className={cn('flex min-w-0 items-baseline gap-2', align === 'right' && 'flex-row-reverse')}>
          <span className="truncate text-sm font-semibold md:text-base">{player.name}</span>
          {tag && <span className="shrink-0 text-xs text-muted-foreground">{tag}</span>}
        </div>
        <div className={cn('flex items-center gap-1', align === 'right' && 'flex-row-reverse')}>
          {player.group ? (
            <>
              <span className="sr-only">
                {player.group}: {player.remaining.length} remaining
                {player.onEight ? ', shooting for the 8-ball' : ''}
              </span>
              <span className="hidden flex-wrap items-center gap-0.5 sm:flex" aria-hidden="true">
                {groupIds.map((id) => (
                  <MiniBall key={id} id={id} set={ballSet} size={16} dim={!player.remaining.includes(id)} />
                ))}
              </span>
              <span className="text-xs font-medium capitalize text-muted-foreground sm:hidden">
                {player.group} · {player.remaining.length} left
              </span>
              {player.onEight && eightOnTable && (
                <MiniBall id={8} set={ballSet} size={16} className={cn('ml-1', active && 'ring-2 ring-offset-1 ring-offset-card')} />
              )}
            </>
          ) : (
            <span className="text-xs text-muted-foreground">Open table</span>
          )}
        </div>
      </div>
    </div>
  )
}
