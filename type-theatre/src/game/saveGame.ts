import type { EncounterStats, SaveData } from './types'

const STORAGE_KEY = 'type-theatre-save-v1'
const SAVE_SCHEMA_VERSION = 2

interface SaveEnvelope {
  schemaVersion: typeof SAVE_SCHEMA_VERSION
  checksum: string
  data: SaveData
}

interface LegacySaveData {
  schemaVersion: 1
  selectedTheme?: SaveData['selectedTheme']
  completedEncounters?: string[]
  bestStats?: Record<string, EncounterStats>
  updatedAt?: string
}

interface UnknownSaveEnvelope {
  schemaVersion?: number
  checksum?: string
  data?: unknown
}

export function createFreshSave(): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    selectedTheme: 'mech',
    highestCompletedEncounterIndex: -1,
    bestStats: {},
    updatedAt: new Date().toISOString(),
  }
}

export function loadSave(): SaveData {
  const raw = window.localStorage.getItem(STORAGE_KEY)

  if (!raw) {
    return createFreshSave()
  }

  try {
    const envelope = JSON.parse(raw) as UnknownSaveEnvelope

    if (!envelope.data || envelope.checksum !== checksum(envelope.data)) {
      return createFreshSave()
    }

    if (envelope.schemaVersion === SAVE_SCHEMA_VERSION && isSaveData(envelope.data)) {
      return envelope.data
    }

    if (envelope.schemaVersion === 1 && isLegacySaveData(envelope.data)) {
      const migratedSave = migrateLegacySave(envelope.data)
      persistSave(migratedSave)
      return migratedSave
    }

    return createFreshSave()
  } catch {
    return createFreshSave()
  }
}

export function persistSave(data: SaveData): void {
  const nextData = {
    ...data,
    updatedAt: new Date().toISOString(),
  }

  const envelope: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    checksum: checksum(nextData),
    data: nextData,
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope))
}

export function completeEncounter(
  save: SaveData,
  encounterId: string,
  encounterIndex: number,
  stats: EncounterStats,
): SaveData {
  const previousBest = save.bestStats[encounterId]
  const shouldReplaceBest =
    !previousBest ||
    stats.accuracy > previousBest.accuracy ||
    (stats.accuracy === previousBest.accuracy && stats.wpm > previousBest.wpm)

  return {
    ...save,
    highestCompletedEncounterIndex: Math.max(
      save.highestCompletedEncounterIndex,
      encounterIndex,
    ),
    bestStats: shouldReplaceBest
      ? {
          ...save.bestStats,
          [encounterId]: stats,
        }
      : save.bestStats,
    updatedAt: new Date().toISOString(),
  }
}

export function clearSave(): SaveData {
  window.localStorage.removeItem(STORAGE_KEY)
  return createFreshSave()
}

function migrateLegacySave(data: LegacySaveData): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    selectedTheme: data.selectedTheme ?? 'mech',
    highestCompletedEncounterIndex: Math.max(
      -1,
      (data.completedEncounters?.length ?? 0) - 1,
    ),
    bestStats: data.bestStats ?? {},
    updatedAt: new Date().toISOString(),
  }
}

function isSaveData(data: unknown): data is SaveData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const candidate = data as Partial<SaveData>
  return (
    candidate.schemaVersion === SAVE_SCHEMA_VERSION &&
    (candidate.selectedTheme === 'mech' || candidate.selectedTheme === 'ballet') &&
    typeof candidate.highestCompletedEncounterIndex === 'number' &&
    Boolean(candidate.bestStats) &&
    typeof candidate.bestStats === 'object' &&
    typeof candidate.updatedAt === 'string'
  )
}

function isLegacySaveData(data: unknown): data is LegacySaveData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const candidate = data as LegacySaveData
  return candidate.schemaVersion === 1 && Array.isArray(candidate.completedEncounters)
}

function checksum(data: unknown): string {
  const text = JSON.stringify(data)
  let hash = 2166136261

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return (hash >>> 0).toString(16).padStart(8, '0')
}
