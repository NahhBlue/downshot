'use client'

import { Home, Play, RefreshCw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { AchievementDef } from '@/lib/pool/achievements'
import type { GameResult } from '@/lib/pool/engine'
import type { AimGuide, Settings } from '@/lib/pool/save'
import { cn } from '@/lib/utils'

function Overlay({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>('button')
    first?.focus()
  }, [])
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        ref={ref}
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-2 duration-300"
      >
        {children}
      </div>
    </div>
  )
}

interface PauseMenuProps {
  settings: Settings
  onResume: () => void
  onRestart: () => void
  onQuit: () => void
  onSettings: (s: Partial<Settings>) => void
}

export function PauseMenu({ settings, onResume, onRestart, onQuit, onSettings }: PauseMenuProps) {
  return (
    <Overlay label="Paused">
      <h2 className="text-xl font-semibold">Paused</h2>
      <p className="mt-1 text-sm text-muted-foreground">Your match is saved after every shot.</p>
      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={onResume}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground"
        >
          <Play className="size-4" aria-hidden="true" /> Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-2.5 font-medium"
        >
          <RefreshCw className="size-4" aria-hidden="true" /> Restart game
        </button>
        <button
          type="button"
          onClick={onQuit}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 font-medium hover:bg-secondary"
        >
          <Home className="size-4" aria-hidden="true" /> Save &amp; quit to menu
        </button>
      </div>
      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm">Sound</span>
          <button
            type="button"
            onClick={() => onSettings({ sound: !settings.sound })}
            aria-pressed={settings.sound}
            className="inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-sm"
          >
            {settings.sound ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            {settings.sound ? 'On' : 'Off'}
          </button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">Aim guide</span>
          <div role="radiogroup" aria-label="Aim guide" className="flex rounded-lg bg-secondary p-0.5">
            {(['full', 'short', 'off'] as AimGuide[]).map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={settings.aimGuide === g}
                onClick={() => onSettings({ aimGuide: g })}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium capitalize',
                  settings.aimGuide === g ? 'bg-background text-foreground' : 'text-muted-foreground',
                )}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Overlay>
  )
}

interface GameOverProps {
  result: GameResult
  coins: number
  earned: AchievementDef[]
  onRematch: () => void
  onMenu: () => void
}

export function GameOver({ result, coins, earned, onRematch, onMenu }: GameOverProps) {
  const title =
    result.mode === 'practice'
      ? 'Rack cleared!'
      : result.humanWon === false
        ? `${result.winnerName} wins`
        : result.humanWon
          ? 'You win!'
          : `${result.winnerName} wins!`
  return (
    <Overlay label="Game over">
      <div className="flex flex-col items-center text-center">
        <span
          className={cn(
            'inline-flex size-14 items-center justify-center rounded-full',
            result.humanWon === false ? 'bg-secondary text-muted-foreground' : 'bg-primary/15 text-primary',
          )}
        >
          <Trophy className="size-7" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-balance text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">{result.reason}</p>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-secondary/60 p-2">
          <dt className="text-xs text-muted-foreground">Coins</dt>
          <dd className="font-mono text-lg font-semibold text-primary">+{coins}</dd>
        </div>
        <div className="rounded-xl bg-secondary/60 p-2">
          <dt className="text-xs text-muted-foreground">Best run</dt>
          <dd className="font-mono text-lg font-semibold">{result.bestRun}</dd>
        </div>
        <div className="rounded-xl bg-secondary/60 p-2">
          <dt className="text-xs text-muted-foreground">{result.mode === 'practice' ? 'Shots' : 'Flawless'}</dt>
          <dd className="font-mono text-lg font-semibold">
            {result.mode === 'practice' ? result.practiceShots : result.flawless ? 'Yes' : 'No'}
          </dd>
        </div>
      </dl>
      {result.breakAndRun && (
        <p className="mt-3 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-center text-sm font-medium text-primary">
          Break &amp; run!
        </p>
      )}
      {earned.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5" aria-label="Achievements unlocked">
          {earned.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm">
              <Sparkles className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="flex-1 font-medium">{a.name}</span>
              <span className="font-mono text-xs text-primary">+{a.reward}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onRematch}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {result.mode === 'practice' ? 'Rack again' : 'Rematch'}
        </button>
        <button
          type="button"
          onClick={onMenu}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-2.5 font-medium"
        >
          <Home className="size-4" aria-hidden="true" /> Menu
        </button>
      </div>
    </Overlay>
  )
}
