import { useEffect, useState } from 'react'
import { StudentAnalytics } from '../components/StudentAnalytics'
import { loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { dateKey, shiftDateKey } from '../lib/dates'
import { emptyProgress } from '../lib/storage'
import type { BotanyBank, PhysicsBank, ProgressState } from '../lib/types'

function mockProgress(botany: BotanyBank): ProgressState {
  const state = emptyProgress()
  const today = dateKey()
  for (let offset = 0; offset < 30; offset += 1) {
    const key = shiftDateKey(today, -offset)
    const questions = offset === 4 ? 0 : 22 + (offset % 6)
    const correct = questions ? Math.min(questions, Math.round(questions * (0.45 + (offset % 4) * 0.1))) : 0
    state.daily[key] = {
      questions,
      minutes: questions ? 25 + offset : 0,
      notes: offset % 3,
      flashcards: offset % 4,
      correct,
    }
  }
  // One older day without accuracy, so the collecting-data path is visible.
  const stale = shiftDateKey(today, -8)
  if (state.daily[stale]) delete state.daily[stale].correct

  botany.chapters.forEach((chapter, chapterIndex) => {
    chapter.questions.slice(0, 6).forEach((question, questionIndex) => {
      const correct = (chapterIndex + questionIndex) % (2 + (chapterIndex % 3)) !== 0
      state.attempts[question.id] = {
        chosen: correct ? question.answer : 'A',
        correct,
        at: Date.now() - (chapterIndex + 1) * 36e5 - questionIndex * 6e5,
        chapterId: chapter.id,
        source: 'practice',
      }
      if (!correct) {
        state.mistakes[question.id] = {
          questionId: question.id,
          chapterId: chapter.id,
          firstWrongAt: Date.now() - 864e5,
          lastWrongAt: Date.now() - questionIndex * 36e5,
          nextReviewAt: Date.now() - 1000,
          intervalDays: questionIndex % 3 === 0 ? 1 : questionIndex % 3 === 1 ? 3 : 7,
          stage: 0,
          cleared: false,
        }
      }
    })
  })
  state.notesRead['current-electricity'] = [1, 2, 3, 4]
  state.notesRead['population-growth'] = [1, 2]
  state.sprint = {
    date: today,
    questionIds: [],
    answers: {},
    completed: true,
    score: 52,
    correct: 14,
    incorrect: 4,
    unattempted: 2,
  }
  state.lastActiveAt = Date.now() - 12 * 60 * 1000
  state.sessions = Array.from({ length: 10 }, (_, index) => ({
    id: `session-${index}`,
    startedAt: Date.now() - (index + 1) * 8 * 36e5,
    lastAt: Date.now() - index * 8 * 36e5,
    questions: 6 + index,
    minutes: 15 + index,
  }))
  return state
}

export function AdminPreview() {
  const [banks, setBanks] = useState<{ botany: BotanyBank; physics: PhysicsBank; ecology: PhysicsBank } | null>(null)
  const [state, setState] = useState<ProgressState | null>(null)

  useEffect(() => {
    Promise.all([loadBotany(), loadPhysics(), loadEcology()]).then(([botany, physics, ecology]) => {
      setBanks({ botany, physics, ecology })
      setState(mockProgress(botany))
    })
  }, [])

  if (!banks || !state) return <p className="p-6 text-muted">Loading preview…</p>
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <StudentAnalytics
        state={state}
        botany={banks.botany}
        physics={banks.physics}
        ecology={banks.ecology}
        studentName="Student"
        updatedAt={state.lastActiveAt}
      />
    </main>
  )
}
