'use client'

/**
 * Hidden developer menu at the bottom of Settings.
 * The faint version label is a button; tapping it asks for a 4-digit code.
 * Once unlocked (for this visit only) you can grant coins, make the shop free, or unlock everything.
 */
import { Coins, KeyRound, Lock, Sparkles, Unlock } from 'lucide-react'
import { useState } from 'react'
import { CODE_LENGTH, addCoins, isSecretCode, setCoins, setFreeShop, unlockAll } from '@/lib/pool/cheats'
import { MAX_COINS, useSave } from '@/lib/pool/save'
import { cn } from '@/lib/utils'

type Stage = 'hidden' | 'code' | 'unlocked'

const QUICK_AMOUNTS = [1_000, 10_000, 100_000, 1_000_000]

export function SecretMenu() {
  const [stage, setStage] = useState<Stage>('hidden')

  return (
    <div className="flex flex-col items-center gap-4 pb-6">
      {stage === 'code' && <CodeEntry onUnlock={() => setStage('unlocked')} onCancel={() => setStage('hidden')} />}
      {stage === 'unlocked' && <CheatPanel onLock={() => setStage('hidden')} />}
      <button
        type="button"
        onClick={() => setStage((s) => (s === 'hidden' ? 'code' : s))}
        aria-label="Developer options"
        className="rounded px-2 py-1 font-mono text-[11px] text-muted-foreground/40 transition-colors hover:text-muted-foreground/70"
      >
        DOWNSHOT v1.0
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 1: 4-digit code entry
// ---------------------------------------------------------------------------

function CodeEntry({ onUnlock, onCancel }: { onUnlock: () => void; onCancel: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)

  const handleChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH)
    setCode(digits)
    setError(false)
    // Check automatically as soon as all digits are in.
    if (digits.length === CODE_LENGTH) {
      if (isSecretCode(digits)) onUnlock()
      else {
        setError(true)
        setCode('')
      }
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5">
      <KeyRound className="size-5 text-primary" aria-hidden="true" />
      <label htmlFor="secret-code" className="text-sm font-medium">
        Enter access code
      </label>
      {/* Visual digit boxes sit on top of one real input so typing, pasting and screen readers all work. */}
      <div className="relative">
        <input
          id="secret-code"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={code}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onCancel()}
          maxLength={CODE_LENGTH}
          aria-invalid={error}
          aria-describedby={error ? 'secret-code-error' : undefined}
          className="absolute inset-0 cursor-text opacity-0"
        />
        <div className={cn('pointer-events-none flex gap-2', error && 'animate-shake')} aria-hidden="true">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span
              key={i}
              className={cn(
                'flex size-12 items-center justify-center rounded-xl border-2 bg-background font-mono text-xl',
                error ? 'border-destructive' : i === code.length ? 'border-primary' : 'border-border',
              )}
            >
              {i < code.length ? '•' : ''}
            </span>
          ))}
        </div>
      </div>
      {error && (
        <p id="secret-code-error" role="alert" className="text-sm text-destructive">
          Wrong code
        </p>
      )}
      <button type="button" onClick={onCancel} className="text-sm text-muted-foreground hover:text-foreground">
        Cancel
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 2: cheat controls
// ---------------------------------------------------------------------------

function CheatPanel({ onLock }: { onLock: () => void }) {
  const save = useSave()
  const [amount, setAmount] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const parsed = Number(amount)
  const amountValid = amount !== '' && Number.isFinite(parsed) && parsed >= 0

  const flash = (msg: string) => {
    setNotice(msg)
    setTimeout(() => setNotice(null), 2500)
  }

  return (
    <section
      aria-labelledby="secret-menu-title"
      className="flex w-full flex-col gap-5 rounded-2xl border border-primary/50 bg-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="secret-menu-title" className="flex items-center gap-2 font-semibold">
          <Unlock className="size-4 text-primary" aria-hidden="true" /> Secret menu
        </h2>
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Lock className="size-3.5" aria-hidden="true" /> Lock
        </button>
      </div>

      {/* Coins */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-medium">Coins</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-sm text-primary">
            <Coins className="size-4" aria-hidden="true" /> {save.coins.toLocaleString()}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_AMOUNTS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                addCoins(n)
                flash(`Added ${n.toLocaleString()} coins`)
              }}
              className="rounded-lg bg-secondary px-3 py-1.5 font-mono text-sm font-medium hover:bg-secondary/70"
            >
              +{n.toLocaleString()}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="coin-amount" className="sr-only">
            Custom coin amount
          </label>
          <input
            id="coin-amount"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_COINS}
            placeholder="Any amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-40 rounded-lg border border-input bg-background/50 px-3 py-1.5 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="button"
            disabled={!amountValid}
            onClick={() => {
              addCoins(parsed)
              flash(`Added ${Math.floor(parsed).toLocaleString()} coins`)
              setAmount('')
            }}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            disabled={!amountValid}
            onClick={() => {
              setCoins(parsed)
              flash(`Balance set to ${Math.min(MAX_COINS, Math.floor(parsed)).toLocaleString()}`)
              setAmount('')
            }}
            className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold hover:bg-secondary/70 disabled:opacity-50"
          >
            Set exactly
          </button>
        </div>
      </div>

      {/* Shop */}
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium">Free shop</div>
            <div className="text-sm text-muted-foreground">Every Locker item costs 0 coins</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={save.cheats.freeShop}
            aria-label="Free shop"
            onClick={() => setFreeShop(!save.cheats.freeShop)}
            className={cn(
              'relative h-7 w-12 shrink-0 rounded-full transition-colors',
              save.cheats.freeShop ? 'bg-primary' : 'bg-secondary',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-1 size-5 rounded-full bg-foreground transition-all',
                save.cheats.freeShop ? 'left-6' : 'left-1',
              )}
            />
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            unlockAll()
            flash('Every item unlocked')
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-semibold hover:bg-secondary/70"
        >
          <Sparkles className="size-4" aria-hidden="true" /> Unlock every item
        </button>
      </div>

      {notice && (
        <p role="status" className="text-sm text-primary">
          {notice}
        </p>
      )}
    </section>
  )
}
