import { addDays, dateKey } from './dates'
import type { Choice, DayActivity, Mistake, MockResult, ProgressState, SprintState, StudySession } from './types'

const KEY = 'neet-prep-progress-v1'

let progressOwner = ''

export function setProgressOwner(owner: string) {
  progressOwner = owner
}

function progressKey() {
  return progressOwner ? `${KEY}:${progressOwner}` : KEY
}

export const emptyProgress = (): ProgressState => ({
  bookmarks: [],
  attempts: {},
  notesRead: {},
  flashKnown: [],
  mockHistory: [],
  mistakes: {},
  daily: {},
  goal: 20,
  sprint: null,
})

function emptyDay(): DayActivity {
  return { questions: 0, minutes: 0, notes: 0, flashcards: 0 }
}

export function normalizeProgress(parsed: Partial<ProgressState> | null | undefined): ProgressState {
  const base = emptyProgress()
  if (!parsed) return base
  return {
    bookmarks: parsed.bookmarks ?? [],
    attempts: parsed.attempts ?? {},
    notesRead: parsed.notesRead ?? {},
    flashKnown: parsed.flashKnown ?? [],
    mockHistory: parsed.mockHistory ?? [],
    mistakes: parsed.mistakes ?? {},
    daily: parsed.daily ?? {},
    goal: parsed.goal && parsed.goal > 0 ? parsed.goal : 20,
    sprint: parsed.sprint ?? null,
    lastActiveAt: typeof parsed.lastActiveAt === 'number' ? parsed.lastActiveAt : undefined,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions.filter(isSession).slice(0, 10) : undefined,
  }
}

function isSession(value: unknown): value is StudySession {
  if (!value || typeof value !== 'object') return false
  const session = value as StudySession
  return (
    typeof session.id === 'string' &&
    typeof session.startedAt === 'number' &&
    typeof session.lastAt === 'number' &&
    typeof session.questions === 'number' &&
    typeof session.minutes === 'number'
  )
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(progressKey())
    if (!raw) return emptyProgress()
    return normalizeProgress(JSON.parse(raw) as Partial<ProgressState>)
  } catch {
    return emptyProgress()
  }
}

export function saveProgress(state: ProgressState) {
  localStorage.setItem(progressKey(), JSON.stringify(state))
}

function bumpDay(state: ProgressState, patch: Partial<DayActivity>): ProgressState {
  const key = dateKey()
  const current = state.daily[key] ?? emptyDay()
  return {
    ...state,
    daily: {
      ...state.daily,
      [key]: {
        questions: current.questions + (patch.questions ?? 0),
        minutes: current.minutes + (patch.minutes ?? 0),
        notes: current.notes + (patch.notes ?? 0),
        flashcards: current.flashcards + (patch.flashcards ?? 0),
        ...(typeof current.correct === 'number' || typeof patch.correct === 'number'
          ? { correct: (current.correct ?? 0) + (patch.correct ?? 0) }
          : {}),
      },
    },
    lastActiveAt: Date.now(),
  }
}

const SESSION_GAP_MS = 30 * 60 * 1000

export function touchSession(
  state: ProgressState,
  patch: { questions?: number; minutes?: number } = {},
  now = Date.now(),
): ProgressState {
  const sessions = [...(state.sessions ?? [])]
  const current = sessions[0]
  const resume = current && now - current.lastAt <= SESSION_GAP_MS
  const nextSession: StudySession = resume
    ? {
        ...current,
        lastAt: now,
        questions: current.questions + (patch.questions ?? 0),
        minutes: current.minutes + (patch.minutes ?? 0),
      }
    : {
        id: `session-${now}`,
        startedAt: now,
        lastAt: now,
        questions: patch.questions ?? 0,
        minutes: patch.minutes ?? 0,
      }
  const rest = resume ? sessions.slice(1) : sessions
  return {
    ...state,
    lastActiveAt: now,
    sessions: [nextSession, ...rest].slice(0, 10),
  }
}

export function toggleBookmark(state: ProgressState, id: string): ProgressState {
  const has = state.bookmarks.includes(id)
  return {
    ...state,
    bookmarks: has ? state.bookmarks.filter((item) => item !== id) : [...state.bookmarks, id],
  }
}

