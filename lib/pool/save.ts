import { useSyncExternalStore } from 'react'
import type { Difficulty, MatchState, Mode } from './rules'

export type AimGuide = 'full' | 'short' | 'off'
export type Theme = 'midnight' | 'carbon' | 'baize' | 'daylight'
export type Accent = 'brass' | 'ice' | 'coral' | 'mint'

export interface Settings {
  sound: boolean
  volume: number
  aimGuide: AimGuide
  screenShake: boolean
  effectsIntensity: number
  theme: Theme
  accent: Accent
  legendaryFinale: boolean
  reduceMotion: boolean
}

export interface ProfileLoadout {
  name: string
  cue: string
  effect: string
}

export interface SavedBall {
  id: number
  x: number
  y: number
  active: boolean
  rot?: number[]
}

export interface SavedMatch {
  v: 1
  match: MatchState
  balls: SavedBall[]
  savedAt: number
}

export interface HistoryEntry {
  at: number
  mode: Mode
  difficulty?: Difficulty
  winnerName: string
  loserName: string
  humanWon: boolean | null
  reason: string
}

export interface Stats {
  gamesPlayed: number
  wins: number
  losses: number
  vsAI: Record<Difficulty, { w: number; l: number }>
  pvpGames: number
  ballsPotted: number
  fouls: number
  shots: number
  currentStreak: number
  bestStreak: number
  bestRun: number
  breakAndRuns: number
  practiceRacks: number
  practiceBest: number | null
}

/** Toggles unlocked from the hidden developer menu in Settings. */
export interface Cheats {
  /** Every Locker item costs 0 coins while enabled. */
  freeShop: boolean
}

export interface SaveData {
  version: 1
  coins: number
  cheats: Cheats
  owned: { cues: string[]; tables: string[]; balls: string[]; effects: string[] }
  profiles: [ProfileLoadout, ProfileLoadout]
  table: string
  balls: string
  lastDifficulty: Difficulty
  settings: Settings
  stats: Stats
  achievements: string[]
  history: HistoryEntry[]
  currentMatch: SavedMatch | null
  createdAt: number
  updatedAt: number
}

// Storage keys keep the original name so existing players don't lose progress after the rename.
const KEY = 'cueclub.save.v1'
const BACKUP_KEY = 'cueclub.save.v1.backup'

/** Upper bound for the coin balance so huge values can't overflow the UI or JSON. */
export const MAX_COINS = 999_999_999

