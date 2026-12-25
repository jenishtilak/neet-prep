import type { Choice, MockResult, ProgressState } from './types'

const KEY = 'neet-prep-progress-v1'

const empty = (): ProgressState => ({
  bookmarks: [],
  attempts: {},
  notesRead: {},
  flashKnown: [],
  mockHistory: [],
})

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<ProgressState>
    return {
      bookmarks: parsed.bookmarks ?? [],
      attempts: parsed.attempts ?? {},
      notesRead: parsed.notesRead ?? {},
      flashKnown: parsed.flashKnown ?? [],
      mockHistory: parsed.mockHistory ?? [],
    }
  } catch {
    return empty()
  }
}

export function saveProgress(state: ProgressState) {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function toggleBookmark(state: ProgressState, id: string): ProgressState {
  const has = state.bookmarks.includes(id)
  return {
    ...state,
    bookmarks: has ? state.bookmarks.filter((item) => item !== id) : [...state.bookmarks, id],
  }
}

export function recordAttempt(
  state: ProgressState,
  id: string,
  chosen: Choice,
  correct: boolean,
): ProgressState {
  return {
    ...state,
    attempts: {
      ...state.attempts,
      [id]: { chosen, correct, at: Date.now() },
    },
  }
}

export function markNotePage(state: ProgressState, chapterId: string, page: number): ProgressState {
  const current = new Set(state.notesRead[chapterId] ?? [])
  current.add(page)
  return {
    ...state,
    notesRead: { ...state.notesRead, [chapterId]: [...current].sort((a, b) => a - b) },
  }
}

export function toggleFlashKnown(state: ProgressState, id: string): ProgressState {
  const has = state.flashKnown.includes(id)
  return {
    ...state,
    flashKnown: has ? state.flashKnown.filter((item) => item !== id) : [...state.flashKnown, id],
  }
}

export function addMockResult(state: ProgressState, result: MockResult): ProgressState {
  return {
    ...state,
    mockHistory: [result, ...state.mockHistory].slice(0, 20),
  }
}

export function resetProgress(): ProgressState {
  const next = empty()
  saveProgress(next)
  return next
}