function scheduleMistake(existing: Mistake | undefined, questionId: string, chapterId: string, correct: boolean): Mistake | null {
  const now = Date.now()
  if (!correct) {
    return {
      questionId,
      chapterId,
      firstWrongAt: existing?.firstWrongAt ?? now,
      lastWrongAt: now,
      nextReviewAt: addDays(1),
      intervalDays: 1,
      stage: 0,
      cleared: false,
    }
  }
  if (!existing || existing.cleared) return existing ?? null
  if (existing.stage === 0) {
    return { ...existing, stage: 1, intervalDays: 3, nextReviewAt: addDays(3), cleared: false }
  }
  if (existing.stage === 1) {
    return { ...existing, stage: 2, intervalDays: 7, nextReviewAt: addDays(7), cleared: false }
  }
  return { ...existing, cleared: true, nextReviewAt: now }
}

export function recordAttempt(
  state: ProgressState,
  id: string,
  chosen: Choice,
  correct: boolean,
  meta?: { chapterId?: string; timeMs?: number; source?: AttemptSource },
): ProgressState {
  const prepared = backfillTodayAccuracy(state)
  const chapterId = meta?.chapterId ?? prepared.attempts[id]?.chapterId ?? id.replace(/-\d+$/, '')
  const nextMistake = scheduleMistake(prepared.mistakes[id], id, chapterId, correct)
  const mistakes = { ...prepared.mistakes }
  if (nextMistake) mistakes[id] = nextMistake
  const withAttempt: ProgressState = {
    ...prepared,
    attempts: {
      ...prepared.attempts,
      [id]: {
        chosen,
        correct,
        at: Date.now(),
        chapterId,
        timeMs: meta?.timeMs,
        source: meta?.source ?? 'practice',
      },
    },
    mistakes,
  }
  return touchSession(bumpDay(withAttempt, { questions: 1, correct: correct ? 1 : 0 }), { questions: 1 })
}

function backfillTodayAccuracy(state: ProgressState): ProgressState {
  const key = dateKey()
  const day = state.daily[key]
  if (!day || typeof day.correct === 'number') return state
  const correct = Object.values(state.attempts).filter(
    (attempt) => attempt.correct && dateKey(new Date(attempt.at)) === key,
  ).length
  return {
    ...state,
    daily: { ...state.daily, [key]: { ...day, correct } },
  }
}

type AttemptSource = NonNullable<ProgressState['attempts'][string]['source']>

export function markNotePage(state: ProgressState, chapterId: string, page: number): ProgressState {
  const current = new Set(state.notesRead[chapterId] ?? [])
  const already = current.has(page)
  current.add(page)
  const next = {
    ...state,
    notesRead: { ...state.notesRead, [chapterId]: [...current].sort((a, b) => a - b) },
  }
  return already ? touchSession(next) : touchSession(bumpDay(next, { notes: 1 }))
}

export function toggleFlashKnown(state: ProgressState, id: string): ProgressState {
  const has = state.flashKnown.includes(id)
  return {
    ...state,
    flashKnown: has ? state.flashKnown.filter((item) => item !== id) : [...state.flashKnown, id],
  }
}

export function noteFlashcard(state: ProgressState): ProgressState {
  return touchSession(bumpDay(state, { flashcards: 1 }))
}

export function addStudyMinute(state: ProgressState): ProgressState {
  return touchSession(bumpDay(state, { minutes: 1 }), { minutes: 1 })
}

export function setGoal(state: ProgressState, goal: number): ProgressState {
  return { ...state, goal: Math.max(1, Math.min(200, Math.round(goal))) }
}

export function saveSprint(state: ProgressState, sprint: SprintState): ProgressState {
  return { ...state, sprint }
}

export function addMockResult(state: ProgressState, result: MockResult): ProgressState {
  return {
    ...state,
    mockHistory: [result, ...state.mockHistory].slice(0, 20),
  }
}

export function resetProgress(): ProgressState {
  const next = emptyProgress()
  saveProgress(next)
  return next
}
