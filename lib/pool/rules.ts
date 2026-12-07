import type { ShotEvents } from './physics'

export type Group = 'solids' | 'stripes'
export type Mode = 'ai' | 'pvp' | 'practice'
export type Difficulty = 'easy' | 'medium' | 'hard' | 'insane'
export type PlayerIndex = 0 | 1

export const SOLIDS = [1, 2, 3, 4, 5, 6, 7]
export const STRIPES = [9, 10, 11, 12, 13, 14, 15]

export interface PlayerState {
  name: string
  group: Group | null
  isAI: boolean
}

export interface MatchState {
  mode: Mode
  difficulty: Difficulty
  players: [PlayerState, PlayerState]
  current: PlayerIndex
  breaker: PlayerIndex
  isBreak: boolean
  ballInHand: boolean
  kitchenOnly: boolean
  calledPocket: number | null
  winner: PlayerIndex | null
  endReason: string
  shotsBy: [number, number]
  foulsBy: [number, number]
  pottedBy: [number, number]
  bestRunBy: [number, number]
  currentRun: number
  totalShots: number
}

export interface OutcomeMessage {
  text: string
  tone: 'info' | 'foul' | 'good'
}

export interface ShotOutcome {
  foul: boolean
  foulReason: string
  switchTurn: boolean
  ballInHand: boolean
  kitchenOnly: boolean
  gameOver: boolean
  winner: PlayerIndex | null
  endReason: string
  respotEight: boolean
  rerack: boolean
  assignedGroup: Group | null
  pottedOwn: number
  pottedCount: number
  messages: OutcomeMessage[]
}

export function groupOf(id: number): Group | null {
  if (id >= 1 && id <= 7) return 'solids'
  if (id >= 9 && id <= 15) return 'stripes'
  return null
}

export function groupBalls(g: Group) {
  return g === 'solids' ? SOLIDS : STRIPES
}

export function otherGroup(g: Group): Group {
  return g === 'solids' ? 'stripes' : 'solids'
}

export function isOnEight(match: MatchState, onTable: Set<number>, idx: PlayerIndex) {
  const g = match.players[idx].group
  if (!g) return false
  return groupBalls(g).every((id) => !onTable.has(id))
}

export function targetsFor(match: MatchState, onTable: Set<number>, idx: PlayerIndex): number[] {
  if (match.mode === 'practice') return [...onTable].filter((id) => id !== 0)
  const g = match.players[idx].group
  if (!g) return [...onTable].filter((id) => id !== 0 && id !== 8)
  const rem = groupBalls(g).filter((id) => onTable.has(id))
  if (rem.length) return rem
  return onTable.has(8) ? [8] : []
}

export function createMatch(
  mode: Mode,
  difficulty: Difficulty,
  names: [string, string],
  breaker: PlayerIndex,
): MatchState {
  return {
    mode,
    difficulty,
    players: [
      { name: names[0], group: null, isAI: false },
      { name: names[1], group: null, isAI: mode === 'ai' },
    ],
    current: breaker,
    breaker,
    isBreak: true,
    ballInHand: true,
    kitchenOnly: true,
    calledPocket: null,
    winner: null,
    endReason: '',
    shotsBy: [0, 0],
    foulsBy: [0, 0],
    pottedBy: [0, 0],
    bestRunBy: [0, 0],
    currentRun: 0,
    totalShots: 0,
  }
}

function baseOutcome(): ShotOutcome {
  return {
    foul: false,
    foulReason: '',
    switchTurn: false,
    ballInHand: false,
    kitchenOnly: false,
    gameOver: false,
    winner: null,
    endReason: '',
    respotEight: false,
    rerack: false,
    assignedGroup: null,
    pottedOwn: 0,
    pottedCount: 0,
    messages: [],
  }
}

