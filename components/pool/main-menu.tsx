'use client'

import { BarChart3, Bot, Play, RotateCcw, Settings2, Sparkles, Target, Users } from 'lucide-react'
import { useState } from 'react'
import { ACHIEVEMENTS } from '@/lib/pool/achievements'
import { AI_LOADOUT, getTable } from '@/lib/pool/cosmetics'
import type { Difficulty, Mode } from '@/lib/pool/rules'
import { updateSave, useSave } from '@/lib/pool/save'
import { cn } from '@/lib/utils'
import { CoinBadge } from './coin-badge'
import { TablePreview } from './previews'

const DIFFICULTIES: { id: Difficulty; label: string; desc: string }[] = [
  { id: 'easy', label: 'Easy', desc: 'Misses often, no strategy' },
  { id: 'medium', label: 'Medium', desc: 'Solid potter, some mistakes' },
  { id: 'hard', label: 'Hard', desc: 'Plays position and safeties' },
  { id: 'insane', label: 'Insane', desc: 'Near-perfect. Good luck.' },
]

export function timeAgo(ts: number) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  return `${d}d ago`
}

interface MainMenuProps {
  onStart: (mode: Mode, difficulty: Difficulty, resume?: boolean) => void
  onNavigate: (screen: 'locker' | 'stats' | 'settings') => void
}

export function MainMenu({ onStart, onNavigate }: MainMenuProps) {
  const save = useSave()
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null)
  const diff = difficulty ?? save.lastDifficulty
  const cm = save.currentMatch

  const setName = (i: 0 | 1, name: string) => {
    updateSave((s) => {
      const profiles = [...s.profiles] as typeof s.profiles
      profiles[i] = { ...profiles[i], name: name.slice(0, 16) }
      return { ...s, profiles }
    })
  }

  const playAI = () => {
    updateSave((s) => ({ ...s, lastDifficulty: diff }))
    onStart('ai', diff)
  }

  const record = save.stats.vsAI[diff]
  const table = getTable(save.table)

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto grid min-h-dvh max-w-7xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex flex-col gap-8 px-5 py-6 md:px-10 md:py-10">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="relative inline-flex size-8 items-center justify-center rounded-full bg-foreground shadow-[inset_-3px_-4px_6px_rgba(0,0,0,0.35)]">
                <span className="flex size-4 items-center justify-center rounded-full bg-background font-mono text-[9px] font-bold text-foreground">
                  8
                </span>
              </span>
              <span className="text-base font-black tracking-[0.18em]">DOWNSHOT</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground sm:inline-flex">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                {save.achievements.length}/{ACHIEVEMENTS.length}
              </span>
              <CoinBadge coins={save.coins} />
            </div>
          </header>

          <section className="flex flex-col gap-3">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">8-Ball · Real rules</p>
            <h1 className="text-balance text-5xl font-bold leading-[0.95] tracking-tight md:text-6xl">
              Rack &apos;em.
              <br />
              <span className="text-muted-foreground">Run the table.</span>
            </h1>
            <p className="max-w-md text-pretty leading-relaxed text-muted-foreground">
              Full WPA-style 8-ball with called pockets, ball-in-hand fouls and real cue-ball spin. Your progress
              saves on this device automatically.
            </p>
          </section>

          {cm && (
            <section
              aria-label="Saved match"
              className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">Match in progress</span>
                <span className="font-medium">
                  {cm.match.mode === 'practice'
                    ? 'Practice table'
                    : `${cm.match.players[0].name} vs ${cm.match.players[1].name}`}
                  {cm.match.mode === 'ai' && (
                    <span className="text-muted-foreground"> · {DIFFICULTIES.find((d) => d.id === cm.match.difficulty)?.label}</span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">Saved {timeAgo(cm.savedAt)}</span>
              </div>
              <button
                type="button"
                onClick={() => onStart(cm.match.mode, cm.match.difficulty, true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Continue
              </button>
            </section>
          )}

          <section className="flex flex-col gap-3" aria-label="Game modes">
            <div className="rounded-2xl border border-border bg-card p-4 md:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-secondary">
                    <Bot className="size-5 text-primary" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-semibold">Versus AI</h2>
                    <p className="text-sm text-muted-foreground">
                      Opponent: <span className="text-foreground">{AI_LOADOUT[diff].name}</span>
                      <span className="font-mono"> · {record.w}W {record.l}L</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={playAI}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="size-4" aria-hidden="true" />
                  Play
                </button>
              </div>
              <div role="radiogroup" aria-label="AI difficulty" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={diff === d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors',
                      diff === d.id
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-background/40 hover:bg-secondary',
                    )}
                  >
                    <span className={cn('text-sm font-semibold', diff === d.id && 'text-primary')}>{d.label}</span>
                    <span className="text-xs leading-snug text-muted-foreground">{d.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 md:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-secondary">
                    <Users className="size-5 text-accent" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-semibold">Local 2 Player</h2>
                    <p className="text-sm text-muted-foreground">Take turns on one device</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStart('pvp', diff)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 font-semibold text-foreground transition-colors hover:bg-secondary/70"
                >
                  <Play className="size-4" aria-hidden="true" />
                  Play
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {([0, 1] as const).map((i) => (
                  <label key={i} className="flex flex-col gap-1">
                    <span className={cn('text-xs font-medium', i === 0 ? 'text-player-one' : 'text-player-two')}>
                      Player {i + 1}
                    </span>
                    <input
                      value={save.profiles[i].name}
                      onChange={(e) => setName(i, e.target.value)}
                      maxLength={16}
                      className="rounded-lg border border-input bg-background/50 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStart('practice', diff)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:bg-secondary md:p-5"
            >
              <span className="flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-secondary group-hover:bg-background">
                  <Target className="size-5 text-foreground" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">Practice</span>
                  <span className="block text-sm text-muted-foreground">
                    Clear the rack in as few shots as you can
                    {save.stats.practiceBest !== null && ` · best ${save.stats.practiceBest}`}
                  </span>
                </span>
              </span>
              <Play className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </section>

          <nav aria-label="More" className="mt-auto grid grid-cols-3 gap-2">
            {(
              [
                { id: 'locker', label: 'Locker', icon: Sparkles },
                { id: 'stats', label: 'Stats', icon: BarChart3 },
                { id: 'settings', label: 'Settings', icon: Settings2 },
              ] as const
            ).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onNavigate(n.id)}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card py-3 text-sm font-medium transition-colors hover:bg-secondary"
              >
                <n.icon className="size-5 text-muted-foreground" aria-hidden="true" />
                {n.label}
              </button>
            ))}
          </nav>
        </div>

        <aside
          aria-label="Your table"
          className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-center lg:gap-6 lg:px-10 lg:py-10"
        >
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Your table</span>
            <span className="text-sm font-medium">{table.name}</span>
          </div>
          <div className="rounded-3xl border border-border bg-card p-6">
            <TablePreview table={table} />
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: 'Wins', value: save.stats.wins },
              { label: 'Best streak', value: save.stats.bestStreak },
              { label: 'Balls potted', value: save.stats.ballsPotted },
            ].map((s) => (
              <div key={s.label} className="flex flex-col-reverse gap-0.5 rounded-xl border border-border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className="font-mono text-2xl font-semibold">{s.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </div>
  )
}
