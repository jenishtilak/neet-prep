import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadBotany } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { BotanyBank } from '../lib/types'

export function MistakesPage() {
  const { state } = useProgress()
  const [bank, setBank] = useState<BotanyBank | null>(null)

  useEffect(() => {
    loadBotany().then(setBank)
  }, [])

  if (!bank) return <p className="text-muted">Loading mistake notebook…</p>

  const questions = new Map(
    bank.chapters.flatMap((chapter) =>
      chapter.questions.map((question) => [question.id, { ...question, chapterTitle: chapter.title }] as const),
    ),
  )
  const open = Object.values(state.mistakes)
    .filter((mistake) => !mistake.cleared)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
  const due = open.filter((mistake) => mistake.nextReviewAt <= Date.now())

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">Retention</p>
        <h1 className="font-serif text-4xl">Mistake notebook</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Every wrong answer is saved here. Reviews come back after 1, 3 and 7 days. A miss resets the gap to 1 day.
          Three correct reviews clear the question.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Link to="/review?mode=due" className="neet-tap inline-flex items-center rounded-full bg-leaf px-4 py-2 text-paper">
          Due for review · {due.length}
        </Link>
        <Link to="/review?mode=all" className="neet-tap inline-flex items-center rounded-full border border-line bg-card px-4 py-2">
          Retry mistakes · {open.length}
        </Link>
      </div>
      {open.length === 0 && <p className="text-muted">No open mistakes. Wrong answers from practice and mocks will appear here.</p>}
      <div className="space-y-3">
        {open.map((mistake) => {
          const question = questions.get(mistake.questionId)
          const dueNow = mistake.nextReviewAt <= Date.now()
          return (
            <article key={mistake.questionId} className="rounded-2xl border border-line bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted">{question?.chapterTitle ?? mistake.chapterId}</p>
              <p className="mt-1">
                Q{question?.number ?? ''}. {question?.stem ?? mistake.questionId}
              </p>
              <p className="mt-2 text-sm text-muted">
                Missed {new Date(mistake.lastWrongAt).toLocaleString()} · next review{' '}
                {dueNow ? 'due now' : new Date(mistake.nextReviewAt).toLocaleString()} · interval {mistake.intervalDays} day
                {mistake.intervalDays === 1 ? '' : 's'}
              </p>
            </article>
          )
        })}
      </div>
    </div>
  )
}
