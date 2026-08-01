export type ThemeId = 'mech' | 'ballet'

export type ThemeStatus = 'playable' | 'planned'

export interface ThemeDefinition {
  id: ThemeId
  name: string
  status: ThemeStatus
  tagline: string
  playerName: string
  playerImageUrl: string
  routeTitle: string
  completionTitle: string
  scoreLabel: string
  focusLabel: string
}

export interface EnemyDefinition {
  name: string
  hp: number
  intent: string
  imageUrl: string
  meterLabel: string
  meterDirection: 'deplete' | 'fill'
}

export interface ActionDefinition {
  id: string
  name: string
  verb: string
  difficulty: string
  power: number
  prompts: string[]
}

export interface EncounterDefinition {
  id: string
  themeId: ThemeId
  chapter: string
  title: string
  lesson: string
  briefing: string
  enemy: EnemyDefinition
  allowedCharacters: string
  mistakePenalty: number
  timeLimitSeconds?: number
  minimumAccuracy?: number
  failureFocusThreshold?: number
  actions: ActionDefinition[]
}

export interface GameContent {
  schemaVersion: number
  productName: string
  themes: ThemeDefinition[]
  encounters: EncounterDefinition[]
}

export interface TypingMetrics {
  acceptedKeys: number
  mistakes: number
  completedPrompts: number
  promptStartedAt: number | null
  completedTypingMs: number
  activeElapsedMs: number
  accuracy: number
  wpm: number
}

export interface CharacterState {
  id: string
  char: string
  label: string
  status: 'done' | 'current' | 'waiting'
}

export interface EncounterStats {
  accuracy: number
  wpm: number
  mistakes: number
  completedPrompts: number
  focus: number
  completedAt: string
}

export interface SaveData {
  schemaVersion: 3
  selectedTheme: ThemeId
  progressByTheme: Record<ThemeId, number>
  bestStats: Record<string, EncounterStats>
  updatedAt: string
}
