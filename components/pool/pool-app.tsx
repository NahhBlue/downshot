'use client'

import { useEffect, useState } from 'react'
import type { GameLaunch } from '@/lib/pool/progress'
import type { Difficulty, Mode, PlayerIndex } from '@/lib/pool/rules'
import { useSave } from '@/lib/pool/save'
import { GameScreen } from './game-screen'
import { Locker } from './locker'
import { MainMenu } from './main-menu'
import { SettingsScreen } from './settings-screen'
import { StatsScreen } from './stats-screen'

type Screen = 'menu' | 'game' | 'locker' | 'stats' | 'settings'

export function PoolApp() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [launch, setLaunch] = useState<GameLaunch | null>(null)
  const { theme, accent, reduceMotion } = useSave().settings

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.accent = accent
    root.dataset.reduceMotion = String(reduceMotion)
    root.style.colorScheme = theme === 'daylight' ? 'light' : 'dark'
  }, [theme, accent, reduceMotion])

  const start = (mode: Mode, difficulty: Difficulty, resume = false, breaker: PlayerIndex = 0) => {
    setLaunch({ id: Date.now(), mode, difficulty, resume, breaker })
    setScreen('game')
  }

  const toMenu = () => setScreen('menu')

  if (screen === 'game' && launch) {
    return (
      <GameScreen
        key={launch.id}
        launch={launch}
        onExit={toMenu}
        onRematch={(mode, difficulty, breaker) => start(mode, difficulty, false, breaker)}
      />
    )
  }
  if (screen === 'locker') return <Locker onBack={toMenu} />
  if (screen === 'stats') return <StatsScreen onBack={toMenu} />
  if (screen === 'settings') return <SettingsScreen onBack={toMenu} />
  return <MainMenu onStart={start} onNavigate={(s) => setScreen(s)} />
}
