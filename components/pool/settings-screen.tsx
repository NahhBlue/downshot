'use client'

import { Copy, Download, Upload } from 'lucide-react'
import { useState } from 'react'
import {
  type Accent,
  type AimGuide,
  type Settings,
  type Theme,
  exportSave,
  importSave,
  resetSave,
  updateSave,
  useSave,
} from '@/lib/pool/save'
import { cn } from '@/lib/utils'
import { timeAgo } from './main-menu'
import { ScreenHeader } from './screen-header'
import { SecretMenu } from './secret-menu'

const THEMES: { id: Theme; label: string; bg: string; card: string; dot: string }[] = [
  { id: 'midnight', label: 'Midnight', bg: '#161b24', card: '#232a35', dot: '#E9B949' },
  { id: 'carbon', label: 'Carbon', bg: '#151515', card: '#262626', dot: '#E9B949' },
  { id: 'baize', label: 'Baize', bg: '#14271f', card: '#1f3a2e', dot: '#E9B949' },
  { id: 'daylight', label: 'Daylight', bg: '#f4f6f9', card: '#ffffff', dot: '#B9852A' },
]

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'brass', label: 'Brass', color: '#E9B949' },
  { id: 'ice', label: 'Ice', color: '#6CC4EE' },
  { id: 'coral', label: 'Coral', color: '#F07A62' },
  { id: 'mint', label: 'Mint', color: '#5FDDAA' },
]

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="font-medium">{label}</div>
        {hint && <div className="text-sm text-muted-foreground">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-secondary p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
            value === o.value ? 'bg-background text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const save = useSave()
  const st = save.settings
  const [importText, setImportText] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const set = (patch: Partial<Settings>) => updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }))

  const setName = (i: 0 | 1, name: string) =>
    updateSave((s) => {
      const profiles = [...s.profiles] as typeof s.profiles
      profiles[i] = { ...profiles[i], name: name.slice(0, 16) }
      return { ...s, profiles }
    })

  const flash = (msg: string) => {
    setNotice(msg)
    setTimeout(() => setNotice(null), 3000)
  }

  return (
    <div className="min-h-dvh bg-background">
      <ScreenHeader title="Settings" onBack={onBack} coins={save.coins} />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 md:px-8">
        <section aria-labelledby="appearance">
          <h2 id="appearance" className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Appearance
          </h2>
          <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-col gap-2">
              <span id="theme-label" className="font-medium">
                Theme
              </span>
              <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={st.theme === t.id}
                    onClick={() => set({ theme: t.id })}
                    className={cn(
                      'flex flex-col gap-2 rounded-xl border p-2 text-left transition-colors',
                      st.theme === t.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-secondary',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-12 items-end gap-1 rounded-lg p-1.5"
                      style={{ background: t.bg }}
                    >
                      <span className="h-5 flex-1 rounded" style={{ background: t.card }} />
                      <span className="h-8 flex-1 rounded" style={{ background: t.card }} />
                      <span className="size-3 rounded-full" style={{ background: t.dot }} />
                    </span>
                    <span className="px-1 text-sm font-medium">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span id="accent-label" className="font-medium">
                Accent color
              </span>
              <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={st.accent === a.id}
                    onClick={() => set({ accent: a.id })}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm font-medium transition-colors',
                      st.accent === a.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
                    )}
                  >
                    <span aria-hidden="true" className="size-5 rounded-full" style={{ background: a.color }} />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="gameplay">
          <h2 id="gameplay" className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Gameplay
          </h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            <Row label="Aim guide" hint="How much of the shot line to show">
              <Segmented<AimGuide>
                label="Aim guide"
                value={st.aimGuide}
                onChange={(v) => set({ aimGuide: v })}
                options={[
                  { value: 'full', label: 'Full' },
                  { value: 'short', label: 'Short' },
                  { value: 'off', label: 'Off' },
                ]}
              />
            </Row>
            <Row label="Screen shake" hint="Subtle shake when balls drop">
              <Segmented<number>
                label="Screen shake"
                value={st.screenShake ? 1 : 0}
                onChange={(v) => set({ screenShake: v === 1 })}
                options={[
                  { value: 1, label: 'On' },
                  { value: 0, label: 'Off' },
                ]}
              />
            </Row>
            <Row label="Effect intensity" hint="Particle count for pot effects">
              <Segmented<number>
                label="Effect intensity"
                value={st.effectsIntensity}
                onChange={(v) => set({ effectsIntensity: v })}
                options={[
                  { value: 0.5, label: 'Low' },
                  { value: 1, label: 'Normal' },
                  { value: 1.6, label: 'Epic' },
                ]}
              />
            </Row>
            <Row label="Legendary finale" hint="Tactical Nuke and Black Hole play a full-table finale when you sink the 8 to win">
              <Segmented<number>
                label="Legendary finale"
                value={st.legendaryFinale ? 1 : 0}
                onChange={(v) => set({ legendaryFinale: v === 1 })}
                options={[
                  { value: 1, label: 'On' },
                  { value: 0, label: 'Off' },
                ]}
              />
            </Row>
            <Row label="Reduce motion" hint="Disables shake, softens flashes and UI animation">
              <Segmented<number>
                label="Reduce motion"
                value={st.reduceMotion ? 1 : 0}
                onChange={(v) => set({ reduceMotion: v === 1 })}
                options={[
                  { value: 1, label: 'On' },
                  { value: 0, label: 'Off' },
                ]}
              />
            </Row>
          </div>
        </section>

        <section aria-labelledby="audio">
          <h2 id="audio" className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Audio
          </h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            <Row label="Sound effects">
              <Segmented<number>
                label="Sound effects"
                value={st.sound ? 1 : 0}
                onChange={(v) => set({ sound: v === 1 })}
                options={[
                  { value: 1, label: 'On' },
                  { value: 0, label: 'Off' },
                ]}
              />
            </Row>
            <Row label="Volume">
              <label className="flex items-center gap-3">
                <span className="sr-only">Volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={st.volume}
                  onChange={(e) => set({ volume: Number(e.target.value) })}
                  className="range-brass w-48"
                />
                <span className="w-10 text-right font-mono text-sm">{Math.round(st.volume * 100)}%</span>
              </label>
            </Row>
          </div>
        </section>

        <section aria-labelledby="players">
          <h2 id="players" className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Players
          </h2>
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
            {([0, 1] as const).map((i) => (
              <label key={i} className="flex flex-col gap-1">
                <span className={cn('text-sm font-medium', i === 0 ? 'text-player-one' : 'text-player-two')}>
                  Player {i + 1} name
                </span>
                <input
                  value={save.profiles[i].name}
                  onChange={(e) => setName(i, e.target.value)}
                  maxLength={16}
                  className="rounded-lg border border-input bg-background/50 px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
            ))}
          </div>
        </section>

        <section aria-labelledby="data">
          <h2 id="data" className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Save data
          </h2>
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Progress saves automatically in this browser after every shot (last saved {timeAgo(save.updatedAt)}). For
              extra safety, or to move your progress to another device, export a backup.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(exportSave())
                    flash('Backup code copied to clipboard')
                  } catch {
                    flash('Could not access the clipboard — use Download instead')
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/70"
              >
                <Copy className="size-4" aria-hidden="true" /> Copy backup code
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([exportSave()], { type: 'text/plain' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `downshot-backup-${new Date().toISOString().slice(0, 10)}.txt`
                  a.click()
                  URL.revokeObjectURL(url)
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/70"
              >
                <Download className="size-4" aria-hidden="true" /> Download backup
              </button>
            </div>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">Restore from backup</span>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={3}
                placeholder="Paste a backup code here"
                className="rounded-lg border border-input bg-background/50 px-3 py-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => {
                  if (importSave(importText)) {
                    setImportText('')
                    flash('Backup restored')
                  } else flash('That backup code is not valid')
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Upload className="size-4" aria-hidden="true" /> Restore
              </button>
              {confirmReset ? (
                <>
                  <span className="text-sm text-destructive">Erase all progress?</span>
                  <button
                    type="button"
                    onClick={() => {
                      resetSave()
                      setConfirmReset(false)
                      flash('Progress reset')
                    }}
                    className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-foreground"
                  >
                    Yes, reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl bg-secondary px-4 py-2 text-sm font-medium"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                >
                  Reset progress
                </button>
              )}
            </div>
            {notice && (
              <p role="status" className="text-sm text-primary">
                {notice}
              </p>
            )}
          </div>
        </section>

        <SecretMenu />
      </main>
    </div>
  )
}
