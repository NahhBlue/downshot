/**
 * Cosmetic catalog: cues, tables, ball sets and pot effects.
 * Items flagged `legendary` get a gold badge in the Locker and are the most expensive tier.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CuePattern =
  | 'plain'
  | 'points'
  | 'stripes'
  | 'carbon'
  | 'flames'
  | 'circuit'
  | 'petals'
  | 'diamonds'
  | 'rings'
  | 'galaxy'
  | 'scales'
  | 'prism'

export type TablePattern = 'none' | 'grid' | 'hex' | 'pinstripe' | 'logo' | 'stars'

export interface CueDef {
  id: string
  name: string
  price: number
  blurb: string
  shaft: string
  shaftEnd: string
  /** Base colour of the decorated forearm section. */
  forearm: string
  /** Colour used for the forearm pattern. */
  forearmAlt: string
  wrap: string
  butt: string
  rings: string
  pattern: CuePattern
  /** Optional neon glow around the forearm. */
  glow?: string
  legendary?: boolean
}

export interface TableDef {
  id: string
  name: string
  price: number
  felt: string
  feltShade: string
  rail: string
  railShade: string
  cushion: string
  pocketRing: string
  diamonds: string
  pattern: TablePattern
  patternColor: string
  /** Brushed-metal rail highlights instead of wood grain. */
  metalRail?: boolean
  legendary?: boolean
}

export interface BallSetDef {
  id: string
  name: string
  price: number
  /** Colours for balls 1-7 followed by the 8-ball. Stripes reuse 1-7. */
  colors: string[]
  stripeBase: string
  numberDisk: string
  numberText: string
  cueColor: string
  cueDot: string
  /** Specular highlight strength. */
  gloss: number
  /** Adds a coloured halo around object balls. */
  glow?: boolean
  legendary?: boolean
}

export type EffectKind =
  | 'sparks'
  | 'shockwave'
  | 'confetti'
  | 'fireworks'
  | 'vortex'
  | 'lightning'
  | 'stars'
  | 'pixels'
  | 'inferno'
  | 'blackhole'
  | 'nuke'
  | 'glitch'

