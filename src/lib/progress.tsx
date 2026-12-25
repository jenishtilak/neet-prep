import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  addMockResult,
  loadProgress,
  markNotePage,
  recordAttempt,
  resetProgress,
  saveProgress,
  toggleBookmark,
  toggleFlashKnown,
} from './storage'
import type { Choice, MockResult, ProgressState } from './types'

type ProgressApi = {
  state: ProgressState
  bookmark: (id: string) => void
  attempt: (id: string, chosen: Choice, correct: boolean) => void
  readPage: (chapterId: string, page: number) => void
  knowFlash: (id: string) => void
  saveMock: (result: MockResult) => void
  reset: () => void
}

const ProgressContext = createContext<ProgressApi | null>(null)

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(() => loadProgress())

  const api = useMemo<ProgressApi>(() => {
    const commit = (next: ProgressState) => {
      saveProgress(next)
      setState(next)
    }
    return {
      state,
      bookmark: (id) => commit(toggleBookmark(state, id)),
      attempt: (id, chosen, correct) => commit(recordAttempt(state, id, chosen, correct)),
      readPage: (chapterId, page) => commit(markNotePage(state, chapterId, page)),
      knowFlash: (id) => commit(toggleFlashKnown(state, id)),
      saveMock: (result) => commit(addMockResult(state, result)),
      reset: () => setState(resetProgress()),
    }
  }, [state])

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const value = useContext(ProgressContext)
  if (!value) throw new Error('ProgressProvider missing')
  return value
}
