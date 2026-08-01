import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  ThemeDefinition,
  ThemeId,
  TypingMetrics,
} from './game/types'

function App() {
  const [content, setContent] = useState<GameContent | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [save, setSave] = useState<SaveData>(() => loadSave())
  const [selectedEncounterId, setSelectedEncounterId] = useState('')
  const [encounterRunKey, setEncounterRunKey] = useState(0)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isResetConfirming, setIsResetConfirming] = useState(false)

  useEffect(() => {
    let isMounted = true

    fetch('/content/type-theatre-demo.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Content failed to load: ${response.status}`)
        return response.json() as Promise<GameContent>
      })
      .then((nextContent) => {
        if (isMounted) setContent(nextContent)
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

  const selectedTheme = content?.themes.find((theme) => theme.id === save.selectedTheme)
  const encounters = useMemo(
    () => content?.encounters.filter((encounter) => encounter.themeId === save.selectedTheme) ?? [],
    [content, save.selectedTheme],
  )
  const highestCompletedEncounterIndex = save.progressByTheme?.[save.selectedTheme] ?? -1
  const firstOpenEncounter = useMemo(
    () =>
      encounters.find((_, index) => index > highestCompletedEncounterIndex) ??
      encounters.at(-1) ??
      encounters[0],
    [encounters, highestCompletedEncounterIndex],
  )
  const selectedEncounter =
    encounters.find((encounter) => encounter.id === selectedEncounterId) ?? firstOpenEncounter
  const selectedEncounterIndex = selectedEncounter
    ? encounters.findIndex((encounter) => encounter.id === selectedEncounter.id)
    : -1
  const nextEncounter =
    selectedEncounterIndex >= 0 ? encounters[selectedEncounterIndex + 1] : undefined

  function handleEncounterComplete(encounterId: string, stats: EncounterStats) {
    const encounterIndex = encounters.findIndex((encounter) => encounter.id === encounterId)
    const completedEncounter = encounters[encounterIndex]
    if (!completedEncounter) return

    setSelectedEncounterId(encounterId)
    setSave((currentSave) => {
      const nextSave = completeEncounter(
        currentSave,
        completedEncounter.themeId,
        encounterId,
        encounterIndex,
        stats,
      )
      persistSave(nextSave)
      return nextSave
    })
  }

  function handleResetProgress() {
    const freshSave = { ...clearSave(), selectedTheme: save.selectedTheme }
    persistSave(freshSave)
    setSave(freshSave)
    setSelectedEncounterId(encounters[0]?.id ?? '')
    setEncounterRunKey((currentKey) => currentKey + 1)
    setIsResetConfirming(false)
    setIsMenuOpen(false)
  }

  function handleSelectEncounter(encounterId: string) {
    setSelectedEncounterId(encounterId)
    setEncounterRunKey((currentKey) => currentKey + 1)
    setIsResetConfirming(false)
  }

  function handleSelectTheme(themeId: ThemeId) {
    const theme = content?.themes.find((candidate) => candidate.id === themeId)
    if (!theme || theme.status !== 'playable') return

    setSave((currentSave) => {
      const nextSave = {
        ...currentSave,
        selectedTheme: themeId,
        progressByTheme: {
          mech: currentSave.progressByTheme?.mech ?? -1,
          ballet: currentSave.progressByTheme?.ballet ?? -1,
        },
      }
      persistSave(nextSave)
      return nextSave
    })
    setSelectedEncounterId('')
    setEncounterRunKey((currentKey) => currentKey + 1)
    setIsResetConfirming(false)
    setIsMenuOpen(false)
  }

  return (
    <main className="app-shell">
      {loadError ? <p className="load-error">{loadError}</p> : null}
      {content && selectedEncounter && selectedTheme ? (
        <TypingEncounter
          key={`${selectedEncounter.id}-${encounterRunKey}`}
          content={content}
          encounter={selectedEncounter}
          encounters={encounters}
          highestCompletedEncounterIndex={highestCompletedEncounterIndex}
          isMenuOpen={isMenuOpen}
          isResetConfirming={isResetConfirming}
          nextEncounter={nextEncounter}
          playerImageUrl={selectedTheme.playerImageUrl}
          savedStats={save.bestStats[selectedEncounter.id]}
          selectedThemeId={save.selectedTheme}
          theme={selectedTheme}
          onComplete={handleEncounterComplete}
          onContinue={handleSelectEncounter}
          onMenuToggle={() => {
            setIsMenuOpen((isOpen) => !isOpen)
            setIsResetConfirming(false)
          }}
          onResetCancel={() => setIsResetConfirming(false)}
          onResetConfirm={handleResetProgress}
          onResetRequest={() => setIsResetConfirming(true)}
          onSelectEncounter={handleSelectEncounter}
          onSelectTheme={handleSelectTheme}
        />
      ) : (
        <section className="loading-panel">Loading the stage...</section>
      )}
    </main>
  )
}

interface TypingEncounterProps {
  content: GameContent
  encounter: EncounterDefinition
  encounters: EncounterDefinition[]
  highestCompletedEncounterIndex: number
  isMenuOpen: boolean
  isResetConfirming: boolean
  nextEncounter?: EncounterDefinition
  playerImageUrl: string
  savedStats?: EncounterStats
  selectedThemeId: ThemeId
  theme: ThemeDefinition
  onComplete: (encounterId: string, stats: EncounterStats) => void
  onContinue: (encounterId: string) => void
  onMenuToggle: () => void
  onResetCancel: () => void
  onResetConfirm: () => void
  onResetRequest: () => void
  onSelectEncounter: (encounterId: string) => void
  onSelectTheme: (themeId: ThemeId) => void
}

interface KeyboardKeyDefinition {
  label: string
  value: string
  units?: number
  shifted?: string
  modifier?: boolean
  splitBefore?: boolean
  activeHalf?: boolean
}

const KEYBOARD_ROWS: KeyboardKeyDefinition[][] = [
  [
    { label: '`', shifted: '~', value: '`' },
    { label: '1', shifted: '!', value: '1' },
    { label: '2', shifted: '@', value: '2' },
    { label: '3', shifted: '#', value: '3' },
    { label: '4', shifted: '$', value: '4' },
    { label: '5', shifted: '%', value: '5' },
    { label: '6', shifted: '^', value: '6', splitBefore: true },
    { label: '7', shifted: '&', value: '7' },
    { label: '8', shifted: '*', value: '8' },
    { label: '9', shifted: '(', value: '9' },
    { label: '0', shifted: ')', value: '0' },
    { label: '-', shifted: '_', value: '-' },
    { label: '=', shifted: '+', value: '=' },
    { label: 'backspace', value: 'Backspace', units: 2, modifier: true },
  ],
  [
    { label: 'tab', value: 'Tab', units: 1.5, modifier: true },
    ...Array.from('qwert').map((key) => ({ label: key.toUpperCase(), value: key })),
    ...Array.from('yuiop').map((key, index) => ({
      label: key.toUpperCase(),
      value: key,
      splitBefore: index === 0,
    })),
    { label: '[', shifted: '{', value: '[' },
    { label: ']', shifted: '}', value: ']' },
    { label: '\\', shifted: '|', value: '\\', units: 1.5 },
  ],
  [
    { label: 'caps', value: 'CapsLock', units: 1.75, modifier: true },
    ...Array.from('asdfg').map((key) => ({ label: key.toUpperCase(), value: key })),
    ...Array.from('hjkl').map((key, index) => ({
      label: key.toUpperCase(),
      value: key,
      splitBefore: index === 0,
    })),
    { label: ';', shifted: ':', value: ';' },
    { label: "'", shifted: '"', value: "'" },
    { label: 'enter', value: 'Enter', units: 2.25, modifier: true },
  ],
  [
    { label: 'shift', value: 'ShiftLeft', units: 2.25, modifier: true },
    ...Array.from('zxcvb').map((key) => ({ label: key.toUpperCase(), value: key })),
    ...Array.from('nm').map((key, index) => ({
      label: key.toUpperCase(),
      value: key,
      splitBefore: index === 0,
    })),
    { label: ',', shifted: '<', value: ',' },
    { label: '.', shifted: '>', value: '.' },
    { label: '/', shifted: '?', value: '/' },
    { label: 'shift', value: 'ShiftRight', units: 2.75, modifier: true },
  ],
  [
    { label: 'ctrl', value: 'ControlLeft', units: 1.5, modifier: true },
    { label: 'alt', value: 'AltLeft', units: 1.5, modifier: true },
    { label: 'space', value: ' ', units: 4.25, modifier: true, activeHalf: true },
    { label: 'space', value: ' ', units: 4.25, modifier: true, splitBefore: true },
    { label: 'alt', value: 'AltRight', units: 1.5, modifier: true },
    { label: 'ctrl', value: 'ControlRight', units: 1.5, modifier: true },
  ],
]

const HOME_ROW_KEYS = new Set(Array.from('asdfjkl'))
const SHIFTED_KEY_BASES: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
}

function TypingEncounter({
  content,
  encounter,
  encounters,
  highestCompletedEncounterIndex,
  isMenuOpen,
  isResetConfirming,
  nextEncounter,
  playerImageUrl,
  savedStats,
  selectedThemeId,
  theme,
  onComplete,
  onContinue,
  onMenuToggle,
  onResetCancel,
  onResetConfirm,
  onResetRequest,
  onSelectEncounter,
  onSelectTheme,
}: TypingEncounterProps) {
  const arenaRef = useRef<HTMLDivElement>(null)
  const completionHeadingRef = useRef<HTMLHeadingElement>(null)
  const animationTimerRef = useRef<number | null>(null)
  const [enemyHp, setEnemyHp] = useState(savedStats ? 0 : encounter.enemy.hp)
  const [focus, setFocus] = useState(savedStats?.focus ?? 100)
  const [activeAction, setActiveAction] = useState<ActionDefinition | null>(null)
  const [activePrompt, setActivePrompt] = useState('')
  const [input, setInput] = useState('')
  const [metrics, setMetrics] = useState<TypingMetrics>(() => createTypingMetrics())
  const [actionUses, setActionUses] = useState<Record<string, number>>({})
  const [promptOffsets, setPromptOffsets] = useState<Record<string, number>>(() =>
    createPromptOffsets(encounter),
  )
  const [completed, setCompleted] = useState(Boolean(savedStats))
  const [failed, setFailed] = useState(false)
  const [failureReason, setFailureReason] = useState('')
  const [timerStarted, setTimerStarted] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState<number | null>(
    encounter.timeLimitSeconds ?? null,
  )
  const [completionStats, setCompletionStats] = useState<EncounterStats | null>(savedStats ?? null)
  const [stageAnimation, setStageAnimation] = useState<'attack' | 'mistake' | 'victory' | null>(
    savedStats ? 'victory' : null,
  )
  const [animationNonce, setAnimationNonce] = useState(0)
  const [idleNudge, setIdleNudge] = useState<'actions' | 'key' | null>(null)
  const [idleResetKey, setIdleResetKey] = useState(0)

  const enemyHpPercent = Math.max(0, Math.round((enemyHp / encounter.enemy.hp) * 100))
  const goalPercent = encounter.enemy.meterDirection === 'fill' ? 100 - enemyHpPercent : enemyHpPercent
  const promptCharacters = getCharacterStates(activePrompt, input)
  const nextKey = activeAction ? activePrompt[input.length] ?? null : null
  const hasUsefulWpmSample = metrics.acceptedKeys >= 5 && metrics.activeElapsedMs >= 2000
  const visibleStats = completed && completionStats ? completionStats : metrics

  useEffect(() => {
    if (completed || failed) completionHeadingRef.current?.focus()
  }, [completed, failed])

  useEffect(
    () => () => {
      if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current)
    },
    [],
  )

  useEffect(() => {
    if (completed || failed || isMenuOpen) return

    const idleTimer = window.setTimeout(() => {
      setIdleNudge(activeAction ? 'key' : 'actions')
    }, 2000)

    return () => window.clearTimeout(idleTimer)
  }, [activeAction, completed, failed, idleResetKey, input, isMenuOpen])

  useEffect(() => {
    if (!timerStarted || completed || failed || timeRemaining === null) return

    const encounterTimer = window.setInterval(() => {
      setTimeRemaining((currentTime) => {
        if (currentTime === null) return currentTime

        const nextTime = Math.max(0, currentTime - 1)

        if (nextTime === 0) {
          setFailed(true)
          setFailureReason('Time ran out. Take a breath and try the training run again.')
          setTimerStarted(false)
          setActiveAction(null)
          setActivePrompt('')
          setInput('')
          setIdleNudge(null)
          setStageAnimation('mistake')
        }

        return nextTime
      })
    }, 1000)

    return () => window.clearInterval(encounterTimer)
  }, [completed, failed, timeRemaining, timerStarted])

  function playStageAnimation(animation: 'attack' | 'mistake' | 'victory', duration = 420) {
    if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current)
    setAnimationNonce((currentNonce) => currentNonce + 1)
    setStageAnimation(animation)
    if (animation !== 'victory') {
      animationTimerRef.current = window.setTimeout(() => {
        setStageAnimation(null)
        animationTimerRef.current = null
      }, duration)
    }
  }

  function retryEncounter() {
    setEnemyHp(encounter.enemy.hp)
    setFocus(100)
    setActiveAction(null)
    setActivePrompt('')
    setInput('')
    setMetrics(createTypingMetrics())
    setActionUses({})
    setPromptOffsets((currentOffsets) => createPromptOffsets(encounter, currentOffsets))
    setCompleted(false)
    setFailed(false)
    setFailureReason('')
    setTimerStarted(false)
    setTimeRemaining(encounter.timeLimitSeconds ?? null)
    setCompletionStats(null)
    setStageAnimation(null)
    setIdleNudge(null)
    setIdleResetKey((currentKey) => currentKey + 1)
    setTimeout(() => arenaRef.current?.focus(), 0)
  }

  function handleMenuToggle() {
    setIdleNudge(null)
    setIdleResetKey((currentKey) => currentKey + 1)
    onMenuToggle()
  }

  const startAction = useCallback((action: ActionDefinition) => {
    if (completed || failed) return
    const uses = actionUses[action.id] ?? 0
    const promptOffset = promptOffsets[action.id] ?? 0
    setActionUses((currentUses) => ({ ...currentUses, [action.id]: uses + 1 }))
    setActiveAction(action)
    setActivePrompt(action.prompts[(promptOffset + uses) % action.prompts.length])
    setInput('')
    setStageAnimation(null)
    setIdleNudge(null)
    if (encounter.timeLimitSeconds) setTimerStarted(true)
    setTimeout(() => arenaRef.current?.focus(), 0)
  }, [actionUses, completed, encounter.timeLimitSeconds, failed, promptOffsets])

  useEffect(() => {
    function handleMoveShortcut(event: KeyboardEvent) {
      if (
        activeAction ||
        completed ||
        failed ||
        isMenuOpen ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat
      ) {
        return
      }

      const actionIndex = { a: 0, b: 1, y: 2 }[event.key.toLowerCase()]
      const action = actionIndex === undefined ? undefined : encounter.actions[actionIndex]

      if (!action) return

      event.preventDefault()
      startAction(action)
    }

    window.addEventListener('keydown', handleMoveShortcut)
    return () => window.removeEventListener('keydown', handleMoveShortcut)
  }, [activeAction, completed, encounter.actions, failed, isMenuOpen, startAction])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!activeAction || completed || failed || event.altKey || event.ctrlKey || event.metaKey) return

    const result = processTypingKey(activePrompt, input, metrics, event.key, performance.now())
    if (result.event.type !== 'ignored') event.preventDefault()
    if (result.event.type !== 'ignored') {
      setIdleNudge(null)
      setIdleResetKey((currentKey) => currentKey + 1)
    }
    setInput(result.input)
    setMetrics(result.metrics)

    if (result.event.type === 'mistake') {
      const focusFloor = encounter.failureFocusThreshold === undefined ? 45 : 0
      const nextFocus = Math.max(focusFloor, focus - encounter.mistakePenalty)
      setFocus(nextFocus)
      playStageAnimation('mistake', 280)

      if (
        encounter.failureFocusThreshold !== undefined &&
        nextFocus <= encounter.failureFocusThreshold
      ) {
        setFailed(true)
        setFailureReason(
          `Focus fell to ${nextFocus}%. This level needs calm, confident typing above ${encounter.failureFocusThreshold}%.`,
        )
        setTimerStarted(false)
        setActiveAction(null)
        setActivePrompt('')
        setInput('')
        setIdleNudge(null)
      }
      return
    }
    if (result.event.type !== 'completed') return

    const damage = calculateDamage(activeAction, result.metrics.accuracy, focus)
    const nextEnemyHp = Math.max(0, enemyHp - damage)
    setEnemyHp(nextEnemyHp)
    setActiveAction(null)
    setActivePrompt('')
    setInput('')
    playStageAnimation(nextEnemyHp === 0 ? 'victory' : 'attack')

    if (nextEnemyHp === 0) {
      if (
        encounter.minimumAccuracy !== undefined &&
        result.metrics.accuracy < encounter.minimumAccuracy
      ) {
        setFailed(true)
        setFailureReason(
          `Accuracy was ${Math.round(result.metrics.accuracy)}%. Reach ${encounter.minimumAccuracy}% to clear this level.`,
        )
        setTimerStarted(false)
        setIdleNudge(null)
        return
      }

      const stats: EncounterStats = {
        accuracy: result.metrics.accuracy,
        wpm: result.metrics.wpm,
        mistakes: result.metrics.mistakes,
        completedPrompts: result.metrics.completedPrompts,
        focus,
        completedAt: new Date().toISOString(),
      }
      setCompleted(true)
      setTimerStarted(false)
      setCompletionStats(stats)
      onComplete(encounter.id, stats)
    }
  }

  return (
    <section className="console-frame" aria-label={`${encounter.title} encounter`}>
      <aside className="console-rail progress-rail" aria-label="Act progression">
        <strong className="compact-wordmark" aria-label="Type Theatre">TT</strong>
        <span className="rail-divider" aria-hidden="true" />
        <nav className="act-chips" aria-label={theme.routeTitle}>
          {encounters.map((candidate, index) => {
            const isUnlocked = index <= highestCompletedEncounterIndex + 1
            return (
              <button
                aria-label={`${candidate.title}${isUnlocked ? '' : ', locked'}`}
                className={candidate.id === encounter.id ? 'active' : ''}
                disabled={!isUnlocked}
                key={candidate.id}
                type="button"
                onClick={() => onSelectEncounter(candidate.id)}
              >
                {index + 1}
              </button>
            )
          })}
        </nav>
        <button
          aria-expanded={isMenuOpen}
          aria-label="Open game menu"
          className="rail-control menu-control"
          type="button"
          onClick={handleMenuToggle}
        >
          Menu
        </button>
      </aside>

      <div className="play-column">
        <div
          aria-label={activeAction ? `Typing arena. Type ${activePrompt}.` : `Typing arena for ${encounter.title}.`}
          className={`battle-stage theme-${theme.id} ${activeAction ? 'ready' : ''} ${
            stageAnimation ? `stage-${stageAnimation}` : ''
          }`}
          onKeyDown={handleKeyDown}
          ref={arenaRef}
          role="group"
          tabIndex={0}
        >
          <div className="stage-scene">
            <HpCapsule label={theme.playerName} level={1} tone="focus" value={focus} />
            <p className="act-label">{encounter.chapter} · {encounter.title}</p>
            <HpCapsule label={encounter.enemy.name} level={1} tone={encounter.enemy.meterDirection === 'fill' ? 'progress' : 'danger'} value={goalPercent} />
            <div className="actor-row">
              <div className="stage-actor player-actor" aria-hidden="true" key={`player-${animationNonce}`}>
                <img alt="" height="512" src={playerImageUrl} width="512" />
              </div>
              <div className="stage-lane" aria-hidden="true"><div className="pulse-line" /></div>
              <div className="stage-actor opponent-actor" aria-hidden="true" key={`opponent-${animationNonce}`}>
                <img alt="" height="512" src={encounter.enemy.imageUrl} width="512" />
              </div>
            </div>

            {failed ? (
              <section className="completion-card failure-card" data-testid="failure-card" aria-live="polite">
                <p className="eyebrow">Training paused</p>
                <h2 ref={completionHeadingRef} tabIndex={-1}>Ready for another try?</h2>
                <p>{failureReason}</p>
                <div className="completion-actions">
                  <button type="button" onClick={retryEncounter}>Retry Level</button>
                </div>
              </section>
            ) : completed && completionStats ? (
              <section className="completion-card" data-testid="completion-card" aria-live="polite">
                <p className="eyebrow">{theme.id === 'ballet' ? 'Audition result' : 'Training result'}</p>
                <h2 ref={completionHeadingRef} tabIndex={-1}>
                  {nextEncounter ? `${encounter.title} cleared!` : theme.completionTitle}
                </h2>
                <p>{nextEncounter ? `${nextEncounter.title} is unlocked and ready.` : `Every ${theme.name} act is cleared. Brilliant work!`}</p>
                <div className="completion-actions">
                  <button className="button-secondary" type="button" onClick={retryEncounter}>Practice Again</button>
                  {nextEncounter ? (
                    <button data-testid="next-encounter" type="button" onClick={() => onContinue(nextEncounter.id)}>
                      Next: {nextEncounter.title}
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>

          <div className="prompt-band">
            <div className="prompt-meta">
              <span>Type to fire</span>
              <strong>{activeAction?.name ?? 'Select a move'}</strong>
              {encounter.minimumAccuracy || encounter.timeLimitSeconds ? (
                <small className="prompt-rule">
                  {encounter.minimumAccuracy ? `${encounter.minimumAccuracy}% accuracy` : ''}
                  {encounter.minimumAccuracy && encounter.timeLimitSeconds ? ' · ' : ''}
                  {encounter.timeLimitSeconds ? `${encounter.timeLimitSeconds}s limit` : ''}
                </small>
              ) : null}
            </div>
            <div className="prompt-line" aria-label={activeAction ? `Type ${activePrompt}` : 'No prompt loaded'}>
              {activeAction ? promptCharacters.map((character) => (
                <span
                  aria-label={character.char === ' ' ? 'space' : undefined}
                  className={`prompt-char ${character.status} ${
                    character.char === ' ' ? 'is-space' : ''
                  }`}
                  key={character.id}
                >
                  {character.char === ' ' ? (
                    <span aria-hidden="true" className="space-symbol" />
                  ) : character.label}
                </span>
              )) : <span className="prompt-placeholder" aria-hidden="true">—</span>}
            </div>
            <div className="keys-remaining" aria-live="polite">
              <strong>{activeAction ? Math.max(0, activePrompt.length - input.length) : 0}/{activeAction ? activePrompt.length : 0}</strong>
              <span>Keys</span>
            </div>
          </div>
        </div>

        <div
          className={`action-grid ${idleNudge === 'actions' ? 'needs-attention' : ''}`}
          aria-label={theme.id === 'ballet' ? 'Dance moves' : 'Actions'}
        >
          {encounter.actions.map((action, index) => (
            <button
              aria-keyshortcuts={['A', 'B', 'Y'][index]}
              className={activeAction?.id === action.id ? 'selected' : ''}
              disabled={Boolean(activeAction) || completed || failed}
              key={action.id}
              type="button"
              onClick={() => startAction(action)}
            >
              <span className="action-shortcut" aria-hidden="true">{['A', 'B', 'Y'][index]}</span>
              <strong>{action.name}</strong>
              <small>pwr {action.power}</small>
            </button>
          ))}
        </div>

        <KeyboardGuide
          activeKey={nextKey}
          allowedCharacters={encounter.allowedCharacters}
          nudgeActiveKey={idleNudge === 'key'}
        />
      </div>

      <aside className="console-rail stats-rail" aria-label="Run statistics">
        <Metric label="Acc" value={`${Math.round(visibleStats.accuracy)}`} />
        <Metric label="WPM" value={hasUsefulWpmSample || completed ? `${Math.round(visibleStats.wpm)}` : '—'} />
        <Metric label="Miss" value={`${visibleStats.mistakes}`} />
        <Metric label="Time" value={timeRemaining === null ? '—' : `${timeRemaining}s`} />
        <button aria-label="Retry act" className="rail-control retry-control" type="button" onClick={retryEncounter}>Retry</button>
      </aside>

      {isMenuOpen ? (
        <section className="game-menu" aria-label="Game menu">
          <div className="game-menu-heading">
            <div><p className="eyebrow">Game menu</p><h2>Type Theatre</h2></div>
            <button className="button-secondary" type="button" onClick={handleMenuToggle}>Close</button>
          </div>
          <div className="theme-list">
            {content.themes.map((candidate) => (
              <button
                className={candidate.id === selectedThemeId ? 'selected' : ''}
                disabled={candidate.status !== 'playable'}
                key={candidate.id}
                type="button"
                onClick={() => onSelectTheme(candidate.id)}
              >
                <strong>{candidate.name}</strong>
                <span>{candidate.tagline}</span>
              </button>
            ))}
          </div>
          {isResetConfirming ? (
            <div className="reset-confirmation" role="group" aria-label="Confirm progress reset">
              <p>Reset every cleared act?</p>
              <button className="button-secondary" type="button" onClick={onResetCancel}>Cancel</button>
              <button className="button-danger" type="button" onClick={onResetConfirm}>Yes, reset everything</button>
            </div>
          ) : (
            <button className="button-danger reset-progress" type="button" onClick={onResetRequest}>Reset Progress</button>
          )}
        </section>
      ) : null}
    </section>
  )
}

function HpCapsule({ label, level, tone, value }: { label: string; level: number; tone: 'danger' | 'focus' | 'progress'; value: number }) {
  return (
    <div className={`hp-capsule ${tone}`}>
      <div><strong>{label}</strong><span>Lv {level}</span></div>
      <div className="meter-track" role="progressbar" aria-label={label} aria-valuemax={100} aria-valuemin={0} aria-valuenow={value}>
        <div className={`meter-fill ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function KeyboardGuide({
  activeKey,
  allowedCharacters,
  nudgeActiveKey,
}: {
  activeKey: string | null
  allowedCharacters: string
  nudgeActiveKey: boolean
}) {
  const allowedKeys = getAllowedKeyboardKeys(allowedCharacters)
  const normalizedActiveKey = keyboardKeyForCharacter(activeKey)
  return (
    <section className={`keyboard-guide ${activeKey ? 'has-active-key' : ''}`} aria-label="Full ANSI keyboard guide">
      <div className="keyboard" aria-hidden="true">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div className="keyboard-row" key={`row-${rowIndex}`}>
            {row.map((key, keyIndex) => {
              const isActive = key.value === normalizedActiveKey && (key.value !== ' ' || key.activeHalf)
              const isLessonKey = allowedKeys.has(key.value)
              return (
                <span
                  className={[
                    'keyboard-key',
                    key.modifier ? 'is-modifier' : '',
                    key.splitBefore ? 'split-before' : '',
                    isActive ? 'is-active' : '',
                    isActive && nudgeActiveKey ? 'needs-attention' : '',
                    isLessonKey ? 'is-lesson-key' : 'is-locked',
                    HOME_ROW_KEYS.has(key.value) ? 'is-home-key' : '',
                    key.value === 'f' || key.value === 'j' ? 'has-home-bump' : '',
                  ].filter(Boolean).join(' ')}
                  data-key={key.value === ' ' ? 'space' : key.value}
                  key={`${key.value}-${keyIndex}`}
                  style={{ flexGrow: key.units ?? 1 }}
                >
                  {key.shifted ? <small>{key.shifted}</small> : null}
                  <strong>{key.label}</strong>
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="metric"><strong>{value}</strong><span>{label}</span></div>
}

function calculateDamage(action: ActionDefinition, accuracy: number, focus: number): number {
  const accuracyMultiplier = 0.7 + accuracy / 200
  const focusMultiplier = focus >= 90 ? 1.08 : focus < 65 ? 0.88 : 1
  return Math.max(1, Math.round(action.power * accuracyMultiplier * focusMultiplier))
}

function createPromptOffsets(
  encounter: EncounterDefinition,
  previousOffsets: Record<string, number> = {},
): Record<string, number> {
  return Object.fromEntries(
    encounter.actions.map((action) => {
      if (action.prompts.length <= 1) return [action.id, 0]

      const previousOffset = previousOffsets[action.id]
      const candidate = Math.floor(Math.random() * action.prompts.length)
      const nextOffset = candidate === previousOffset ? (candidate + 1) % action.prompts.length : candidate
      return [action.id, nextOffset]
    }),
  )
}

function keyboardKeyForCharacter(character: string | null): string | null {
  if (!character) return null
  if (SHIFTED_KEY_BASES[character]) return SHIFTED_KEY_BASES[character]
  return character.length === 1 ? character.toLowerCase() : character
}

function getAllowedKeyboardKeys(allowedCharacters: string): Set<string> {
  const allowedKeys = new Set<string>()
  let needsShift = false

  for (const character of Array.from(allowedCharacters)) {
    const baseKey = keyboardKeyForCharacter(character)
    if (baseKey) allowedKeys.add(baseKey)

    if (character !== character.toLowerCase() || SHIFTED_KEY_BASES[character]) {
      needsShift = true
    }
  }

  if (needsShift) {
    allowedKeys.add('ShiftLeft')
    allowedKeys.add('ShiftRight')
  }

  return allowedKeys
}

export default App
