'use client'

import { Bot, Menu, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { AchievementDef } from '@/lib/pool/achievements'
import { getBallSet } from '@/lib/pool/cosmetics'
import { type GameResult, type HudMessage, type HudState, POCKET_NAMES, PoolEngine, fitTable } from '@/lib/pool/engine'
import { type GameLaunch, buildEngineConfig, recordGame, recordShot } from '@/lib/pool/progress'
import type { Difficulty, Mode, PlayerIndex } from '@/lib/pool/rules'
import { type Settings, getSave, updateSave, useSave } from '@/lib/pool/save'
import { cn } from '@/lib/utils'
import { GameOver, PauseMenu } from './game-overlays'
import { PlayerCard } from './player-card'
import { PowerBar } from './power-bar'
import { SpinControl } from './spin-control'

interface GameScreenProps {
  launch: GameLaunch
  onExit: () => void
  onRematch: (mode: Mode, difficulty: Difficulty, breaker: PlayerIndex) => void
}

interface ResultState {
  result: GameResult
  coins: number
  earned: AchievementDef[]
}

const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', insane: 'Insane' }

export function GameScreen({ launch, onExit, onRematch }: GameScreenProps) {
  const save = useSave()
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [engine, setEngine] = useState<PoolEngine | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  const [paused, setPaused] = useState(false)
  const [toasts, setToasts] = useState<(AchievementDef & { key: number })[]>([])
  const [isTouch, setIsTouch] = useState(false)

  const pushToasts = useCallback((earned: AchievementDef[]) => {
    if (!earned.length) return
    const stamped = earned.map((a, i) => ({ ...a, key: Date.now() + i }))
    setToasts((t) => [...t, ...stamped])
    for (const a of stamped) {
      setTimeout(() => setToasts((t) => t.filter((x) => x.key !== a.key)), 4200)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const cfg = buildEngineConfig(launch, getSave())
    let resultTimer: ReturnType<typeof setTimeout> | null = null
    const eng = new PoolEngine(cfg, {
      onSave: (m) => updateSave((s) => ({ ...s, currentMatch: m })),
      onShot: (sum) => {
        let earned: AchievementDef[] = []
        updateSave((s) => {
          const r = recordShot(s, sum)
          earned = r.earned
          return r.next
        })
        pushToasts(earned)
      },
      onGameOver: (r) => {
        let out: ResultState | null = null
        updateSave((s) => {
          const x = recordGame(s, r)
          out = { result: r, coins: x.coins, earned: x.earned }
          return x.next
        })
        resultTimer = setTimeout(() => setResult(out), r.finale ? 4200 : 1400)
      },
    })
    eng.attach(canvas)
    setEngine(eng)
    return () => {
      if (resultTimer) clearTimeout(resultTimer)
      eng.destroy()
    }
  }, [launch, pushToasts])

  useEffect(() => {
    const el = containerRef.current
    if (!el || !engine) return
    const apply = () => {
      const r = el.getBoundingClientRect()
      const { cssW, cssH, vertical } = fitTable(r.width, r.height)
      const canvas = canvasRef.current
      if (!canvas) return
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`
      engine.resize(cssW, cssH, window.devicePixelRatio || 1, vertical)
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [engine])

  useEffect(() => {
    engine?.applySettings(save.settings)
  }, [engine, save.settings])

  useEffect(() => {
    engine?.setPaused(paused)
  }, [engine, paused])

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches)
  }, [])

  useEffect(() => {
    if (!engine) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      if (e.key === 'Escape') {
        if (!result) setPaused((p) => !p)
        return
      }
      if (paused || result) return
      if (t && t.getAttribute('role') === 'group' && /^[ijklo]$/.test(e.key)) return
      if (engine.key(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [engine, paused, result])

  const updateSettings = (patch: Partial<Settings>) => {
    updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  }

  const local = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const ballSet = getBallSet(save.balls)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      {engine && (
        <TopBar
          engine={engine}
          ballSet={ballSet}
          onMenu={() => setPaused(true)}
          sound={save.settings.sound}
          onToggleSound={() => updateSettings({ sound: !save.settings.sound })}
        />
      )}

      <div ref={containerRef} className="relative flex min-h-0 flex-1 items-center justify-center px-2 py-1 md:px-6">
        <canvas
          ref={canvasRef}
          className="touch-none select-none rounded-[28px]"
          aria-label="Pool table. Move the pointer to aim, press and drag back then release to shoot. Keyboard: left and right arrows aim, up and down set power, space shoots."
          role="img"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId)
            } catch {}
            const p = local(e)
            engine?.pointerDown(p.x, p.y, e.pointerType, e.button)
          }}
          onPointerMove={(e) => {
            const p = local(e)
            engine?.pointerMove(p.x, p.y, e.pointerType)
          }}
          onPointerUp={(e) => {
            const p = local(e)
            engine?.pointerUp(p.x, p.y)
          }}
          onPointerCancel={() => engine?.cancelPull()}
        />
        {engine && <TableOverlay engine={engine} />}
      </div>

      {engine && <ControlBar engine={engine} isTouch={isTouch} />}

      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-24 right-4 z-40 flex flex-col gap-2" aria-live="polite">
          {toasts.map((t) => (
            <div
              key={t.key}
              className="flex items-center gap-3 rounded-xl border border-primary/40 bg-card px-4 py-3 shadow-xl animate-in slide-in-from-right-4 fade-in duration-300"
            >
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              <div>
                <div className="text-xs uppercase tracking-wider text-primary">Achievement unlocked</div>
                <div className="text-sm font-semibold">
                  {t.name} <span className="font-mono text-primary">+{t.reward}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {paused && !result && (
        <PauseMenu
          settings={save.settings}
          onResume={() => setPaused(false)}
          onRestart={() => {
            updateSave((s) => ({ ...s, currentMatch: null }))
            onRematch(engine?.match.mode ?? launch.mode, engine?.match.difficulty ?? launch.difficulty, 0)
          }}
          onQuit={() => {
            engine?.save()
            onExit()
          }}
          onSettings={updateSettings}
        />
      )}

      {result && (
        <GameOver
          result={result.result}
          coins={result.coins}
          earned={result.earned}
          onRematch={() =>
            onRematch(result.result.mode, result.result.difficulty, (1 - (engine?.match.breaker ?? 0)) as PlayerIndex)
          }
          onMenu={onExit}
        />
      )}
    </div>
  )
}

function useHud(engine: PoolEngine): HudState {
  return useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot)
}

function TopBar({
  engine,
  ballSet,
  onMenu,
  sound,
  onToggleSound,
}: {
  engine: PoolEngine
  ballSet: ReturnType<typeof getBallSet>
  onMenu: () => void
  sound: boolean
  onToggleSound: () => void
}) {
  const hud = useHud(engine)
  const eightOnTable = engine.balls.some((b) => b.id === 8 && b.active)
  const status = statusText(hud)

  return (
    <header className="flex flex-col gap-2 px-2 pt-2 md:px-6 md:pt-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Pause menu"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card hover:bg-secondary"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        {hud.mode === 'practice' ? (
          <div className="flex flex-1 items-center justify-between gap-3 rounded-2xl border border-border bg-card/80 px-4 py-2">
            <div>
              <div className="text-sm font-semibold">Practice</div>
              <div className="text-xs text-muted-foreground">No rules — clear the table</div>
            </div>
            <dl className="flex gap-4 font-mono text-sm">
              <div className="flex flex-col items-end">
                <dt className="text-xs text-muted-foreground">Shots</dt>
                <dd className="font-semibold">{hud.practiceShots}</dd>
              </div>
              <div className="flex flex-col items-end">
                <dt className="text-xs text-muted-foreground">Left</dt>
                <dd className="font-semibold">{hud.ballsLeft}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <>
            <PlayerCard
              player={hud.players[0]}
              active={hud.current === 0 && hud.phase !== 'over'}
              ballSet={ballSet}
              align="left"
              eightOnTable={eightOnTable}
            />
            <div className="hidden w-48 shrink-0 flex-col items-center text-center lg:flex" aria-live="polite">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                {hud.mode === 'ai' ? `vs AI · ${DIFF_LABEL[hud.difficulty]}` : 'Local match'}
              </span>
              <span className="text-sm font-medium text-balance">{status}</span>
            </div>
            <PlayerCard
              player={hud.players[1]}
              active={hud.current === 1 && hud.phase !== 'over'}
              ballSet={ballSet}
              align="right"
              tag={hud.players[1].isAI ? DIFF_LABEL[hud.difficulty] : undefined}
              eightOnTable={eightOnTable}
            />
          </>
        )}

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={sound ? 'Mute sound' : 'Unmute sound'}
          aria-pressed={!sound}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card hover:bg-secondary"
        >
          {sound ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {hud.mode !== 'practice' && (
        <p className="text-center text-sm font-medium lg:hidden" aria-live="polite">
          {status}
        </p>
      )}
    </header>
  )
}

function statusText(hud: HudState) {
  const name = hud.players[hud.current].name
  switch (hud.phase) {
    case 'ai':
      return `${name} is lining up a shot…`
    case 'placing':
      return hud.kitchenOnly ? 'Place the cue ball behind the head string' : 'Ball in hand — place the cue ball anywhere'
    case 'aiming':
      if (hud.needsCall && hud.calledPocket === null) return 'On the 8 — call a pocket'
      if (hud.needsCall && hud.calledPocket !== null) return `8-ball called ${POCKET_NAMES[hud.calledPocket]}`
      if (hud.isBreak) return `${name} to break`
      return hud.mode === 'practice' ? 'Your shot' : `${name}'s shot`
    case 'striking':
    case 'rolling':
    case 'idle':
      return 'Balls rolling…'
    case 'over':
      return hud.winner !== null ? `${hud.players[hud.winner].name} wins` : 'Game over'
  }
}

function TableOverlay({ engine }: { engine: PoolEngine }) {
  const hud = useHud(engine)
  return (
    <>
      <MessageToast message={hud.message} />
      {hud.aiThinking && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1.5 text-sm backdrop-blur animate-in fade-in">
          <Bot className="size-4 text-player-two" aria-hidden="true" />
          <span>{hud.players[hud.current].name} is thinking</span>
          <span className="flex gap-0.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1 animate-bounce rounded-full bg-muted-foreground"
                style={{ animationDelay: `${i * 120}ms` }}
              />
            ))}
          </span>
        </div>
      )}
    </>
  )
}

