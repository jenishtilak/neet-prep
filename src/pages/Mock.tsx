import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LETTERS, loadBotany } from '../lib/data'
import { buzz, useArrowKeys, useSwipe } from '../lib/touch'
import { useProgress } from '../lib/progress'
import type { BotanyQuestion, Choice } from '../lib/types'

type Phase = 'setup' | 'running' | 'review'

export function MockPage() {
  const [params] = useSearchParams()
  const { saveMock, attempt } = useProgress()
  const [chapters, setChapters] = useState<{ id: string; title: string; questions: BotanyQuestion[] }[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [count, setCount] = useState(45)
  const [minutes, setMinutes] = useState(45)
  const [phase, setPhase] = useState<Phase>('setup')
  const [paper, setPaper] = useState<BotanyQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, Choice | undefined>>({})
  const [index, setIndex] = useState(0)
  const [left, setLeft] = useState(0)
  const [startedAt, setStartedAt] = useState(0)
  const savedReview = useRef(false)

  useEffect(() => {
    loadBotany().then((bank) => {
      setChapters(bank.chapters)
      const preset = params.get('chapter')
      setSelected(preset ? [preset] : bank.chapters.map((chapter) => chapter.id))
    })
  }, [params])

  useEffect(() => {
    if (phase !== 'running') return
    const timer = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timer)
          setPhase('review')
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  const swipeRef = useSwipe<HTMLElement>(
    () => setIndex((current) => Math.min(current + 1, Math.max(paper.length - 1, 0))),
    () => setIndex((current) => Math.max(current - 1, 0)),
    phase === 'running' && paper.length > 0,
  )
  useArrowKeys(
    () => setIndex((current) => Math.max(current - 1, 0)),
    () => setIndex((current) => Math.min(current + 1, Math.max(paper.length - 1, 0))),
    phase === 'running' && paper.length > 0,
  )

  const pool = useMemo(
    () => chapters.filter((chapter) => selected.includes(chapter.id)).flatMap((chapter) => chapter.questions),
    [chapters, selected],
  )

  function start() {
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    const chosen = shuffled.slice(0, Math.min(count, shuffled.length))
    savedReview.current = false
    setPaper(chosen)
    setAnswers({})
    setIndex(0)
    setLeft(minutes * 60)
    setStartedAt(Date.now())
    setPhase('running')
  }

  function finish() {
    setPhase('review')
  }

  const result = useMemo(() => {
    if (phase !== 'review') return null
    let correct = 0
    let incorrect = 0
    let unattempted = 0
    for (const question of paper) {
      const chosen = answers[question.id]
      if (!chosen) unattempted += 1
      else if (chosen === question.answer) correct += 1
      else incorrect += 1
    }
    return {
      correct,
      incorrect,
      unattempted,
      score: correct * 4 - incorrect,
      max: paper.length * 4,
    }
  }, [phase, paper, answers])

  useEffect(() => {
    if (phase !== 'review' || !result || savedReview.current) return
    savedReview.current = true
    const chapterOf = new Map(chapters.flatMap((chapter) => chapter.questions.map((question) => [question.id, chapter.id])))
    const elapsed = Date.now() - startedAt
    const perQuestion = paper.length ? Math.round(elapsed / paper.length) : 0
    for (const question of paper) {
      const chosen = answers[question.id]
      if (!chosen) continue
      attempt(question.id, chosen, chosen === question.answer, {
        chapterId: chapterOf.get(question.id),
        timeMs: perQuestion,
        source: 'mock',
      })
    }
    saveMock({
      id: `mock-${startedAt}`,
      at: Date.now(),
      score: result.score,
      max: result.max,
      correct: result.correct,
      incorrect: result.incorrect,
      unattempted: result.unattempted,
      total: paper.length,
      durationSec: Math.round(elapsed / 1000),
    })
  }, [phase, result, paper.length, saveMock, startedAt])

  if (!chapters.length) return <p className="text-muted">Loading mock test…</p>

  if (phase === 'setup') {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-sm uppercase tracking-[0.16em] text-saffron">Timed mock</p>
          <h1 className="font-serif text-4xl">NEET marking: +4 / −1 / 0</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Build a paper from the Botany bank. Correct answers score 4, wrong answers lose 1, and blanks score 0.
          </p>
        </header>
        <div className="grid gap-2 md:grid-cols-2">
          {chapters.map((chapter) => {
            const on = selected.includes(chapter.id)
            return (
              <label key={chapter.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    setSelected((current) =>
                      on ? current.filter((id) => id !== chapter.id) : [...current, chapter.id],
                    )
                  }
                />
                <span>
                  {chapter.title}
                  <span className="block text-sm text-muted">{chapter.questions.length} questions</span>
                </span>
              </label>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="text-sm">
            Questions
            <input
              type="number"
              min={5}
              max={Math.max(pool.length, 5)}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className="neet-tap mt-1 block w-28 rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Minutes
            <input
              type="number"
              min={5}
              max={180}
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
              className="neet-tap mt-1 block w-28 rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
        </div>
        <button
          disabled={!pool.length}
          onClick={start}
          className="neet-tap rounded-full bg-leaf px-5 py-2.5 text-white disabled:opacity-40"
        >
          Start mock · {Math.min(count, pool.length)} questions
        </button>
      </div>
    )
  }

  const question = paper[index]
  if (!question) return null

  if (phase === 'running') {
    const mm = String(Math.floor(left / 60)).padStart(2, '0')
    const ss = String(left % 60).padStart(2, '0')
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-3xl">Mock test</h1>
            <p className="rounded-full bg-ink px-4 py-2 font-semibold text-white">
              {mm}:{ss}
            </p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full bg-leaf" style={{ width: `${((index + 1) / paper.length) * 100}%` }} />
          </div>
          <article ref={swipeRef} className="neet-slide neet-swipe rounded-[1.6rem] border border-line bg-card p-5 md:p-7">
            <p className="text-sm text-muted">
              Question {index + 1} of {paper.length}
            </p>
            <p className="mt-3 text-lg">{question.stem}</p>
            {question.figure && (
              <img
                src={question.figure}
                alt=""
                loading="lazy"
                className="mt-4 max-h-[380px] w-full rounded-2xl border border-line bg-white object-contain"
              />
            )}
            <div className="mt-5 grid gap-2">
              {question.options.map((option, optionIndex) => {
                const letter = LETTERS[optionIndex]
                const on = answers[question.id] === letter
                return (
                  <button
                    key={letter}
                    onClick={() => {
                      setAnswers((current) => ({ ...current, [question.id]: letter }))
                      buzz(12)
                    }}
                    className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-base ${
                      on ? 'border-leaf bg-leaf/10' : 'border-line bg-paper'
                    }`}
                  >
                    <span className="mr-2 font-semibold">{letter}.</span>
                    {option}
                  </button>
                )
              })}
            </div>
          </article>
          <div className="flex flex-wrap justify-between gap-2">
            <button
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
              className="neet-tap rounded-full border border-line px-4 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setAnswers((current) => ({ ...current, [question.id]: undefined }))}
              className="neet-tap rounded-full border border-line px-4 py-2"
            >
              Clear
            </button>
            {index < paper.length - 1 ? (
              <button onClick={() => setIndex(index + 1)} className="neet-tap rounded-full bg-leaf px-4 py-2 text-white">
                Next
              </button>
            ) : (
              <button onClick={finish} className="neet-tap rounded-full bg-saffron px-4 py-2 text-white">
                Submit
              </button>
            )}
          </div>
        </div>
        <aside className="rounded-3xl border border-line bg-card p-4">
          <p className="mb-3 text-sm font-semibold">Palette</p>
          <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
            {paper.map((item, itemIndex) => (
              <button
                key={item.id}
                onClick={() => setIndex(itemIndex)}
                className={`min-h-11 rounded-lg text-xs ${
                  answers[item.id] ? 'bg-leaf text-white' : 'bg-paper'
                } ${itemIndex === index ? 'ring-2 ring-saffron' : ''}`}
              >
                {itemIndex + 1}
              </button>
            ))}
          </div>
          <button onClick={finish} className="neet-tap mt-4 w-full rounded-full bg-saffron px-4 py-2 text-white">
            Submit test
          </button>
        </aside>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-4xl">Mock result</h1>
      {result && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Score label="Score" value={`${result.score} / ${result.max}`} />
          <Score label="Correct" value={String(result.correct)} />
          <Score label="Incorrect" value={String(result.incorrect)} />
          <Score label="Unattempted" value={String(result.unattempted)} />
        </div>
      )}
      <div className="space-y-3">
        {paper.map((item, itemIndex) => {
          const chosen = answers[item.id]
          const ok = chosen === item.answer
          return (
            <article key={item.id} className="rounded-2xl border border-line bg-card p-4">
              <p className="text-sm text-muted">
                Q{itemIndex + 1} · {chosen ? (ok ? 'Correct +4' : 'Incorrect −1') : 'Unattempted 0'}
              </p>
              <p className="mt-1">{item.stem}</p>
              <p className="mt-2 text-sm">
                Your answer: {chosen ?? '—'} · Correct: {item.answer}. {item.options[LETTERS.indexOf(item.answer)]}
              </p>
            </article>
          )
        })}
      </div>
      <button onClick={() => setPhase('setup')} className="neet-tap rounded-full bg-leaf px-5 py-2.5 text-white">
        New mock
      </button>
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
