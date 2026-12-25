import { dateKey, shiftDateKey } from './dates'
import type { BotanyBank, ProgressState } from './types'

export type ChapterHeat = {
  id: string
  title: string
  number: number
  attempted: number
  correct: number
  accuracy: number
  avgTimeSec: number
  negative: number
}

export function chapterHeatmap(bank: BotanyBank, state: ProgressState): ChapterHeat[] {
  return bank.chapters.map((chapter) => {
    const rows = chapter.questions
      .map((question) => state.attempts[question.id])
      .filter((attempt) => attempt != null)
    const correct = rows.filter((attempt) => attempt.correct).length
    const timed = rows.filter((attempt) => (attempt.timeMs ?? 0) > 0)
    const avgTimeSec = timed.length
      ? Math.round(timed.reduce((sum, attempt) => sum + (attempt.timeMs ?? 0), 0) / timed.length / 100) / 10
      : 0
    return {
      id: chapter.id,
      title: chapter.title,
      number: chapter.number,
      attempted: rows.length,
      correct,
      accuracy: rows.length ? Math.round((correct / rows.length) * 100) : 0,
      avgTimeSec,
      negative: rows.length - correct,
    }
  })
}

export function weakestChapters(rows: ChapterHeat[], count = 3) {
  return rows
    .filter((row) => row.attempted > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.negative - a.negative)
    .slice(0, count)
}

export function dayMetGoal(state: ProgressState, key: string) {
  return (state.daily[key]?.questions ?? 0) >= state.goal
}

export function streakStats(state: ProgressState) {
  const today = dateKey()
  let current = 0
  let cursor = dayMetGoal(state, today) ? today : shiftDateKey(today, -1)
  while (dayMetGoal(state, cursor)) {
    current += 1
    cursor = shiftDateKey(cursor, -1)
  }
  const keys = Object.keys(state.daily).sort()
  let longest = 0
  let run = 0
  let previous = ''
  for (const key of keys) {
    if (!dayMetGoal(state, key)) {
      run = 0
      previous = key
      continue
    }
    run = previous && shiftDateKey(previous, 1) === key ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = key
  }
  return { current, longest: Math.max(longest, current) }
}

export function lastThirtyDays() {
  const today = dateKey()
  return Array.from({ length: 30 }, (_, index) => shiftDateKey(today, index - 29))
}