function MessageToast({ message }: { message: HudMessage | null }) {
  const [visible, setVisible] = useState<number | null>(null)
  useEffect(() => {
    if (!message) return
    setVisible(message.id)
    const t = setTimeout(() => setVisible((v) => (v === message.id ? null : v)), 2800)
    return () => clearTimeout(t)
  }, [message])
  if (!message || visible !== message.id) return null
  return (
    <div
      key={message.id}
      role="status"
      className={cn(
        'pointer-events-none absolute left-1/2 top-4 z-10 flex max-w-[90%] -translate-x-1/2 flex-col items-center rounded-2xl border px-5 py-2.5 text-center shadow-xl backdrop-blur animate-in fade-in slide-in-from-top-3 duration-300',
        message.tone === 'foul' && 'border-destructive/50 bg-card/95',
        message.tone === 'good' && 'border-primary/50 bg-card/95',
        message.tone === 'info' && 'border-border bg-card/95',
      )}
    >
      <span
        className={cn(
          'text-balance font-semibold',
          message.tone === 'foul' && 'text-destructive',
          message.tone === 'good' && 'text-primary',
        )}
      >
        {message.text}
      </span>
      {message.sub && <span className="text-sm text-muted-foreground">{message.sub}</span>}
    </div>
  )
}

function ControlBar({ engine, isTouch }: { engine: PoolEngine; isTouch: boolean }) {
  const hud = useHud(engine)
  const canAct = hud.humanTurn && hud.phase === 'aiming' && !hud.paused
  const showAI = hud.phase === 'ai' || (!hud.humanTurn && hud.phase !== 'over')
  return (
    <footer className="flex items-center gap-3 border-t border-border bg-card/40 px-3 py-2 md:gap-5 md:px-6 md:py-3">
      <SpinControl
        x={hud.spinX}
        y={hud.spinY}
        enabled={canAct}
        onChange={(x, y) => engine.setSpin(x, y)}
      />
      <PowerBar
        power={hud.power}
        enabled={canAct}
        onChange={(p) => {
          engine.unlockAudio()
          engine.setPowerFromBar(p)
        }}
        onRelease={() => engine.releasePowerBar()}
      />
      <div className="hidden max-w-64 shrink-0 text-xs leading-relaxed text-muted-foreground md:block">
        {showAI
          ? 'Watch your opponent — your turn is next.'
          : hud.phase === 'placing'
            ? 'Move the cue ball and click to place it. Arrow keys nudge, Enter places.'
            : isTouch
              ? 'Drag on the table to aim, then drag the power bar and release to shoot.'
              : 'Move to aim. Press, pull back and release to shoot. Arrows fine-tune, Shift for precision.'}
      </div>
    </footer>
  )
}
