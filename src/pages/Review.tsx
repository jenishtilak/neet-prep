import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LETTERS, loadBotany } from '../lib/data'
import { buzz, useArrowKeys, useSwipe } from '../lib/touch'
import { useProgress } from '../lib/progress'
import type { BotanyQuestion, Choice } from '../lib/types'

export function ReviewPage() {
  const [params] = useSearchParams()
  const mode = params.get('mode') === 'all' ? 'all' : 'due'
  const { state, attempt } = useProgress()
  const [questions, setQuestions] = useState<(BotanyQuestion & { chapterId: string })[]>([])
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<Choice | null>(null)
  const started = useRef(Date.now())

  useEffect(() => {
    loadBotany().then((bank) => {
      const byId = new Map(
        bank.chapters.flatMap((chapter) =>
          chapter.questions.map((question) => [question.id, { ...question, chapterId: chapter.id }] as const),
        ),
      )
      const ids = Object.values(state.mistakes)
        .filter((mistake) => !mistake.cleared && (mode === 'all' || mistake.nextReviewAt <= Date.now()))
        .map((mistake) => mistake.questionId)
      setQuestions(ids.map((id) => byId.get(id)).filter((question) => question != null))
      setIndex(0)
      setChosen(null)
      started.current = Date.now()
    })
    // Load the review set once for this mode. Later answers should not reshuffle the queue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  const question = questions[index]
  const remaining = useMemo(() => questions.length, [questions.length])
  const swipeRef = useSwipe(
    () => {
      setIndex((current) => current + 1)
      setChosen(null)
      started.current = Date.now()
    },
    () => {
      setIndex((current) => Math.max(current - 1, 0))
      setChosen(null)
    },
    Boolean(question),
  )
  useArrowKeys(
    () => {
      setIndex((current) => Math.max(current - 1, 0))
      setChosen(null)
    },
    () => {
      setIndex((current) => current + 1)
      setChosen(null)
      started.current = Date.now()
    },
    Boolean(question),
  )

  if (!questions.length) {
    return (
      <div className="space-y-3">
        <h1 className="font-serif text-4xl">{mode === 'due' ? 'Due for review' : 'Retry mistakes'}</h1>
        <p className="text-muted">Nothing is waiting in this list right now.</p>
        <Link to="/mistakes" className="neet-tap inline-flex items-center text-leaf">
          Back to the notebook
        </Link>
      </div>
    )
  }

  if (!question) {
    return (
      <div className="space-y-3">
        <h1 className="font-serif text-4xl">Review complete</h1>
        <Link to="/mistakes" className="neet-tap inline-flex items-center text-leaf">
          Back to the notebook
        </Link>
      </div>
    )
  }

  function select(letter: Choice) {
    if (chosen) return
    setChosen(letter)
    attempt(question.id, letter, letter === question.answer, {
      chapterId: question.chapterId,
      timeMs: Date.now() - started.current,
      source: 'review',
    })
    buzz(letter === question.answer ? 12 : [16, 30, 16])
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p className="text-sm text-muted">
        {mode === 'due' ? 'Due for review' : 'Retry mistakes'} · {index + 1} of {remaining}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full bg-leaf" style={{ width: `${((index + 1) / remaining) * 100}%` }} />
      </div>
      <article ref={swipeRef} className="neet-slide neet-swipe rounded-[1.6rem] border border-line bg-card p-5">
        <p className="text-lg">{question.stem}</p>
        {question.figure && (
          <img src={question.figure} alt="" loading="lazy" className="mt-4 max-h-80 w-full rounded-2xl border border-line object-contain" />
        )}
        <div className="mt-4 grid gap-2">
          {question.options.map((option, optionIndex) => {
            const letter = LETTERS[optionIndex]
            const revealed = chosen != null
            let tone = 'border-line bg-paper'
            if (revealed && letter === question.answer) tone = 'border-leaf bg-leaf/10'
            else if (revealed && letter === chosen) tone = 'border-clay bg-clay/10'
            return (
              <button key={letter} onClick={() => select(letter)} className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-base ${tone}`}>
                <span className="mr-2 font-semibold">{letter}.</span>
                {option}
              </button>
            )
          })}
        </div>
        {chosen && (
          <p className="mt-4 text-sm">
            {chosen === question.answer
              ? 'Correct. This review moves the question to the next interval.'
              : `Incorrect. Answer is ${question.answer}. The next review resets to 1 day.`}
          </p>
        )}
        {chosen && question.explanation && <p className="mt-2 text-sm text-muted">{question.explanation}</p>}
      </article>
      <button
        disabled={!chosen}
        onClick={() => {
          setIndex(index + 1)
          setChosen(null)
          started.current = Date.now()
        }}
        className="min-h-11 rounded-full bg-leaf px-5 py-2 text-paper disabled:opacity-40"
      >
        {index + 1 === questions.length ? 'Finish' : 'Next'}
      </button>
    </div>
  )
}