export function defaultSave(): SaveData {
  const now = Date.now()
  return {
    version: 1,
    coins: 400,
    cheats: { freeShop: false },
    owned: {
      cues: ['house', 'rosewood'],
      tables: ['classic', 'tournament'],
      balls: ['classic', 'tour'],
      effects: ['sparks', 'shockwave'],
    },
    profiles: [
      { name: 'Player 1', cue: 'rosewood', effect: 'sparks' },
      { name: 'Player 2', cue: 'house', effect: 'shockwave' },
    ],
    table: 'classic',
    balls: 'classic',
    lastDifficulty: 'medium',
    settings: {
      sound: true,
      volume: 0.7,
      aimGuide: 'full',
      screenShake: true,
      effectsIntensity: 1,
      theme: 'midnight',
      accent: 'brass',
      legendaryFinale: true,
      reduceMotion: false,
    },
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      vsAI: { easy: { w: 0, l: 0 }, medium: { w: 0, l: 0 }, hard: { w: 0, l: 0 }, insane: { w: 0, l: 0 } },
      pvpGames: 0,
      ballsPotted: 0,
      fouls: 0,
      shots: 0,
      currentStreak: 0,
      bestStreak: 0,
      bestRun: 0,
      breakAndRuns: 0,
      practiceRacks: 0,
      practiceBest: null,
    },
    achievements: [],
    history: [],
    currentMatch: null,
    createdAt: now,
    updatedAt: now,
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Deep-merges stored data onto defaults so new fields added in updates never break old saves. */
function merge<T>(base: T, incoming: unknown): T {
  if (!isObj(base) || !isObj(incoming)) {
    if (incoming === undefined || incoming === null) return base
    if (Array.isArray(base)) return (Array.isArray(incoming) ? incoming : base) as T
    if (typeof base === typeof incoming) return incoming as T
    return base
  }
  const out: Record<string, unknown> = { ...base }
  for (const k of Object.keys(incoming)) {
    const b = (base as Record<string, unknown>)[k]
    const v = incoming[k]
    if (b === undefined) out[k] = v
    else if (b === null) out[k] = v
    else out[k] = merge(b, v)
  }
  return out as T
}

function sanitize(raw: unknown): SaveData {
  const merged = merge(defaultSave(), raw)
  const d = defaultSave()
  for (const k of Object.keys(d.owned) as (keyof SaveData['owned'])[]) {
    merged.owned[k] = Array.from(new Set([...d.owned[k], ...merged.owned[k].filter((x) => typeof x === 'string')]))
  }
  if (!Array.isArray(merged.profiles) || merged.profiles.length !== 2) merged.profiles = d.profiles
  merged.profiles = merged.profiles.map((p, i) => merge(d.profiles[i], p)) as SaveData['profiles']
  merged.coins = Number.isFinite(merged.coins) ? Math.min(MAX_COINS, Math.max(0, Math.floor(merged.coins))) : d.coins
  merged.cheats = { freeShop: merged.cheats?.freeShop === true }
  merged.history = merged.history.slice(0, 30)
  return merged
}

function readStorage(): SaveData {
  if (typeof window === 'undefined') return defaultSave()
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(BACKUP_KEY)
    if (!raw) return defaultSave()
    return sanitize(JSON.parse(raw))
  } catch {
    try {
      const backup = window.localStorage.getItem(BACKUP_KEY)
      if (backup) return sanitize(JSON.parse(backup))
    } catch {}
    return defaultSave()
  }
}

const SERVER_SNAPSHOT = defaultSave()
let state: SaveData = SERVER_SNAPSHOT
let loaded = false
const listeners = new Set<() => void>()
let persistRequested = false
let backupTimer: ReturnType<typeof setTimeout> | null = null

function ensureLoaded() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  state = readStorage()
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      try {
        state = sanitize(JSON.parse(e.newValue))
        listeners.forEach((l) => l())
      } catch {}
    }
  })
}

function persist() {
  if (typeof window === 'undefined') return
  try {
    const json = JSON.stringify(state)
    window.localStorage.setItem(KEY, json)
    if (backupTimer) clearTimeout(backupTimer)
    backupTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(BACKUP_KEY, json)
      } catch {}
    }, 4000)
  } catch {}
  if (!persistRequested && navigator.storage?.persist) {
    persistRequested = true
    void navigator.storage.persist().catch(() => {})
  }
}

export function getSave(): SaveData {
  ensureLoaded()
  return state
}

export function updateSave(fn: (s: SaveData) => SaveData) {
  ensureLoaded()
  state = { ...fn(state), updatedAt: Date.now() }
  persist()
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  ensureLoaded()
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSave(): SaveData {
  return useSyncExternalStore(subscribe, getSave, () => SERVER_SNAPSHOT)
}

export function exportSave(): string {
  const json = JSON.stringify({ ...getSave(), currentMatch: null })
  return btoa(unescape(encodeURIComponent(json)))
}

export function importSave(code: string): boolean {
  try {
    const trimmed = code.trim()
    const json = trimmed.startsWith('{') ? trimmed : decodeURIComponent(escape(atob(trimmed)))
    const parsed = JSON.parse(json)
    if (!isObj(parsed) || parsed.version !== 1) return false
    state = sanitize(parsed)
    persist()
    listeners.forEach((l) => l())
    return true
  } catch {
    return false
  }
}

export function resetSave() {
  state = defaultSave()
  persist()
  listeners.forEach((l) => l())
}