export interface EffectDef {
  id: string
  name: string
  price: number
  kind: EffectKind
  blurb: string
  palette?: string[]
  legendary?: boolean
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const CUES: CueDef[] = [
  {
    id: 'house',
    name: 'House Maple',
    price: 0,
    blurb: 'The trusty bar cue. Straight and honest.',
    shaft: '#EBD7AE',
    shaftEnd: '#D9BC86',
    forearm: '#7A4A26',
    forearmAlt: '#5A3418',
    wrap: '#1E1E22',
    butt: '#5A3418',
    rings: '#E9E4D8',
    pattern: 'plain',
  },
  {
    id: 'rosewood',
    name: 'Rosewood Classic',
    price: 0,
    blurb: 'Four-point rosewood with an ivory ring.',
    shaft: '#EEDDB8',
    shaftEnd: '#DCC08E',
    forearm: '#3B1E14',
    forearmAlt: '#B8834A',
    wrap: '#2A2A2E',
    butt: '#3B1E14',
    rings: '#F3EEE2',
    pattern: 'points',
  },
  {
    id: 'carbon',
    name: 'Carbon Pro',
    price: 300,
    blurb: 'Low-deflection carbon weave. Tour approved.',
    shaft: '#2B2D33',
    shaftEnd: '#1A1B1F',
    forearm: '#18191D',
    forearmAlt: '#3A3D45',
    wrap: '#0E0F12',
    butt: '#18191D',
    rings: '#C8CDD6',
    pattern: 'carbon',
  },
  {
    id: 'arctic',
    name: 'Arctic Line',
    price: 400,
    blurb: 'Frosted white with glacier-blue stripes.',
    shaft: '#F3F6F9',
    shaftEnd: '#DCE6EE',
    forearm: '#EAF2F8',
    forearmAlt: '#5AB3E6',
    wrap: '#2D5D80',
    butt: '#EAF2F8',
    rings: '#5AB3E6',
    pattern: 'stripes',
  },
  {
    id: 'jade',
    name: 'Jade Dynasty',
    price: 450,
    blurb: 'Polished jade with gold diamonds.',
    shaft: '#EAD9B2',
    shaftEnd: '#D8BE88',
    forearm: '#1F6B4F',
    forearmAlt: '#E3B54A',
    wrap: '#123D2E',
    butt: '#1F6B4F',
    rings: '#E3B54A',
    pattern: 'diamonds',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    price: 500,
    blurb: 'Cherry blossoms drifting over black lacquer.',
    shaft: '#F0E2C6',
    shaftEnd: '#DFC79C',
    forearm: '#1C1A1F',
    forearmAlt: '#F4A7C0',
    wrap: '#3A2430',
    butt: '#1C1A1F',
    rings: '#F4A7C0',
    pattern: 'petals',
  },
  {
    id: 'neon',
    name: 'Neon Pulse',
    price: 650,
    blurb: 'Light-up rings that hum with every shot.',
    shaft: '#2A2E38',
    shaftEnd: '#1A1D24',
    forearm: '#11141A',
    forearmAlt: '#4CC9F0',
    wrap: '#0B0D12',
    butt: '#11141A',
    rings: '#4CC9F0',
    pattern: 'rings',
    glow: '#4CC9F0',
  },
  {
    id: 'inferno',
    name: 'Inferno',
    price: 800,
    blurb: 'Hand-painted flames. Feels hot to the touch.',
    shaft: '#EAD3A8',
    shaftEnd: '#D2AD72',
    forearm: '#1A0F0C',
    forearmAlt: '#FF7A1A',
    wrap: '#2C130C',
    butt: '#1A0F0C',
    rings: '#FFB347',
    pattern: 'flames',
    glow: '#FF7A1A',
  },
  {
    id: 'circuit',
    name: 'Overclock',
    price: 900,
    blurb: 'Printed circuitry with live traces.',
    shaft: '#24302A',
    shaftEnd: '#16201B',
    forearm: '#0E1A14',
    forearmAlt: '#3EF2A0',
    wrap: '#0A120E',
    butt: '#0E1A14',
    rings: '#3EF2A0',
    pattern: 'circuit',
    glow: '#3EF2A0',
  },
  {
    id: 'midas',
    name: 'Midas Touch',
    price: 1200,
    blurb: 'Solid gold inlays. Everything it touches drops.',
    shaft: '#F2E2BC',
    shaftEnd: '#E0C88E',
    forearm: '#1B1712',
    forearmAlt: '#F2C14E',
    wrap: '#3B2F14',
    butt: '#F2C14E',
    rings: '#FFE08A',
    pattern: 'points',
    glow: '#F2C14E',
  },
  {
    id: 'crimson',
    name: 'Crimson Edge',
    price: 1500,
    blurb: 'Blood-red lacquer, obsidian rings, menacing glow.',
    shaft: '#E9D3AD',
    shaftEnd: '#CFAE7A',
    forearm: '#5E0B15',
    forearmAlt: '#FF3B4E',
    wrap: '#120708',
    butt: '#120708',
    rings: '#FF3B4E',
    pattern: 'stripes',
    glow: '#FF3B4E',
  },
  // Legendary cues
  {
    id: 'dragon',
    name: "Dragon's Breath",
    price: 2800,
    blurb: 'Gold-edged dragon scales over molten red lacquer.',
    shaft: '#F0DDB4',
    shaftEnd: '#DABF88',
    forearm: '#3A0A0A',
    forearmAlt: '#FF5A1F',
    wrap: '#1A0606',
    butt: '#3A0A0A',
    rings: '#F2C14E',
    pattern: 'scales',
    glow: '#FF5A1F',
    legendary: true,
  },
  {
    id: 'singularity',
    name: 'Singularity',
    price: 3200,
    blurb: 'A swirling galaxy trapped in obsidian. Stars drift along the butt.',
    shaft: '#2A2438',
    shaftEnd: '#17121F',
    forearm: '#0B0814',
    forearmAlt: '#B78CFF',
    wrap: '#06040C',
    butt: '#0B0814',
    rings: '#B78CFF',
    pattern: 'galaxy',
    glow: '#9D6BFF',
    legendary: true,
  },
  {
    id: 'prism',
    name: 'Prism',
    price: 3600,
    blurb: 'Pearl-white with a full spectrum split through the forearm.',
    shaft: '#F7F7FA',
    shaftEnd: '#E4E6EE',
    forearm: '#F2F3F8',
    forearmAlt: '#FFFFFF',
    wrap: '#22232B',
    butt: '#F2F3F8',
    rings: '#C8CCDA',
    pattern: 'prism',
    glow: '#FFFFFF',
    legendary: true,
  },
]

export const TABLES: TableDef[] = [
  {
    id: 'classic',
    name: 'Classic Green',
    price: 0,
    felt: '#1E7A4C',
    feltShade: '#0F4A2D',
    rail: '#6B3A1E',
    railShade: '#3A1D0D',
    cushion: '#196B42',
    pocketRing: '#1A1A1A',
    diamonds: '#F2E6C9',
    pattern: 'none',
    patternColor: '#FFFFFF',
  },
  {
    id: 'tournament',
    name: 'Tournament Blue',
    price: 0,
    felt: '#1F6FB2',
    feltShade: '#0F3F6B',
    rail: '#2B2B30',
    railShade: '#141417',
    cushion: '#1B629E',
    pocketRing: '#0D0D0F',
    diamonds: '#DADDE3',
    pattern: 'logo',
    patternColor: '#FFFFFF',
  },
  {
    id: 'crimson',
    name: 'Crimson Club',
    price: 300,
    felt: '#9E2232',
    feltShade: '#5A0F1A',
    rail: '#2A1A14',
    railShade: '#140B08',
    cushion: '#8C1D2C',
    pocketRing: '#C9A15A',
    diamonds: '#E8C27A',
    pattern: 'pinstripe',
    patternColor: '#000000',
  },
  {
    id: 'teal',
    name: 'Lagoon',
    price: 350,
    felt: '#138A8A',
    feltShade: '#0A4E52',
    rail: '#D9D2C3',
    railShade: '#9C9384',
    cushion: '#117A7B',
    pocketRing: '#2B2B2B',
    diamonds: '#0F5E60',
    pattern: 'hex',
    patternColor: '#FFFFFF',
  },
  {
    id: 'graphite',
    name: 'Midnight Graphite',
    price: 450,
    felt: '#3A4049',
    feltShade: '#1C2026',
    rail: '#5A5F68',
    railShade: '#2A2D33',
    cushion: '#343941',
    pocketRing: '#F2B544',
    diamonds: '#F2B544',
    pattern: 'grid',
    patternColor: '#FFFFFF',
    metalRail: true,
  },
  {
    id: 'ember',
    name: 'Ember',
    price: 550,
    felt: '#C4561E',
    feltShade: '#7A2F0C',
    rail: '#231A16',
    railShade: '#0F0B09',
    cushion: '#B14C19',
    pocketRing: '#141414',
    diamonds: '#FFD39A',
    pattern: 'none',
    patternColor: '#000000',
  },
  {
    id: 'arctic',
    name: 'Glacier',
    price: 700,
    felt: '#7FB8D6',
    feltShade: '#3F7A9A',
    rail: '#EEF3F7',
    railShade: '#AFC0CC',
    cushion: '#74ABC8',
    pocketRing: '#2C3E4C',
    diamonds: '#2C6A8E',
    pattern: 'hex',
    patternColor: '#FFFFFF',
    metalRail: true,
  },
  {
    id: 'cyber',
    name: 'Cyber Grid',
    price: 950,
    felt: '#14202E',
    feltShade: '#070C13',
    rail: '#20262F',
    railShade: '#0B0E12',
    cushion: '#182637',
    pocketRing: '#4CC9F0',
    diamonds: '#4CC9F0',
    pattern: 'grid',
    patternColor: '#4CC9F0',
    metalRail: true,
  },
  {
    id: 'gold',
    name: 'Gold Rush',
    price: 1300,
    felt: '#1A1A1D',
    feltShade: '#08080A',
    rail: '#C9A04A',
    railShade: '#6E5321',
    cushion: '#161619',
    pocketRing: '#F2C14E',
    diamonds: '#1A1A1D',
    pattern: 'pinstripe',
    patternColor: '#F2C14E',
    metalRail: true,
  },
  // Legendary tables
  {
    id: 'velvet',
    name: 'Royal Velvet',
    price: 2800,
    felt: '#4B1F6B',
    feltShade: '#220B33',
    rail: '#D4AF37',
    railShade: '#7A5F18',
    cushion: '#431B60',
    pocketRing: '#F2D27A',
    diamonds: '#2A0F3D',
    pattern: 'pinstripe',
    patternColor: '#F2D27A',
    metalRail: true,
    legendary: true,
  },
  {
    id: 'synthwave',
    name: 'Synthwave',
    price: 3000,
    felt: '#2A0F3A',
    feltShade: '#0D0414',
    rail: '#16121F',
    railShade: '#07050B',
    cushion: '#331248',
    pocketRing: '#FF3EA5',
    diamonds: '#3EE6FF',
    pattern: 'grid',
    patternColor: '#FF3EA5',
    metalRail: true,
    legendary: true,
  },
  {
    id: 'horizon',
    name: 'Event Horizon',
    price: 3400,
    felt: '#0E0B1C',
    feltShade: '#020106',
    rail: '#1A1528',
    railShade: '#07050D',
    cushion: '#141026',
    pocketRing: '#B78CFF',
    diamonds: '#B78CFF',
    pattern: 'stars',
    patternColor: '#E6DCFF',
    metalRail: true,
    legendary: true,
  },
]

const CLASSIC_COLORS = ['#F4C20D', '#1F4FB8', '#D7261E', '#5B2A86', '#F26B1D', '#0F7B3F', '#7B1E1E', '#141414']

export const BALL_SETS: BallSetDef[] = [
  {
    id: 'classic',
    name: 'Classic',
    price: 0,
    colors: CLASSIC_COLORS,
    stripeBase: '#F5F1E6',
    numberDisk: '#F5F1E6',
    numberText: '#141414',
    cueColor: '#F7F4EC',
    cueDot: '#D7261E',
    gloss: 0.9,
  },
  {
    id: 'tour',
    name: 'Tour Edition',
    price: 0,
    colors: ['#FFCC00', '#0057D9', '#E8132B', '#7A2CBF', '#FF7A00', '#00A651', '#9E1B32', '#0A0A0A'],
    stripeBase: '#FFFFFF',
    numberDisk: '#FFFFFF',
    numberText: '#0A0A0A',
    cueColor: '#FFFFFF',
    cueDot: '#0057D9',
    gloss: 1,
  },
  {
    id: 'pastel',
    name: 'Pastel Dream',
    price: 300,
    colors: ['#FFE08A', '#8FB8FF', '#FF9AA2', '#C3A6FF', '#FFC48C', '#9EE6B8', '#E8A0A0', '#3A3640'],
    stripeBase: '#FFF8F0',
    numberDisk: '#FFF8F0',
    numberText: '#3A3640',
    cueColor: '#FFFDF8',
    cueDot: '#C3A6FF',
    gloss: 0.6,
  },
  {
    id: 'neon',
    name: 'Neon Nights',
    price: 600,
    colors: ['#FFF200', '#00B3FF', '#FF2E63', '#B14DFF', '#FF8A00', '#39FF14', '#FF4D9D', '#101014'],
    stripeBase: '#15161C',
    numberDisk: '#15161C',
    numberText: '#FFFFFF',
    cueColor: '#F2F7FF',
    cueDot: '#00B3FF',
    gloss: 1,
    glow: true,
  },
  {
    id: 'gem',
    name: 'Gemstone',
    price: 800,
    colors: ['#E8B923', '#1D4ED8', '#B91C1C', '#6D28D9', '#EA580C', '#047857', '#9F1239', '#111111'],
    stripeBase: '#E9EEF3',
    numberDisk: '#111111',
    numberText: '#F2F2F2',
    cueColor: '#EEF3F8',
    cueDot: '#111111',
    gloss: 1.3,
  },
  {
    id: 'mono',
    name: 'Gold & Onyx',
    price: 1000,
    colors: ['#E9C46A', '#D4A947', '#C08F2F', '#AA7A22', '#E2B65A', '#B8902E', '#9E7420', '#0C0C0C'],
    stripeBase: '#1A1A1A',
    numberDisk: '#0C0C0C',
    numberText: '#F2C14E',
    cueColor: '#F4EBD6',
    cueDot: '#C08F2F',
    gloss: 1.2,
  },
  // Legendary ball sets
  {
    id: 'molten',
    name: 'Molten Core',
    price: 2800,
    colors: ['#FFD23F', '#FF8C1A', '#FF4D1A', '#E0301E', '#FFB020', '#FF6A00', '#B3200E', '#1A0A06'],
    stripeBase: '#2A0E08',
    numberDisk: '#1A0A06',
    numberText: '#FFD23F',
    cueColor: '#FFF3E0',
    cueDot: '#FF4D1A',
    gloss: 1.3,
    glow: true,
    legendary: true,
  },
  {
    id: 'chrome',
    name: 'Liquid Chrome',
    price: 3000,
    colors: ['#E8C76A', '#7FA6D9', '#D97F7F', '#A88FD9', '#E3A86A', '#7FC9A0', '#B57A8A', '#2A2D33'],
    stripeBase: '#D9DEE6',
    numberDisk: '#2A2D33',
    numberText: '#E9EDF3',
    cueColor: '#F2F5F9',
    cueDot: '#8A93A3',
    gloss: 1.8,
    legendary: true,
  },
  {
    id: 'cosmos',
    name: 'Cosmos',
    price: 3400,
    colors: ['#F5D76E', '#4F7CFF', '#FF5E7E', '#9D6BFF', '#FF9E5E', '#3EE6B0', '#C14DFF', '#05030B'],
    stripeBase: '#120C24',
    numberDisk: '#05030B',
    numberText: '#E6DCFF',
    cueColor: '#F4F0FF',
    cueDot: '#9D6BFF',
    gloss: 1.4,
    glow: true,
    legendary: true,
  },
]

export const EFFECTS: EffectDef[] = [
  { id: 'sparks', name: 'Sparks', price: 0, kind: 'sparks', blurb: 'A crisp burst of sparks in the ball color.' },
  { id: 'shockwave', name: 'Shockwave', price: 0, kind: 'shockwave', blurb: 'Rings ripple out across the felt.' },
  {
    id: 'confetti',
    name: 'Confetti',
    price: 200,
    kind: 'confetti',
    blurb: 'Celebrate every pot like a birthday.',
    palette: ['#F2B544', '#4CC9F0', '#FF5C8A', '#7CF29A', '#FFFFFF'],
  },
  {
    id: 'pixels',
    name: 'Pixel Pop',
    price: 300,
    kind: 'pixels',
    blurb: '8-bit blocks scatter out of the pocket.',
  },
  {
    id: 'stars',
    name: 'Starburst',
    price: 350,
    kind: 'stars',
    blurb: 'Twinkling stars pop and spin.',
    palette: ['#FFE08A', '#FFFFFF', '#F2B544'],
  },
  { id: 'vortex', name: 'Vortex', price: 450, kind: 'vortex', blurb: 'Light spirals down into the pocket.' },
  {
    id: 'fireworks',
    name: 'Fireworks',
    price: 600,
    kind: 'fireworks',
    blurb: 'A full fireworks show with secondary bursts.',
    palette: ['#FF5C8A', '#4CC9F0', '#F2B544', '#7CF29A'],
  },
  {
    id: 'lightning',
    name: 'Lightning',
    price: 750,
    kind: 'lightning',
    blurb: 'Electric bolts crack out from the pocket.',
    palette: ['#BDE8FF', '#4CC9F0', '#FFFFFF'],
  },
  {
    id: 'inferno',
    name: 'Inferno',
    price: 900,
    kind: 'inferno',
    blurb: 'The pocket erupts in roaring flames.',
    palette: ['#FFE08A', '#FF9A1F', '#FF4D1A', '#B3200E'],
  },
  // Legendary effects (Nuke and Black Hole also have an 8-ball win finale)
  {
    id: 'glitch',
    name: 'System Glitch',
    price: 1800,
    kind: 'glitch',
    blurb: 'Reality corrupts. RGB tears and stray code spill out of the pocket.',
    legendary: true,
  },
  {
    id: 'nuke',
    name: 'Tactical Nuke',
    price: 2500,
    kind: 'nuke',
    blurb: 'Every pot calls in a strike. Sink the 8 to win and the whole table gets nuked.',
    legendary: true,
  },
  {
    id: 'blackhole',
    name: 'Black Hole',
    price: 3500,
    kind: 'blackhole',
    blurb: 'Every pot opens a singularity. Sink the 8 to win and the whole table gets sucked in.',
    legendary: true,
  },
]

/** Effects that have a special full-table finale when the 8-ball wins. */
export const FINALE_EFFECTS = new Set<EffectKind>(['nuke', 'blackhole'])

// ---------------------------------------------------------------------------
// Lookups (fall back to the first, free item if an id is unknown)
// ---------------------------------------------------------------------------

export function getCue(id: string) {
  return CUES.find((c) => c.id === id) ?? CUES[0]
}
export function getTable(id: string) {
  return TABLES.find((t) => t.id === id) ?? TABLES[0]
}
export function getBallSet(id: string) {
  return BALL_SETS.find((b) => b.id === id) ?? BALL_SETS[0]
}
export function getEffect(id: string) {
  return EFFECTS.find((e) => e.id === id) ?? EFFECTS[0]
}

export function ballColor(set: BallSetDef, id: number) {
  if (id === 0) return set.cueColor
  if (id === 8) return set.colors[7]
  return set.colors[(id > 8 ? id - 8 : id) - 1]
}

/** Cue and effect each AI difficulty uses. */
export const AI_LOADOUT: Record<string, { cue: string; effect: string; name: string }> = {
  easy: { cue: 'house', effect: 'sparks', name: 'Rookie Bot' },
  medium: { cue: 'rosewood', effect: 'shockwave', name: 'Hustler Bot' },
  hard: { cue: 'carbon', effect: 'lightning', name: 'Shark Bot' },
  insane: { cue: 'singularity', effect: 'blackhole', name: 'Oracle' },
}
