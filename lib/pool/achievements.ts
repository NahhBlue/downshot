import type { SaveData } from './save'

export interface AchievementDef {
  id: string
  name: string
  description: string
  reward: number
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', name: 'First Blood', description: 'Win your first game', reward: 100 },
  { id: 'beat_easy', name: 'Training Wheels', description: 'Beat the Easy AI', reward: 50 },
  { id: 'beat_medium', name: 'Hustler', description: 'Beat the Medium AI', reward: 100 },
  { id: 'beat_hard', name: 'Card Shark', description: 'Beat the Hard AI', reward: 250 },
  { id: 'beat_insane', name: 'Oracle Slayer', description: 'Beat the Insane AI', reward: 600 },
  { id: 'break_run', name: 'Break & Run', description: 'Win without your opponent taking a shot', reward: 400 },
  { id: 'flawless', name: 'Flawless', description: 'Win a game without committing a foul', reward: 150 },
  { id: 'streak_5', name: 'On Fire', description: 'Win 5 games in a row', reward: 300 },
  { id: 'run_5', name: 'Table Runner', description: 'Pot 5 balls in a single turn', reward: 150 },
  { id: 'multi_3', name: 'Hat Trick', description: 'Pot 3 or more balls in one shot (not the break)', reward: 200 },
  { id: 'potted_100', name: 'Century', description: 'Pot 100 balls in total', reward: 250 },
  { id: 'practice_clear', name: 'Solo Act', description: 'Clear a full rack in Practice', reward: 100 },
  { id: 'collector', name: 'Collector', description: 'Own 15 cosmetic items', reward: 300 },
]

export function ownedCount(s: SaveData) {
  return s.owned.cues.length + s.owned.tables.length + s.owned.balls.length + s.owned.effects.length
}

export interface AchievementContext {
  won?: boolean
  difficulty?: string
  vsAI?: boolean
  breakAndRun?: boolean
  flawless?: boolean
  bestRun?: number
  multiPot?: number
  practiceClear?: boolean
}

/** Returns achievements newly earned for the given save state and event context. */
export function checkAchievements(s: SaveData, ctx: AchievementContext): AchievementDef[] {
  const has = new Set(s.achievements)
  const earned: AchievementDef[] = []
  const grant = (id: string) => {
    if (has.has(id)) return
    const def = ACHIEVEMENTS.find((a) => a.id === id)
    if (def) {
      has.add(id)
      earned.push(def)
    }
  }
  if (ctx.won) grant('first_win')
  if (ctx.won && ctx.vsAI && ctx.difficulty) grant(`beat_${ctx.difficulty}`)
  if (ctx.won && ctx.breakAndRun) grant('break_run')
  if (ctx.won && ctx.flawless) grant('flawless')
  if (s.stats.bestStreak >= 5) grant('streak_5')
  if ((ctx.bestRun ?? 0) >= 5 || s.stats.bestRun >= 5) grant('run_5')
  if ((ctx.multiPot ?? 0) >= 3) grant('multi_3')
  if (s.stats.ballsPotted >= 100) grant('potted_100')
  if (ctx.practiceClear) grant('practice_clear')
  if (ownedCount(s) >= 15) grant('collector')
  return earned
}
