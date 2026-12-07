import { type AchievementDef, checkAchievements } from './achievements'
import { AI_LOADOUT } from './cosmetics'
import type { EngineConfig, GameResult, ShotSummary } from './engine'
import type { Difficulty, Mode, PlayerIndex } from './rules'
import type { SaveData } from './save'

export const WIN_COINS: Record<Difficulty, number> = { easy: 60, medium: 120, hard: 250, insane: 500 }
export const LOSS_COINS = 15
export const PVP_COINS = 40

export interface GameLaunch {
  id: number
  mode: Mode
  difficulty: Difficulty
  resume: boolean
  breaker: PlayerIndex
}

function grant(s: SaveData, earned: AchievementDef[]): SaveData {
  if (!earned.length) return s
  return {
    ...s,
    achievements: [...s.achievements, ...earned.map((a) => a.id)],
    coins: s.coins + earned.reduce((n, a) => n + a.reward, 0),
  }
}

export function recordShot(s: SaveData, sum: ShotSummary) {
  if (!sum.humanShooter) return { next: s, earned: [] as AchievementDef[] }
  let next: SaveData = {
    ...s,
    coins: s.coins + sum.potted * 2,
    stats: {
      ...s.stats,
      shots: s.stats.shots + 1,
      ballsPotted: s.stats.ballsPotted + sum.potted,
      fouls: s.stats.fouls + (sum.foul ? 1 : 0),
      bestRun: Math.max(s.stats.bestRun, sum.run),
    },
  }
  const earned = checkAchievements(next, { multiPot: sum.multiPot, bestRun: sum.run })
  next = grant(next, earned)
  return { next, earned }
}

export function recordGame(s: SaveData, r: GameResult) {
  let coins = 0
  const stats = { ...s.stats, vsAI: { ...s.stats.vsAI } }
  if (r.mode === 'practice') {
    stats.practiceRacks += 1
    const shots = r.practiceShots ?? 0
    stats.practiceBest = stats.practiceBest === null ? shots : Math.min(stats.practiceBest, shots)
    coins = 50 + (shots <= 20 ? 50 : 0)
  } else if (r.mode === 'ai') {
    stats.gamesPlayed += 1
    const rec = { ...stats.vsAI[r.difficulty] }
    if (r.humanWon) {
      stats.wins += 1
      rec.w += 1
      stats.currentStreak += 1
      stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak)
      if (r.breakAndRun) stats.breakAndRuns += 1
      coins = WIN_COINS[r.difficulty]
    } else {
      stats.losses += 1
      rec.l += 1
      stats.currentStreak = 0
      coins = LOSS_COINS
    }
    stats.vsAI[r.difficulty] = rec
  } else {
    stats.gamesPlayed += 1
    stats.pvpGames += 1
    if (r.breakAndRun) stats.breakAndRuns += 1
    coins = PVP_COINS
  }

  let next: SaveData = {
    ...s,
    coins: s.coins + coins,
    stats,
    currentMatch: null,
    history:
      r.mode === 'practice'
        ? s.history
        : [
            {
              at: Date.now(),
              mode: r.mode,
              difficulty: r.mode === 'ai' ? r.difficulty : undefined,
              winnerName: r.winnerName,
              loserName: r.loserName,
              humanWon: r.humanWon,
              reason: r.reason,
            },
            ...s.history,
          ].slice(0, 30),
  }

  const earned = checkAchievements(next, {
    won: r.mode === 'ai' ? r.humanWon === true : false,
    vsAI: r.mode === 'ai',
    difficulty: r.difficulty,
    breakAndRun: r.breakAndRun,
    flawless: r.flawless,
    bestRun: r.bestRun,
    practiceClear: r.mode === 'practice',
  })
  next = grant(next, earned)
  return { next, coins: coins + earned.reduce((n, a) => n + a.reward, 0), earned }
}

export function buildEngineConfig(launch: GameLaunch, s: SaveData): EngineConfig {
  const resume = launch.resume ? s.currentMatch : null
  const mode = resume ? resume.match.mode : launch.mode
  const difficulty = resume ? resume.match.difficulty : launch.difficulty
  const ai = AI_LOADOUT[difficulty]
  const p0 = s.profiles[0]
  const p1 = s.profiles[1]
  const names: [string, string] =
    mode === 'ai' ? [p0.name, ai.name] : mode === 'pvp' ? [p0.name, p1.name] : [p0.name, '']
  return {
    mode,
    difficulty,
    names,
    tableId: s.table,
    ballSetId: s.balls,
    cueIds: [p0.cue, mode === 'ai' ? ai.cue : p1.cue],
    effectIds: [p0.effect, mode === 'ai' ? ai.effect : p1.effect],
    settings: s.settings,
    resume,
    breaker: launch.breaker,
  }
}
