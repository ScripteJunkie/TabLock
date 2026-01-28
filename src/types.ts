// Shared types for the extension

export interface Settings {
  blockedSites: string[]
  focusMode: boolean
  pomodoroEnabled: boolean
  pomodoroWorkDuration: number
  pomodoroBreakDuration: number
  pomodoroLongBreakDuration: number
  pomodoroSessionsUntilLongBreak: number
  allowDirectLinks: boolean
  directLinkExceptions: string[]
  stats: Stats
}

export interface Stats {
  blockedAttempts: number
  timeInFocus: number
  pomodoroSessionsCompleted: number
  dailySessions?: { [date: string]: number } // e.g. { "2024-12-08": 5 }
}

export interface PomodoroState {
  active: boolean
  type: 'work' | 'break' | 'longBreak'
  sessionsCompleted: number
  endTime: number | null
}

export const DEFAULT_SETTINGS: Settings = {
  blockedSites: [],
  focusMode: false,
  pomodoroEnabled: false,
  pomodoroWorkDuration: 25,
  pomodoroBreakDuration: 5,
  pomodoroLongBreakDuration: 15,
  pomodoroSessionsUntilLongBreak: 4,
  allowDirectLinks: false,
  directLinkExceptions: [],
  stats: {
    blockedAttempts: 0,
    timeInFocus: 0,
    pomodoroSessionsCompleted: 0,
  },
}
