import { addDays, dateKey } from './dates'
import type { Choice, DayActivity, Mistake, MockResult, ProgressState, SprintState } from './types'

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
  }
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
      },
    },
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
  const chapterId = meta?.chapterId ?? state.attempts[id]?.chapterId ?? id.replace(/-\d+$/, '')
  const nextMistake = scheduleMistake(state.mistakes[id], id, chapterId, correct)
  const mistakes = { ...state.mistakes }
  if (nextMistake) mistakes[id] = nextMistake
  const withAttempt: ProgressState = {
    ...state,
    attempts: {
      ...state.attempts,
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
  return bumpDay(withAttempt, { questions: 1 })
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
  return already ? next : bumpDay(next, { notes: 1 })
}

export function toggleFlashKnown(state: ProgressState, id: string): ProgressState {
  const has = state.flashKnown.includes(id)
  return {
    ...state,
    flashKnown: has ? state.flashKnown.filter((item) => item !== id) : [...state.flashKnown, id],
  }
}

export function noteFlashcard(state: ProgressState): ProgressState {
  return bumpDay(state, { flashcards: 1 })
}

export function addStudyMinute(state: ProgressState): ProgressState {
  return bumpDay(state, { minutes: 1 })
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
