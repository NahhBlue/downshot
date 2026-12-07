/**
 * Developer / cheat helpers used by the hidden menu in Settings.
 * This is a single-player game with local saves, so the code is a simple gate, not security.
 */
import { BALL_SETS, CUES, EFFECTS, TABLES } from './cosmetics'
import { MAX_COINS, type SaveData, updateSave } from './save'

export const SECRET_CODE = '0150'
export const CODE_LENGTH = SECRET_CODE.length

export function isSecretCode(code: string) {
  return code === SECRET_CODE
}

function clampCoins(n: number) {
  if (!Number.isFinite(n)) return 0
  return Math.min(MAX_COINS, Math.max(0, Math.floor(n)))
}

/** Adds (or subtracts, if negative) coins, clamped to the valid range. */
export function addCoins(amount: number) {
  updateSave((s) => ({ ...s, coins: clampCoins(s.coins + amount) }))
}

/** Sets the coin balance to an exact value. */
export function setCoins(amount: number) {
  updateSave((s) => ({ ...s, coins: clampCoins(amount) }))
}

export function setFreeShop(on: boolean) {
  updateSave((s) => ({ ...s, cheats: { ...s.cheats, freeShop: on } }))
}

/** Marks every item in every category as owned. */
export function unlockAll() {
  updateSave(
    (s): SaveData => ({
      ...s,
      owned: {
        cues: CUES.map((c) => c.id),
        tables: TABLES.map((t) => t.id),
        balls: BALL_SETS.map((b) => b.id),
        effects: EFFECTS.map((e) => e.id),
      },
    }),
  )
}

/** Price the player actually pays, respecting the free-shop cheat. */
export function effectivePrice(price: number, save: SaveData) {
  return save.cheats.freeShop ? 0 : price
}
