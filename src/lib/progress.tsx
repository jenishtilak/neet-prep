import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  addMockResult,
  addStudyMinute,
  loadProgress,
  markNotePage,
  normalizeProgress,
  noteFlashcard,
  recordAttempt,
  resetProgress,
  saveProgress,
  saveSprint,
  setGoal,
  toggleBookmark,
  toggleFlashKnown,
  touchSession,
} from './storage'
import { staticOnly, studyBuddyAuth } from './assets'
import { loadNeetProgress, NEET_SESSION_KEY, saveNeetProgress } from './studyBuddy'
import type { Choice, MockResult, ProgressState, SprintState } from './types'

type SyncStatus = 'loading' | 'saved' | 'saving' | 'offline'

type ProgressApi = {
  state: ProgressState
  syncStatus: SyncStatus
  viewerName: string
  simulated: boolean
  bookmark: (id: string) => void
  attempt: (
    id: string,
    chosen: Choice,
    correct: boolean,
    meta?: { chapterId?: string; timeMs?: number; source?: 'practice' | 'mock' | 'sprint' | 'review' },
  ) => void
  readPage: (chapterId: string, page: number) => void
  knowFlash: (id: string) => void
  reviewFlash: () => void
  saveMock: (result: MockResult) => void
  setDailyGoal: (goal: number) => void
  storeSprint: (sprint: SprintState) => void
  reset: () => void
  signOut?: () => void
}

const ProgressContext = createContext<ProgressApi | null>(null)

export function ProgressProvider({
  children,
  viewerName: initialViewerName = '',
  onSignOut,
}: {
  children: ReactNode
  viewerName?: string
  onSignOut?: () => void
}) {
  const [state, setState] = useState<ProgressState>(() => loadProgress())
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading')
  const [viewerName, setViewerName] = useState(initialViewerName)
  const [simulated, setSimulated] = useState(false)
  const ready = useRef(false)
  const timer = useRef<number | null>(null)
  const latest = useRef(state)

  useEffect(() => {
    latest.current = state
  }, [state])

  useEffect(() => {
    let cancelled = false
    if (studyBuddyAuth) {
      const dataId = sessionStorage.getItem(NEET_SESSION_KEY)
      let owner = ''
      try {
        owner = dataId ? (JSON.parse(dataId) as { dataId?: string }).dataId ?? '' : ''
      } catch {
        owner = ''
      }
      if (!owner) {
        ready.current = true
        setSyncStatus('offline')
        return
      }
      loadNeetProgress(owner)
        .then((remote) => {
          if (cancelled) return
          if (remote) {
            saveProgress(remote)
            setState(remote)
          } else {
            void saveNeetProgress(owner, loadProgress())
              .then(() => {
                if (!cancelled) setSyncStatus('saved')
              })
              .catch(() => {
                if (!cancelled) setSyncStatus('offline')
              })
          }
          ready.current = true
          if (remote) setSyncStatus('saved')
          setState((current) => {
            const next = touchSession(current)
            latest.current = next
            saveProgress(next)
            sync(next)
            return next
          })
        })
        .catch(() => {
          if (cancelled) return
          ready.current = true
          setSyncStatus('offline')
        })
      return () => {
        cancelled = true
      }
    }
    if (staticOnly) {
      ready.current = true
      setSyncStatus('offline')
      setState((current) => {
        const next = touchSession(current)
        latest.current = next
        saveProgress(next)
        return next
      })
      return
    }
    fetch('/api/progress')
      .then(async (response) => {
        const type = response.headers.get('content-type') ?? ''
        if (!response.ok || !type.includes('application/json')) throw new Error('sync unavailable')
        return response.json() as Promise<{
          state: Partial<ProgressState> | null
          viewerName?: string
          simulated?: boolean
        }>
      })
      .then((payload) => {
        if (cancelled) return
        setViewerName(payload.viewerName ?? '')
        setSimulated(Boolean(payload.simulated))
        if (payload.state) {
          const remote = normalizeProgress(payload.state)
          saveProgress(remote)
          setState(remote)
        } else {
          const local = loadProgress()
          void fetch('/api/progress', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ state: local }),
          })
        }
        ready.current = true
        setSyncStatus('saved')
        setState((current) => {
          const next = touchSession(current)
          latest.current = next
          saveProgress(next)
          sync(next)
          return next
        })
      })
      .catch(() => {
        if (cancelled) return
        ready.current = true
        setSyncStatus('offline')
        setState((current) => {
          const next = touchSession(current)
          latest.current = next
          saveProgress(next)
          return next
        })
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setState((current) => {
        const next = addStudyMinute(current)
        latest.current = next
        saveProgress(next)
        sync(next)
        return next
      })
    }, 60_000)
    return () => window.clearInterval(tick)
  }, [])

  const sync = (next: ProgressState) => {
    if (!ready.current) return
    if (studyBuddyAuth) {
      let owner = ''
      try {
        owner = (JSON.parse(sessionStorage.getItem(NEET_SESSION_KEY) || '{}') as { dataId?: string }).dataId ?? ''
      } catch {
        owner = ''
      }
      if (!owner) return
      setSyncStatus('saving')
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        void saveNeetProgress(owner, next)
          .then(() => setSyncStatus('saved'))
          .catch(() => setSyncStatus('offline'))
      }, 400)
      return
    }
    if (staticOnly) return
    setSyncStatus('saving')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void fetch('/api/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ state: next }),
      })
        .then((response) => {
          const type = response.headers.get('content-type') ?? ''
          setSyncStatus(response.ok && type.includes('application/json') ? 'saved' : 'offline')
        })
        .catch(() => setSyncStatus('offline'))
    }, 400)
  }

  const api = useMemo<ProgressApi>(() => {
    const commit = (update: (current: ProgressState) => ProgressState) => {
      setState((current) => {
        const next = update(current)
        latest.current = next
        saveProgress(next)
        sync(next)
        return next
      })
    }
    return {
      state,
      syncStatus,
      viewerName,
      simulated,
      bookmark: (id) => commit((current) => toggleBookmark(current, id)),
      attempt: (id, chosen, correct, meta) => commit((current) => recordAttempt(current, id, chosen, correct, meta)),
      readPage: (chapterId, page) => commit((current) => markNotePage(current, chapterId, page)),
      knowFlash: (id) => commit((current) => toggleFlashKnown(current, id)),
      reviewFlash: () => commit((current) => noteFlashcard(current)),
      saveMock: (result) => commit((current) => addMockResult(current, result)),
      setDailyGoal: (goal) => commit((current) => setGoal(current, goal)),
      storeSprint: (sprint) => commit((current) => saveSprint(current, sprint)),
      signOut: onSignOut,
      reset: () => {
        const next = resetProgress()
        latest.current = next
        setState(next)
        if (studyBuddyAuth) {
          sync(next)
          return
        }
        if (staticOnly) {
          setSyncStatus('offline')
          return
        }
        void fetch('/api/progress', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ state: next }),
        })
          .then((response) => {
            const type = response.headers.get('content-type') ?? ''
            setSyncStatus(response.ok && type.includes('application/json') ? 'saved' : 'offline')
          })
          .catch(() => setSyncStatus('offline'))
      },
    }
  }, [state, syncStatus, viewerName, simulated, onSignOut])

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const value = useContext(ProgressContext)
  if (!value) throw new Error('ProgressProvider missing')
  return value
}
