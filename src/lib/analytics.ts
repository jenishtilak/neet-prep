import { dateKey, shiftDateKey } from './dates'
import { chapterHeatmap, lastThirtyDays, streakStats } from './stats'
import type { BotanyBank, PhysicsBank, ProgressState } from './types'

export type DayPoint = {
  key: string
  questions: number
  minutes: number
  accuracy: number | null
  accuracyReady: boolean
}

export type ChapterRow = {
  id: string
  title: string
  attempted: number
  accuracy: number
  lastPractised: number | null
}

function dayStart(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day).getTime()
}

function attemptsOnDay(state: ProgressState, key: string) {
  const start = dayStart(key)
  const end = start + 24 * 60 * 60 * 1000
  return Object.values(state.attempts).filter((attempt) => attempt.at >= start && attempt.at < end)
}

export function dayAccuracy(state: ProgressState, key: string): { accuracy: number | null; ready: boolean } {
  const day = state.daily[key]
  if (day && typeof day.correct === 'number' && day.questions > 0) {
    return { accuracy: Math.round((day.correct / day.questions) * 100), ready: true }
  }
  if (day && day.questions > 0 && typeof day.correct !== 'number') {
    return { accuracy: null, ready: false }
  }
  const rows = attemptsOnDay(state, key)
  if (!rows.length) return { accuracy: null, ready: true }
  const correct = rows.filter((attempt) => attempt.correct).length
  return { accuracy: Math.round((correct / rows.length) * 100), ready: true }
}

export function lastDays(count: number) {
  const today = dateKey()
  return Array.from({ length: count }, (_, index) => shiftDateKey(today, index - (count - 1)))
}

export function trendPoints(state: ProgressState, count: number): DayPoint[] {
  return lastDays(count).map((key) => {
    const day = state.daily[key]
    const accuracy = dayAccuracy(state, key)
    return {
      key,
      questions: day?.questions ?? 0,
      minutes: day?.minutes ?? 0,
      accuracy: accuracy.accuracy,
      accuracyReady: accuracy.ready,
    }
  })
}

export function chapterRows(bank: BotanyBank, state: ProgressState): ChapterRow[] {
  return chapterHeatmap(bank, state)
    .map((row) => {
      const stamps = bank.chapters
        .find((chapter) => chapter.id === row.id)
        ?.questions.map((question) => state.attempts[question.id]?.at)
        .filter((value): value is number => typeof value === 'number')
      return {
        id: row.id,
        title: row.title,
        attempted: row.attempted,
        accuracy: row.accuracy,
        lastPractised: stamps?.length ? Math.max(...stamps) : null,
      }
    })
    .sort((a, b) => {
      if (a.attempted === 0 && b.attempted > 0) return 1
      if (b.attempted === 0 && a.attempted > 0) return -1
      return a.accuracy - b.accuracy || b.attempted - a.attempted
    })
}

export function notesViewed(bank: PhysicsBank, state: ProgressState) {
  const viewed = bank.chapters.reduce((sum, chapter) => sum + (state.notesRead[chapter.id]?.length ?? 0), 0)
  const total = bank.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)
  return { viewed, total }
}

export function mistakeStats(state: ProgressState, now = Date.now()) {
  const open = Object.values(state.mistakes).filter((mistake) => !mistake.cleared)
  const due = open.filter((mistake) => mistake.nextReviewAt <= now)
  return {
    open: open.length,
    due1: due.filter((mistake) => mistake.intervalDays === 1).length,
    due3: due.filter((mistake) => mistake.intervalDays === 3).length,
    due7: due.filter((mistake) => mistake.intervalDays === 7).length,
    recent: [...open].sort((a, b) => b.lastWrongAt - a.lastWrongAt).slice(0, 10),
  }
}

export function lastActiveAt(state: ProgressState, updatedAt?: number | null) {
  const stamps = [
    state.lastActiveAt,
    updatedAt ?? undefined,
    ...Object.values(state.attempts).map((attempt) => attempt.at),
    ...Object.values(state.mistakes).map((mistake) => mistake.lastWrongAt),
    ...state.mockHistory.map((mock) => mock.at),
    ...(state.sessions ?? []).map((session) => session.lastAt),
  ].filter((value): value is number => typeof value === 'number' && value > 0)
  return stamps.length ? Math.max(...stamps) : null
}

export function todaySummary(state: ProgressState) {
  const key = dateKey()
  const day = state.daily[key]
  const attempts = Object.values(state.attempts)
  const accuracy = dayAccuracy(state, key)
  const sprint = state.sprint?.date === key ? state.sprint : null
  return {
    questions: day?.questions ?? attemptsOnDay(state, key).length,
    accuracy: accuracy.accuracy,
    accuracyReady: accuracy.ready,
    minutes: day?.minutes ?? 0,
    minutesReady: Boolean(day) || Object.keys(state.daily).length === 0,
    sprintDone: Boolean(sprint?.completed),
    sprintScore: sprint?.completed ? sprint.score : null,
    sprintStarted: Boolean(sprint),
    attemptedTotal: attempts.length,
  }
}

export function analyticsModel(
  state: ProgressState,
  banks: { botany: BotanyBank; physics: PhysicsBank; ecology: PhysicsBank },
  updatedAt?: number | null,
) {
  const today = todaySummary(state)
  const streak = streakStats(state)
  const trend7 = trendPoints(state, 7)
  const trend30 = trendPoints(state, 30)
  const accuracyCollecting = [...trend7, ...trend30].some((point) => point.questions > 0 && !point.accuracyReady)
  return {
    today,
    streak,
    calendar: lastThirtyDays().map((key) => ({
      key,
      questions: state.daily[key]?.questions ?? 0,
      met: (state.daily[key]?.questions ?? 0) >= state.goal,
    })),
    trend7,
    trend30,
    accuracyCollecting,
    chapters: chapterRows(banks.botany, state),
    mistakes: mistakeStats(state),
    lastActiveAt: lastActiveAt(state, updatedAt),
    sessions: state.sessions ?? [],
    sessionsReady: Array.isArray(state.sessions),
    subjects: {
      botanyAttempted: Object.keys(state.attempts).length,
      botanyTotal: banks.botany.chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0),
      physics: notesViewed(banks.physics, state),
      ecology: notesViewed(banks.ecology, state),
    },
  }
}

export function formatWhen(value: number | null) {
  if (!value) return 'No activity yet'
  return new Date(value).toLocaleString()
}
