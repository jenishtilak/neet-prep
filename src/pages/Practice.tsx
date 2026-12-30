import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { LETTERS, loadBotany } from '../lib/data'
import { buzz, useArrowKeys, useSwipe } from '../lib/touch'
import { useProgress } from '../lib/progress'
import type { BotanyChapter, Choice } from '../lib/types'

type Filter = 'all' | 'unattempted' | 'incorrect' | 'bookmarked'

export function PracticePage() {
  const { chapterId } = useParams()
  const [params] = useSearchParams()
  const { state, attempt, bookmark } = useProgress()
  const [chapter, setChapter] = useState<BotanyChapter | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<Choice | null>(null)
  const [revealed, setRevealed] = useState(false)
  const shownAt = useRef(Date.now())

  useEffect(() => {
    loadBotany().then((bank) => {
      const found = bank.chapters.find((item) => item.id === chapterId) ?? null
      setChapter(found)
      const wanted = params.get('q')
      if (found && wanted) {
        const at = found.questions.findIndex((question) => question.id === wanted)
        setIndex(at >= 0 ? at : 0)
      } else {
        setIndex(0)
      }
      setChosen(null)
      setRevealed(false)
    })
  }, [chapterId, params])

  const visible = useMemo(() => {
    if (!chapter) return []
    return chapter.questions.filter((question) => {
      const record = state.attempts[question.id]
      if (filter === 'unattempted') return !record
      if (filter === 'incorrect') return record && !record.correct
      if (filter === 'bookmarked') return state.bookmarks.includes(question.id)
      return true
    })
  }, [chapter, filter, state.attempts, state.bookmarks])

  const question = visible[Math.min(index, Math.max(visible.length - 1, 0))]

  useEffect(() => {
    setIndex(0)
    setChosen(null)
    setRevealed(false)
  }, [filter])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [chapterId, index])

  const swipeRef = useSwipe(
    () => {
      if (index < visible.length - 1) go(index + 1)
    },
    () => {
      if (index > 0) go(index - 1)
    },
    Boolean(question),
  )
  useArrowKeys(
    () => {
      if (index > 0) go(index - 1)
    },
    () => {
      if (index < visible.length - 1) go(index + 1)
    },
    Boolean(question),
  )

  if (!chapter) return <p className="text-muted">Loading chapter…</p>
  if (!question) {
    return (
      <div className="space-y-4">
        <Link to="/botany" className="text-sm text-leaf">
          Back to Botany
        </Link>
        <p>No questions match this filter.</p>
        <button className="neet-tap rounded-full border border-line px-4 py-2" onClick={() => setFilter('all')}>
          Show all questions
        </button>
      </div>
    )
  }

  const bookmarked = state.bookmarks.includes(question.id)
  const previous = state.attempts[question.id]

  function select(letter: Choice) {
    if (revealed) return
    setChosen(letter)
    setRevealed(true)
    attempt(question.id, letter, letter === question.answer, {
      chapterId: chapter?.id,
      timeMs: Date.now() - shownAt.current,
      source: 'practice',
    })
    buzz(letter === question.answer ? 12 : [16, 30, 16])
  }

  function go(next: number) {
    setIndex(next)
    setChosen(null)
    setRevealed(false)
    shownAt.current = Date.now()
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/botany" className="neet-tap inline-flex items-center text-sm text-leaf">
              Botany
            </Link>
            <h1 className="font-serif text-3xl">{chapter.title}</h1>
          </div>
          <button
            onClick={() => bookmark(question.id)}
            className="neet-tap flex items-center gap-2 rounded-full border border-line bg-card px-3 py-2 text-sm"
          >
            {bookmarked ? <BookmarkCheck className="h-4 w-4 text-saffron" /> : <Bookmark className="h-4 w-4" />}
            {bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'unattempted', 'incorrect', 'bookmarked'] as Filter[]).map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`neet-tap rounded-full px-3 py-1.5 text-sm capitalize ${
                filter === item ? 'bg-leaf text-paper' : 'border border-line bg-card'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <div className="h-full bg-leaf transition-[width]" style={{ width: `${((index + 1) / visible.length) * 100}%` }} />
        </div>
        <article ref={swipeRef} className="neet-slide neet-swipe rounded-[1.6rem] border border-line bg-card p-5 md:p-7">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>
              Question {question.number} · {index + 1} of {visible.length}
            </span>
            {question.difficulty && <span className="rounded-full bg-paper px-2 py-0.5">{question.difficulty}</span>}
            {question.pageRef && <span>NCERT p. {question.pageRef}</span>}
          </div>
          <p className="mt-3 text-lg leading-relaxed">{question.stem}</p>
          {question.figure && (
            <img
              src={question.figure}
              alt={`Diagram for question ${question.number}`}
              loading="lazy"
              className="mt-4 max-h-[420px] w-full rounded-2xl border border-line bg-white object-contain"
            />
          )}
          <div className="mt-5 grid gap-2">
            {question.options.map((option, optionIndex) => {
              const letter = LETTERS[optionIndex]
              const isAnswer = letter === question.answer
              const isChosen = chosen === letter
              let tone = 'border-line bg-paper hover:border-leaf'
              if (revealed && isAnswer) tone = 'border-leaf bg-leaf/10'
              else if (revealed && isChosen && !isAnswer) tone = 'border-clay bg-clay/10'
              return (
                <button
                  key={letter}
                  onClick={() => select(letter)}
                  className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-base ${tone}`}
                >
                  <span className="mr-2 font-semibold">{letter}.</span>
                  {option}
                </button>
              )
            })}
          </div>
          {revealed && (
            <div className="mt-4 rounded-2xl bg-paper p-4 text-sm">
              <p className="font-semibold">
                {chosen === question.answer ? 'Correct.' : `Incorrect. Answer is ${question.answer}.`}
              </p>
              <p className="mt-1 text-muted">
                {question.options[LETTERS.indexOf(question.answer)]}
                {question.pageRef ? ` · NCERT page ${question.pageRef}` : ''}
              </p>
              {question.explanation && <p className="mt-2">{question.explanation}</p>}
            </div>
          )}
          {!revealed && previous && (
            <p className="mt-3 text-sm text-muted">
              Last attempt: {previous.chosen} · {previous.correct ? 'correct' : 'incorrect'}
            </p>
          )}
        </article>

        <div className="flex justify-between gap-3">
          <button
            disabled={index === 0}
            onClick={() => go(index - 1)}
            className="min-h-11 rounded-full border border-line px-5 py-2 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            disabled={index >= visible.length - 1}
            onClick={() => go(index + 1)}
            className="min-h-11 rounded-full bg-leaf px-5 py-2 text-paper disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      <aside className="rounded-3xl border border-line bg-card p-4">
        <p className="mb-3 text-sm font-semibold">Question palette</p>
        <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
          {visible.map((item, itemIndex) => {
            const record = state.attempts[item.id]
            let tone = 'bg-paper text-ink'
            if (record?.correct) tone = 'bg-leaf text-paper'
            else if (record && !record.correct) tone = 'bg-clay text-paper'
            if (itemIndex === index) tone += ' ring-2 ring-saffron'
            return (
              <button
                key={item.id}
                onClick={() => go(itemIndex)}
                className={`min-h-11 rounded-lg text-xs ${tone}`}
              >
                {item.number}
              </button>
            )
          })}
        </div>
      </aside>
    </div>
  )
}
