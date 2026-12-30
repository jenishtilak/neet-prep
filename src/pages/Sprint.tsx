import { useEffect, useMemo, useRef, useState } from 'react'
import { LETTERS, loadBotany } from '../lib/data'
import { buzz, useArrowKeys, useSwipe } from '../lib/touch'
import { dateKey } from '../lib/dates'
import { useProgress } from '../lib/progress'
import type { BotanyQuestion, Choice } from '../lib/types'

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5)
}

export function SprintPage() {
  const { state, attempt, storeSprint } = useProgress()
  const [bankQuestions, setBankQuestions] = useState<(BotanyQuestion & { chapterId: string })[]>([])
  const [index, setIndex] = useState(0)
  const started = useRef(Date.now())
  const sprintStarted = useRef(Date.now())
  const [elapsed, setElapsed] = useState(0)
  const today = dateKey()
  const sprint = state.sprint?.date === today ? state.sprint : null

  useEffect(() => {
    loadBotany().then((bank) => {
      setBankQuestions(
        bank.chapters.flatMap((chapter) =>
          chapter.questions.map((question) => ({ ...question, chapterId: chapter.id })),
        ),
      )
    })
  }, [])

  const byId = useMemo(() => new Map(bankQuestions.map((question) => [question.id, question])), [bankQuestions])

  function start() {
    const dueIds = Object.values(state.mistakes)
      .filter((mistake) => !mistake.cleared && mistake.nextReviewAt <= Date.now())
      .map((mistake) => mistake.questionId)
    const fresh = bankQuestions.filter((question) => !state.attempts[question.id]).map((question) => question.id)
    const rest = bankQuestions.map((question) => question.id)
    const picked: string[] = []
    for (const id of [...dueIds, ...shuffle(fresh), ...shuffle(rest)]) {
      if (!picked.includes(id)) picked.push(id)
      if (picked.length === 20) break
    }
    storeSprint({
      date: today,
      questionIds: picked,
      answers: {},
      completed: false,
      score: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 20,
    })
    setIndex(0)
    started.current = Date.now()
    sprintStarted.current = Date.now()
    setElapsed(0)
  }

  useEffect(() => {
    if (!sprint || sprint.completed) return
    const tick = window.setInterval(() => setElapsed(Math.floor((Date.now() - sprintStarted.current) / 1000)), 1000)
    return () => window.clearInterval(tick)
  }, [sprint])

  const sprintLength = sprint?.questionIds.length ?? 0
  const swipeRef = useSwipe(
    () => setIndex((current) => Math.min(current + 1, Math.max(sprintLength - 1, 0))),
    () => setIndex((current) => Math.max(current - 1, 0)),
    Boolean(sprint && !sprint.completed),
  )
  useArrowKeys(
    () => setIndex((current) => Math.max(current - 1, 0)),
    () => setIndex((current) => Math.min(current + 1, Math.max(sprintLength - 1, 0))),
    Boolean(sprint && !sprint.completed),
  )

  if (!bankQuestions.length) return <p className="text-muted">Preparing today’s sprint…</p>

  if (!sprint) {
    return (
      <div className="space-y-4">
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">15-minute sprint</p>
        <h1 className="font-serif text-4xl">Today’s 20 questions</h1>
        <p className="max-w-2xl text-muted">
          One tap builds a 20-question set. Due mistakes come first, then questions you have not tried yet.
        </p>
        <button onClick={start} className="neet-tap rounded-full bg-leaf px-5 py-2.5 text-paper">
          Start today’s sprint
        </button>
      </div>
    )
  }

  const paper = sprint.questionIds.map((id) => byId.get(id)).filter((question) => question != null)
  const question = paper[index]

  function choose(letter: Choice) {
    if (!question || !sprint || sprint.answers[question.id] || sprint.completed) return
    const answers = { ...sprint.answers, [question.id]: letter }
    attempt(question.id, letter, letter === question.answer, {
      chapterId: question.chapterId,
      timeMs: Date.now() - started.current,
      source: 'sprint',
    })
    storeSprint({ ...sprint, answers })
    buzz(letter === question.answer ? 12 : [16, 30, 16])
  }

  function finish() {
    if (!sprint) return
    let correct = 0
    let incorrect = 0
    let unattempted = 0
    for (const item of paper) {
      const chosen = sprint.answers[item.id]
      if (!chosen) unattempted += 1
      else if (chosen === item.answer) correct += 1
      else incorrect += 1
    }
    storeSprint({
      ...sprint,
      completed: true,
      correct,
      incorrect,
      unattempted,
      score: correct * 4 - incorrect,
    })
  }

  if (sprint.completed) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-4xl">Sprint complete</h1>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Score label="NEET marks" value={`${sprint.score} / ${paper.length * 4}`} />
          <Score label="Correct +4" value={String(sprint.correct)} />
          <Score label="Incorrect −1" value={String(sprint.incorrect)} />
          <Score label="Unattempted 0" value={String(sprint.unattempted)} />
        </div>
        <p className="text-muted">Today’s sprint is saved. Come back tomorrow for a new set.</p>
      </div>
    )
  }

  if (!question) return null
  const chosen = sprint.answers[question.id]
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.16em] text-saffron">Today’s sprint</p>
          <h1 className="font-serif text-3xl">
            Question {index + 1} of {paper.length}
          </h1>
        </div>
        <div className="text-right">
          <p className="font-semibold tabular-nums" aria-live="polite">
            {minutes}:{seconds}
          </p>
          <button onClick={finish} className="mt-1 min-h-11 rounded-full bg-saffron px-4 py-2 text-paper">
            Finish
          </button>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full bg-leaf" style={{ width: `${((index + 1) / paper.length) * 100}%` }} />
      </div>
      <article ref={swipeRef} className="neet-slide neet-swipe rounded-[1.6rem] border border-line bg-card p-5">
        <p className="text-lg">{question.stem}</p>
        {question.figure && (
          <img src={question.figure} alt="" loading="lazy" className="mt-4 max-h-80 w-full rounded-2xl border border-line object-contain" />
        )}
        <div className="mt-4 grid gap-2">
          {question.options.map((option, optionIndex) => {
            const letter = LETTERS[optionIndex]
            const on = chosen === letter
            return (
              <button
                key={letter}
                onClick={() => choose(letter)}
                className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-base ${
                  chosen && letter === question.answer
                    ? 'border-leaf bg-leaf/10'
                    : chosen && on
                      ? 'border-clay bg-clay/10'
                      : 'border-line bg-paper'
                }`}
              >
                <span className="mr-2 font-semibold">{letter}.</span>
                {option}
              </button>
            )
          })}
        </div>
      </article>
      <div className="flex justify-between">
        <button
          disabled={index === 0}
          onClick={() => {
            setIndex(index - 1)
            started.current = Date.now()
          }}
          className="min-h-11 rounded-full border border-line px-5 py-2 disabled:opacity-40"
        >
          Previous
        </button>
        {index < paper.length - 1 ? (
          <button
            onClick={() => {
              setIndex(index + 1)
              started.current = Date.now()
            }}
            className="min-h-11 rounded-full bg-leaf px-5 py-2 text-paper"
          >
            Next
          </button>
        ) : (
          <button onClick={finish} className="min-h-11 rounded-full bg-saffron px-5 py-2 text-paper">
            See score
          </button>
        )}
      </div>
    </div>
  )
}

function Score({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-serif text-3xl">{value}</p>
    </div>
  )
}
