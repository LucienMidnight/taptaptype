import type { CharacterState, TypingMetrics } from './types'

export type TypingEvent =
  | { type: 'accepted'; expected: string; received: string }
  | { type: 'mistake'; expected: string; received: string }
  | { type: 'completed'; expected: string; received: string }
  | { type: 'backspace' }
  | { type: 'ignored' }

export interface TypingResult {
  event: TypingEvent
  input: string
  metrics: TypingMetrics
}

export function createTypingMetrics(): TypingMetrics {
  return {
    acceptedKeys: 0,
    mistakes: 0,
    completedPrompts: 0,
    startedAt: null,
    elapsedMs: 0,
    accuracy: 100,
    wpm: 0,
  }
}

export function getCharacterStates(target: string, input: string): CharacterState[] {
  return Array.from(target).map((char, index) => {
    const status =
      index < input.length ? 'done' : index === input.length ? 'current' : 'waiting'

    return {
      id: `${index}-${char}`,
      char,
      label: char === ' ' ? 'space' : char,
      status,
    }
  })
}

export function processTypingKey(
  target: string,
  input: string,
  metrics: TypingMetrics,
  key: string,
  now: number,
): TypingResult {
  if (key === 'Backspace') {
    return {
      event: { type: 'backspace' },
      input: input.slice(0, -1),
      metrics: recalculateMetrics(metrics, now),
    }
  }

  if (key.length !== 1 || input.length >= target.length) {
    return {
      event: { type: 'ignored' },
      input,
      metrics: recalculateMetrics(metrics, now),
    }
  }

  const expected = target[input.length]
  const startedAt = metrics.startedAt ?? now

  if (key !== expected) {
    return {
      event: { type: 'mistake', expected, received: key },
      input,
      metrics: recalculateMetrics(
        {
          ...metrics,
          mistakes: metrics.mistakes + 1,
          startedAt,
        },
        now,
      ),
    }
  }

  const nextInput = input + key
  const completed = nextInput.length === target.length

  return {
    event: completed
      ? { type: 'completed', expected, received: key }
      : { type: 'accepted', expected, received: key },
    input: nextInput,
    metrics: recalculateMetrics(
      {
        ...metrics,
        acceptedKeys: metrics.acceptedKeys + 1,
        completedPrompts: completed
          ? metrics.completedPrompts + 1
          : metrics.completedPrompts,
        startedAt,
      },
      now,
    ),
  }
}

function recalculateMetrics(metrics: TypingMetrics, now: number): TypingMetrics {
  if (metrics.startedAt === null) {
    return metrics
  }

  const elapsedMs = Math.max(now - metrics.startedAt, 1)
  const attempts = metrics.acceptedKeys + metrics.mistakes
  const accuracy = attempts === 0 ? 100 : (metrics.acceptedKeys / attempts) * 100
  const minutes = elapsedMs / 60000
  const wpm = minutes <= 0 ? 0 : metrics.acceptedKeys / 5 / minutes

  return {
    ...metrics,
    elapsedMs,
    accuracy,
    wpm,
  }
}