export function evaluateShot(match: MatchState, onTableBefore: Set<number>, ev: ShotEvents): ShotOutcome {
  const out = baseOutcome()
  const me = match.current
  const opp = (1 - me) as PlayerIndex
  const pottedIds = ev.pocketed.map((p) => p.id)
  const objPotted = pottedIds.filter((id) => id !== 0)
  const scratch = pottedIds.includes(0)
  const eight = ev.pocketed.find((p) => p.id === 8)
  out.pottedCount = objPotted.length

  if (match.mode === 'practice') {
    out.pottedOwn = objPotted.length
    if (scratch) {
      out.foul = true
      out.foulReason = 'Scratch'
      out.ballInHand = true
      out.messages.push({ text: 'Scratch! Place the cue ball anywhere.', tone: 'foul' })
    } else if (ev.firstContact === null) {
      out.messages.push({ text: 'Missed everything', tone: 'info' })
    }
    return out
  }

  if (match.isBreak) {
    const nonEight = objPotted.filter((id) => id !== 8)
    const legal = objPotted.length > 0 || ev.railBalls.size >= 4
    if (eight) {
      out.respotEight = true
      out.messages.push({ text: '8-ball on the break — it gets re-spotted', tone: 'info' })
    }
    if (scratch) {
      out.foul = true
      out.foulReason = 'Scratch on the break'
      out.switchTurn = true
      out.ballInHand = true
      out.kitchenOnly = true
      out.messages.push({ text: 'Foul: scratch on the break', tone: 'foul' })
    } else if (!legal) {
      out.rerack = true
      out.switchTurn = true
      out.messages.push({ text: 'Illegal break (fewer than 4 balls hit a rail) — re-rack', tone: 'foul' })
    } else if (nonEight.length > 0) {
      out.switchTurn = false
      out.pottedOwn = nonEight.length
      out.messages.push({ text: `Great break! ${nonEight.length} down — table is open`, tone: 'good' })
    } else {
      out.switchTurn = true
      out.messages.push({ text: 'Nothing down on the break — table is open', tone: 'info' })
    }
    return out
  }

  const group = match.players[me].group
  const onEight = isOnEight(match, onTableBefore, me)
  let foul = false
  let reason = ''
  const fc = ev.firstContact

  if (fc === null) {
    foul = true
    reason = 'No ball was hit'
  } else if (!group) {
    if (fc === 8) {
      foul = true
      reason = 'Hit the 8-ball first on an open table'
    }
  } else if (onEight) {
    if (fc !== 8) {
      foul = true
      reason = 'Must hit the 8-ball first'
    }
  } else if (groupOf(fc) !== group) {
    foul = true
    reason = fc === 8 ? 'Hit the 8-ball first' : "Hit the opponent's ball first"
  }
  if (!foul && objPotted.length === 0 && !ev.railAfterContact) {
    foul = true
    reason = 'No ball reached a rail after contact'
  }
  if (scratch) {
    foul = true
    reason = 'Scratch — cue ball pocketed'
  }

  if (eight) {
    out.gameOver = true
    if (onEight && !foul && eight.pocket === match.calledPocket) {
      out.winner = me
      out.endReason = 'Sank the 8-ball in the called pocket'
    } else {
      out.winner = opp
      out.foul = foul
      out.foulReason = reason
      out.endReason = !onEight
        ? '8-ball pocketed too early'
        : foul
          ? `Fouled on the 8-ball (${reason.toLowerCase()})`
          : '8-ball dropped in the wrong pocket'
    }
    return out
  }

  let myGroup = group
  if (!group && !foul) {
    const firstObj = ev.pocketed.find((p) => p.id !== 0 && p.id !== 8)
    if (firstObj) {
      myGroup = groupOf(firstObj.id)
      out.assignedGroup = myGroup
    }
  }

  out.pottedOwn = myGroup ? objPotted.filter((id) => groupOf(id) === myGroup).length : 0
  out.foul = foul
  out.foulReason = reason

  if (foul) {
    out.switchTurn = true
    out.ballInHand = true
    out.kitchenOnly = false
    out.messages.push({ text: `Foul: ${reason}`, tone: 'foul' })
  } else if (out.pottedOwn > 0) {
    out.switchTurn = false
  } else {
    out.switchTurn = true
  }
  return out
}

export function applyOutcome(match: MatchState, out: ShotOutcome): MatchState {
  const me = match.current
  const opp = (1 - me) as PlayerIndex
  const next: MatchState = {
    ...match,
    players: [{ ...match.players[0] }, { ...match.players[1] }],
    shotsBy: [...match.shotsBy] as [number, number],
    foulsBy: [...match.foulsBy] as [number, number],
    pottedBy: [...match.pottedBy] as [number, number],
    bestRunBy: [...match.bestRunBy] as [number, number],
  }
  next.shotsBy[me] += 1
  next.totalShots += 1
  next.pottedBy[me] += out.pottedOwn
  if (out.foul) next.foulsBy[me] += 1

  if (out.assignedGroup) {
    next.players[me].group = out.assignedGroup
    next.players[opp].group = otherGroup(out.assignedGroup)
  }

  if (!out.switchTurn && out.pottedOwn > 0) {
    next.currentRun += out.pottedOwn
    next.bestRunBy[me] = Math.max(next.bestRunBy[me], next.currentRun)
  }

  next.calledPocket = null
  next.ballInHand = out.ballInHand
  next.kitchenOnly = out.kitchenOnly

  if (out.gameOver) {
    next.winner = out.winner
    next.endReason = out.endReason
    next.isBreak = false
    return next
  }

  if (out.rerack) {
    next.breaker = opp
    next.current = opp
    next.isBreak = true
    next.ballInHand = true
    next.kitchenOnly = true
    next.currentRun = 0
    return next
  }

  next.isBreak = false
  if (match.mode !== 'practice' && out.switchTurn) {
    next.current = opp
    next.currentRun = 0
  }
  return next
}
