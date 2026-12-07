'use client'

import { Lock, Sparkles } from 'lucide-react'
import { ACHIEVEMENTS } from '@/lib/pool/achievements'
import { AI_LOADOUT } from '@/lib/pool/cosmetics'
import type { Difficulty } from '@/lib/pool/rules'
import { useSave } from '@/lib/pool/save'
import { cn } from '@/lib/utils'
import { timeAgo } from './main-menu'
import { ScreenHeader } from './screen-header'

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'insane']

export function StatsScreen({ onBack }: { onBack: () => void }) {
  const save = useSave()
  const s = save.stats
  const aiGames = s.wins + s.losses
  const winRate = aiGames ? Math.round((s.wins / aiGames) * 100) : 0
  const tiles = [
    { label: 'Win rate vs AI', value: aiGames ? `${winRate}%` : '—' },
    { label: 'Games played', value: s.gamesPlayed },
    { label: 'Best win streak', value: s.bestStreak },
    { label: 'Balls potted', value: s.ballsPotted },
    { label: 'Best run (one turn)', value: s.bestRun },
    { label: 'Break & runs', value: s.breakAndRuns },
    { label: 'Fouls', value: s.fouls },
    { label: 'Practice best', value: s.practiceBest ?? '—' },
  ]

  return (
    <div className="min-h-dvh bg-background">
      <ScreenHeader title="Stats & achievements" onBack={onBack} coins={save.coins} />
      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-6 md:px-8">
        <section aria-labelledby="career">
          <h2 id="career" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Career
          </h2>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">{t.label}</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold">{t.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="vsai">
          <h2 id="vsai" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Versus AI
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            {DIFFS.map((d) => {
              const r = s.vsAI[d]
              const total = r.w + r.l
              const pct = total ? (r.w / total) * 100 : 0
              return (
                <div key={d} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold capitalize">{d}</span>
                    <span className="text-xs text-muted-foreground">{AI_LOADOUT[d].name}</span>
                  </div>
                  <div className="mt-2 font-mono text-lg">
                    {r.w}W <span className="text-muted-foreground">/ {r.l}L</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section aria-labelledby="ach">
          <h2 id="ach" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Achievements · {save.achievements.length}/{ACHIEVEMENTS.length}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map((a) => {
              const got = save.achievements.includes(a.id)
              return (
                <li
                  key={a.id}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-4',
                    got ? 'border-primary/40 bg-primary/10' : 'border-border bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
                      got ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
                    )}
                  >
                    {got ? <Sparkles className="size-5" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">
                      {a.name}
                      <span className="sr-only">{got ? ' (unlocked)' : ' (locked)'}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">{a.description}</div>
                  </div>
                  <span className="font-mono text-xs text-primary">+{a.reward}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section aria-labelledby="hist">
          <h2 id="hist" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Recent matches
          </h2>
          {save.history.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No matches yet. Rack &apos;em up!
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {save.history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {h.winnerName} <span className="text-muted-foreground">beat</span> {h.loserName}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{h.reason}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-xs font-semibold',
                        h.humanWon === true && 'bg-primary/15 text-primary',
                        h.humanWon === false && 'bg-destructive/15 text-destructive',
                        h.humanWon === null && 'bg-secondary text-muted-foreground',
                      )}
                    >
                      {h.humanWon === null ? '2P' : h.humanWon ? 'Win' : 'Loss'}
                      {h.difficulty ? ` · ${h.difficulty}` : ''}
                    </span>
                    <span className="text-xs text-muted-foreground">{timeAgo(h.at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
