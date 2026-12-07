import { ArrowLeft } from 'lucide-react'
import { CoinBadge } from './coin-badge'

export function ScreenHeader({ title, onBack, coins }: { title: string; onBack: () => void; coins?: number }) {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-background/85 px-4 py-3 backdrop-blur md:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary"
          aria-label="Back to menu"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">{title}</h1>
      </div>
      {coins !== undefined && <CoinBadge coins={coins} />}
    </header>
  )
}
