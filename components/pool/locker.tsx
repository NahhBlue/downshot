'use client'

import { Check, Crown, Lock, Orbit, Play, Radiation } from 'lucide-react'
import { useState } from 'react'
import { effectivePrice } from '@/lib/pool/cheats'
import { BALL_SETS, CUES, EFFECTS, FINALE_EFFECTS, TABLES } from '@/lib/pool/cosmetics'
import { type SaveData, updateSave, useSave } from '@/lib/pool/save'
import { cn } from '@/lib/utils'
import { BallSetPreview, CuePreview, EffectPreview, TablePreview } from './previews'
import { ScreenHeader } from './screen-header'

type Tab = 'cues' | 'effects' | 'balls' | 'tables'

const TABS: { id: Tab; label: string }[] = [
  { id: 'cues', label: 'Cues' },
  { id: 'effects', label: 'Pot effects' },
  { id: 'balls', label: 'Balls' },
  { id: 'tables', label: 'Tables' },
]

interface Item {
  id: string
  name: string
  price: number
  blurb?: string
  legendary?: boolean
}

export function Locker({ onBack }: { onBack: () => void }) {
  const save = useSave()
  const [tab, setTab] = useState<Tab>('cues')
  const [slot, setSlot] = useState<0 | 1>(0)
  const [playKeys, setPlayKeys] = useState<Record<string, number>>({})
  const [finaleIds, setFinaleIds] = useState<Record<string, boolean>>({})

  const replay = (id: string, finale: boolean) => {
    setFinaleIds((f) => ({ ...f, [id]: finale }))
    setPlayKeys((k) => ({ ...k, [id]: (k[id] ?? 0) + 1 }))
  }

  const perPlayer = tab === 'cues' || tab === 'effects'
  const items: Item[] = tab === 'cues' ? CUES : tab === 'effects' ? EFFECTS : tab === 'balls' ? BALL_SETS : TABLES
  const owned = save.owned[tab]

  const equippedId =
    tab === 'cues'
      ? save.profiles[slot].cue
      : tab === 'effects'
        ? save.profiles[slot].effect
        : tab === 'balls'
          ? save.balls
          : save.table

  const equip = (id: string) => {
    updateSave((s): SaveData => {
      if (tab === 'cues' || tab === 'effects') {
        const profiles = [...s.profiles] as SaveData['profiles']
        profiles[slot] = { ...profiles[slot], [tab === 'cues' ? 'cue' : 'effect']: id }
        return { ...s, profiles }
      }
      if (tab === 'balls') return { ...s, balls: id }
      return { ...s, table: id }
    })
  }

  /** Deducts the effective price (0 with the free-shop cheat) and equips the item. */
  const buy = (item: Item) => {
    updateSave((s): SaveData => {
      const price = effectivePrice(item.price, s)
      if (s.coins < price || s.owned[tab].includes(item.id)) return s
      return {
        ...s,
        coins: s.coins - price,
        owned: { ...s.owned, [tab]: [...s.owned[tab], item.id] },
      }
    })
    equip(item.id)
  }

  return (
    <div className="min-h-dvh bg-background">
      <ScreenHeader title="Locker" onBack={onBack} coins={save.coins} />
      <main className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 md:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div role="tablist" aria-label="Item categories" className="flex gap-1 overflow-x-auto rounded-xl bg-card p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                  tab === t.id ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          {perPlayer ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Equip for</span>
              <div role="radiogroup" aria-label="Player" className="flex rounded-xl bg-card p-1">
                {([0, 1] as const).map((i) => (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={slot === i}
                    onClick={() => setSlot(i)}
                    className={cn(
                      'max-w-36 truncate rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                      slot === i
                        ? i === 0
                          ? 'bg-player-one text-primary-foreground'
                          : 'bg-player-two text-accent-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {save.profiles[i].name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Shared by everyone at the table</p>
          )}
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="tabpanel">
          {items.map((item) => {
            const isOwned = owned.includes(item.id)
            const isEquipped = equippedId === item.id
            const price = effectivePrice(item.price, save)
            const canAfford = save.coins >= price
            const effect = tab === 'effects' ? (EFFECTS.find((c) => c.id === item.id) ?? EFFECTS[0]) : null
            return (
              <li
                key={item.id}
                className={cn(
                  'flex flex-col overflow-hidden rounded-2xl border bg-card transition-colors',
                  isEquipped ? 'border-primary' : item.legendary ? 'border-primary/40' : 'border-border',
                )}
              >
                <div className="relative bg-background/60 px-4 py-3">
                  {tab === 'cues' && <CuePreview cue={CUES.find((c) => c.id === item.id) ?? CUES[0]} />}
                  {tab === 'tables' && <TablePreview table={TABLES.find((c) => c.id === item.id) ?? TABLES[0]} />}
                  {tab === 'balls' && <BallSetPreview set={BALL_SETS.find((c) => c.id === item.id) ?? BALL_SETS[0]} />}
                  {effect && (
                    <>
                      <EffectPreview
                        effect={effect}
                        playKey={playKeys[item.id] ?? 0}
                        finale={finaleIds[item.id] ?? false}
                      />
                      <div className="absolute bottom-2 right-2 flex gap-1.5">
                        {FINALE_EFFECTS.has(effect.kind) && (
                          <button
                            type="button"
                            onClick={() => replay(item.id, true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-secondary/90 px-2 py-1 text-xs font-medium"
                            aria-label={`Preview the ${item.name} 8-ball win finale`}
                          >
                            {effect.kind === 'nuke' ? (
                              <Radiation className="size-3" aria-hidden="true" />
                            ) : (
                              <Orbit className="size-3" aria-hidden="true" />
                            )}
                            Finale
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => replay(item.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg bg-secondary/90 px-2 py-1 text-xs font-medium"
                          aria-label={`Preview ${item.name}`}
                        >
                          <Play className="size-3" aria-hidden="true" /> Preview
                        </button>
                      </div>
                    </>
                  )}
                  {item.legendary && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
                      <Crown className="size-3" aria-hidden="true" /> Legendary
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div>
                    <h3 className="font-semibold">{item.name}</h3>
                    {item.blurb && <p className="text-sm leading-relaxed text-muted-foreground">{item.blurb}</p>}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <span className="font-mono text-sm text-muted-foreground">
                      {isOwned && item.price > 0 ? (
                        'Owned'
                      ) : price === 0 ? (
                        <>
                          {item.price > 0 && <s className="mr-1.5 opacity-60">{item.price.toLocaleString()}</s>}
                          Free
                        </>
                      ) : (
                        `${price.toLocaleString()} coins`
                      )}
                    </span>
                    {isEquipped ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/15 px-3 py-1.5 text-sm font-semibold text-primary">
                        <Check className="size-4" aria-hidden="true" /> Equipped
                      </span>
                    ) : isOwned ? (
                      <button
                        type="button"
                        onClick={() => equip(item.id)}
                        className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold hover:bg-secondary/70"
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => buy(item)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold',
                          canAfford
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'cursor-not-allowed bg-secondary text-muted-foreground',
                        )}
                      >
                        {!canAfford && <Lock className="size-3.5" aria-hidden="true" />}
                        Buy
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="text-sm text-muted-foreground">
          Earn coins by potting balls, winning games, clearing practice racks and unlocking achievements.
        </p>
      </main>
    </div>
  )
}
