import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import {
  createTypingMetrics,
  getCharacterStates,
  processTypingKey,
} from './game/typingEngine'
import {
  clearSave,
  completeEncounter,
  loadSave,
  persistSave,
} from './game/saveGame'
import type {
  ActionDefinition,
  EncounterDefinition,
  EncounterStats,
  GameContent,
  SaveData,
  TypingMetrics,
} from './game/types'

function App() {
  const [content, setContent] = useState<GameContent | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [save, setSave] = useState<SaveData>(() => loadSave())
  const [selectedEncounterId, setSelectedEncounterId] = useState('')
  const [encounterRunKey, setEncounterRunKey] = useState(0)

  useEffect(() => {
    let isMounted = true

    fetch('/content/type-theatre-demo.json')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Content failed to load: ${response.status}`)
        }

        return response.json() as Promise<GameContent>
      })
      .then((nextContent) => {
        if (isMounted) {
          setContent(nextContent)
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : 'Content failed to load')
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  const encounters = useMemo(
    () => content?.encounters.filter((encounter) => encounter.themeId === 'mech') ?? [],
    [content],
  )

  const firstOpenEncounter = useMemo(
    () =>
      encounters.find((_, index) => index > save.highestCompletedEncounterIndex) ??
      encounters[0],
    [encounters, save.highestCompletedEncounterIndex],
  )

  const selectedEncounter =
    encounters.find((encounter) => encounter.id === selectedEncounterId) ??
    firstOpenEncounter

  function handleEncounterComplete(encounterId: string, stats: EncounterStats) {
    const encounterIndex = encounters.findIndex((encounter) => encounter.id === encounterId)

    setSave((currentSave) => {
      const nextSave = completeEncounter(
        currentSave,
        encounterId,
        encounterIndex,
        stats,
      )
      persistSave(nextSave)
      return nextSave
    })
  }

  function handleResetProgress() {
    const freshSave = clearSave()
    setSave(freshSave)
    setSelectedEncounterId(encounters[0]?.id ?? '')
    setEncounterRunKey((currentKey) => currentKey + 1)
  }

  function handleSelectEncounter(encounterId: string) {
    setSelectedEncounterId(encounterId)
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Draft 1 playable demo</p>
          <h1>Type Theatre</h1>
          <p className="lede">
            A keyboard-first typing adventure. Pick an action, type the prompt,
            and power the training mech with accuracy.
          </p>
        </div>

        <div className="save-panel" aria-label="Local save status">
          <span>Progress unlock</span>
          <strong>
            {Math.max(0, save.highestCompletedEncounterIndex + 1)} / {encounters.length}
          </strong>
          <button type="button" onClick={handleResetProgress}>
            Reset Progress
          </button>
        </div>
      </header>

      {loadError ? <p className="load-error">{loadError}</p> : null}

      {content && selectedEncounter ? (
        <div className="game-layout">
          <aside className="side-rail" aria-label="Progress and theme selection">
            <ThemeDock content={content} />
            <EncounterList
              encounters={encounters}
              save={save}
              selectedEncounterId={selectedEncounter.id}
              onSelect={handleSelectEncounter}
            />
          </aside>

          <TypingEncounter
            key={`${selectedEncounter.id}-${encounterRunKey}`}
            encounter={selectedEncounter}
            isProgressComplete={
              encounters.findIndex((encounter) => encounter.id === selectedEncounter.id) <=
              save.highestCompletedEncounterIndex
            }
            onComplete={handleEncounterComplete}
          />
        </div>
      ) : (
        <section className="loading-panel">Loading the stage...</section>
      )}
    </main>
  )
}

interface ThemeDockProps {
  content: GameContent
}

function ThemeDock({ content }: ThemeDockProps) {
  return (
    <section className="panel">
      <h2>Themes</h2>
      <div className="theme-list">
        {content.themes.map((theme) => (
          <div className={`theme-chip ${theme.status}`} key={theme.id}>
            <strong>{theme.name}</strong>
            <span>{theme.status === 'playable' ? 'Playable now' : 'Planned skin'}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

interface EncounterListProps {
  encounters: EncounterDefinition[]
  save: SaveData
  selectedEncounterId: string
  onSelect: (encounterId: string) => void
}

function EncounterList({
  encounters,
  save,
  selectedEncounterId,
  onSelect,
}: EncounterListProps) {
  return (
    <section className="panel">
      <h2>Act I Route</h2>
      <div className="encounter-list">
        {encounters.map((encounter, index) => {
          const isComplete = index <= save.highestCompletedEncounterIndex
          const isUnlocked = index <= save.highestCompletedEncounterIndex + 1

          return (
            <button
              className={`node-button ${
                encounter.id === selectedEncounterId ? 'selected' : ''
              }`}
              disabled={!isUnlocked}
              key={encounter.id}
              type="button"
              onClick={() => onSelect(encounter.id)}
            >
              <span>{encounter.chapter}</span>
              <strong>{encounter.title}</strong>
              <small>
                {isComplete ? 'Cleared, retry anytime' : isUnlocked ? encounter.lesson : 'Locked'}
              </small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

interface TypingEncounterProps {
  encounter: EncounterDefinition
  isProgressComplete: boolean
  onComplete: (encounterId: string, stats: EncounterStats) => void
}

interface BattleLogEntry {
  id: string
  text: string
}

function TypingEncounter({
  encounter,
  isProgressComplete,
  onComplete,
}: TypingEncounterProps) {
  const arenaRef = useRef<HTMLDivElement>(null)
  const nextLogId = useRef(0)
  const [enemyHp, setEnemyHp] = useState(encounter.enemy.hp)
  const [focus, setFocus] = useState(100)
  const [activeAction, setActiveAction] = useState<ActionDefinition | null>(null)
  const [activePrompt, setActivePrompt] = useState('')
  const [input, setInput] = useState('')
  const [metrics, setMetrics] = useState<TypingMetrics>(() => createTypingMetrics())
  const [actionUses, setActionUses] = useState<Record<string, number>>({})
  const [log, setLog] = useState<BattleLogEntry[]>([
    {
      id: `${encounter.id}-intro`,
      text: `${encounter.enemy.name} rolls onto the stage.`,
    },
    {
      id: `${encounter.id}-choose`,
      text: 'Choose an action to begin.',
    },
  ])
  const [lastHint, setLastHint] = useState('No timer. Accuracy first.')
  const [completed, setCompleted] = useState(false)

  const enemyHpPercent = Math.max(0, Math.round((enemyHp / encounter.enemy.hp) * 100))
  const promptCharacters = getCharacterStates(activePrompt, input)

  function createInitialLog(): BattleLogEntry[] {
    return [
      {
        id: `${encounter.id}-intro`,
        text: `${encounter.enemy.name} rolls onto the stage.`,
      },
      {
        id: `${encounter.id}-choose`,
        text: 'Choose an action to begin.',
      },
    ]
  }

  function retryEncounter() {
    nextLogId.current = 0
    setEnemyHp(encounter.enemy.hp)
    setFocus(100)
    setActiveAction(null)
    setActivePrompt('')
    setInput('')
    setMetrics(createTypingMetrics())
    setActionUses({})
    setLog(createInitialLog())
    setLastHint('Retry started. No timer. Accuracy first.')
    setCompleted(false)
    setTimeout(() => arenaRef.current?.focus(), 0)
  }

  function startAction(action: ActionDefinition) {
    if (completed) {
      return
    }

    const uses = actionUses[action.id] ?? 0
    const prompt = action.prompts[uses % action.prompts.length]

    setActionUses((currentUses) => ({
      ...currentUses,
      [action.id]: uses + 1,
    }))
    setActiveAction(action)
    setActivePrompt(prompt)
    setInput('')
    setLastHint(`${action.name}: ${action.difficulty}. Type the highlighted key.`)
    setTimeout(() => arenaRef.current?.focus(), 0)
  }

  function createLogEntry(text: string): BattleLogEntry {
    nextLogId.current += 1
    return {
      id: `${encounter.id}-log-${nextLogId.current}`,
      text,
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!activeAction || completed || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const result = processTypingKey(
      activePrompt,
      input,
      metrics,
      event.key,
      performance.now(),
    )

    if (result.event.type !== 'ignored') {
      event.preventDefault()
    }

    setInput(result.input)
    setMetrics(result.metrics)

    if (result.event.type === 'mistake') {
      setFocus((currentFocus) => Math.max(45, currentFocus - encounter.mistakePenalty))
      setLastHint(
        `Try "${printableKey(result.event.expected)}" next. Mistakes are correctable.`,
      )
      return
    }

    if (result.event.type === 'backspace') {
      setLastHint('Backed up one key.')
      return
    }

    if (result.event.type !== 'completed') {
      setLastHint('Good. Keep going.')
      return
    }

    const damage = calculateDamage(activeAction, result.metrics.accuracy, focus)
    const nextEnemyHp = Math.max(0, enemyHp - damage)
    const actionLine = `${activeAction.name} ${activeAction.verb} for ${damage} power.`

    setEnemyHp(nextEnemyHp)
    setActiveAction(null)
    setActivePrompt('')
    setInput('')
    setLastHint('Action complete. Pick the next move.')

    if (nextEnemyHp === 0) {
      const stats: EncounterStats = {
        accuracy: result.metrics.accuracy,
        wpm: result.metrics.wpm,
        mistakes: result.metrics.mistakes,
        completedPrompts: result.metrics.completedPrompts,
        focus,
        completedAt: new Date().toISOString(),
      }

      setCompleted(true)
      setLog((currentLog) =>
        [
          createLogEntry(`Encounter cleared: ${encounter.title}.`),
          createLogEntry(actionLine),
          ...currentLog,
        ].slice(0, 5),
      )
      onComplete(encounter.id, stats)
      return
    }

    setLog((currentLog) => [createLogEntry(actionLine), ...currentLog].slice(0, 5))
  }

  return (
    <section className="encounter-panel" aria-label={`${encounter.title} encounter`}>
      <div className="briefing-row">
        <div>
          <p className="eyebrow">{encounter.lesson}</p>
          <h2>{encounter.title}</h2>
          <p>{encounter.briefing}</p>
          {isProgressComplete ? (
            <p className="progress-note">
              Progress is unlocked. Retry this act anytime for practice.
            </p>
          ) : null}
        </div>
        <div className="meter-stack">
          <Meter label={encounter.enemy.name} value={enemyHpPercent} tone="danger" />
          <Meter label="Focus" value={focus} tone="focus" />
        </div>
      </div>

      <div
        className={`battle-stage ${activeAction ? 'ready' : ''}`}
        onKeyDown={handleKeyDown}
        ref={arenaRef}
        tabIndex={0}
      >
        <div className="stage-actor player-actor" aria-hidden="true">
          <span>TT-01</span>
        </div>
        <div className="stage-lane">
          <p>{encounter.enemy.intent}</p>
          <div className="pulse-line"></div>
        </div>
        <div className="stage-actor opponent-actor" aria-hidden="true">
          <span>{encounter.enemy.name}</span>
        </div>
      </div>

      <div className="typing-panel">
        <div>
          <p className="eyebrow">Current prompt</p>
          {activeAction ? (
            <div className="prompt-line" aria-label={`Type ${activePrompt}`}>
              {promptCharacters.map((character) => (
                <span className={`prompt-char ${character.status}`} key={character.id}>
                  {character.label}
                </span>
              ))}
            </div>
          ) : (
            <p className="idle-copy">
              {completed
                ? 'Encounter complete. Retry this act or pick another node.'
                : 'Choose an action below to load a prompt.'}
            </p>
          )}
        </div>
        <div className="metrics-grid" aria-label="Typing metrics">
          <Metric label="Accuracy" value={`${Math.round(metrics.accuracy)}%`} />
          <Metric label="WPM" value={`${Math.round(metrics.wpm)}`} />
          <Metric label="Mistakes" value={`${metrics.mistakes}`} />
        </div>
      </div>

      <p className="hint-line">{lastHint}</p>

      <div className="encounter-controls">
        <button type="button" onClick={retryEncounter}>
          Retry Act
        </button>
      </div>

      <div className="action-grid" aria-label="Actions">
        {encounter.actions.map((action) => (
          <button
            disabled={Boolean(activeAction) || completed}
            key={action.id}
            type="button"
            onClick={() => startAction(action)}
          >
            <strong>{action.name}</strong>
            <span>{action.difficulty}</span>
            <small>Power {action.power}</small>
          </button>
        ))}
      </div>

      <div className="battle-log" aria-label="Battle log">
        {log.map((entry) => (
          <p key={entry.id}>{entry.text}</p>
        ))}
      </div>
    </section>
  )
}

interface MeterProps {
  label: string
  value: number
  tone: 'danger' | 'focus'
}

function Meter({ label, value, tone }: MeterProps) {
  return (
    <div className="meter">
      <div className="meter-label">
        <span>{label}</span>
        <strong>{value}%</strong>
      </div>
      <div className="meter-track">
        <div className={`meter-fill ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

interface MetricProps {
  label: string
  value: string
}

function Metric({ label, value }: MetricProps) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function calculateDamage(action: ActionDefinition, accuracy: number, focus: number): number {
  const accuracyMultiplier = 0.7 + accuracy / 200
  const focusMultiplier = focus >= 90 ? 1.08 : focus < 65 ? 0.88 : 1
  return Math.max(1, Math.round(action.power * accuracyMultiplier * focusMultiplier))
}

function printableKey(key: string): string {
  return key === ' ' ? 'space' : key
}

export default App
