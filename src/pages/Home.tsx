import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { botanyClassLabel, loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { dateKey } from '../lib/dates'
import { chapterHeatmap, streakStats, weakestChapters } from '../lib/stats'
import { useProgress } from '../lib/progress'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function HomePage() {
  const { state } = useProgress()
  const [botany, setBotany] = useState<BotanyBank | null>(null)
  const [physics, setPhysics] = useState<PhysicsBank | null>(null)
  const [ecology, setEcology] = useState<PhysicsBank | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([loadBotany(), loadPhysics(), loadEcology()])
      .then(([b, p, e]) => {
        setBotany(b)
        setPhysics(p)
        setEcology(e)
      })
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) return <p className="text-clay">{error}</p>
  if (!botany || !physics || !ecology) return <p className="text-muted">Loading the study desk…</p>

  const questionCount = botany.chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0)
  const pageCount = physics.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)
  const ecologyPages = ecology.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)
  const attempted = Object.keys(state.attempts).length
  const correct = Object.values(state.attempts).filter((item) => item.correct).length

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[2rem] border border-line bg-card p-6 md:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-saffron">NEET study desk</p>
        <h1 className="mt-2 max-w-3xl font-serif text-4xl leading-tight md:text-5xl">
          Practise every Botany MCQ and revise Physics and Ecology notes.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          {questionCount} Botany questions from the NCERT line-by-line banks, plus {pageCount} Physics pages
          and {ecologyPages} Ecology pages, with formulas, flashcards and timed mocks.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/botany" className="neet-tap inline-flex items-center rounded-full bg-leaf px-5 py-2.5 text-paper">
            Start Botany practice
          </Link>
          <Link to="/physics" className="neet-tap inline-flex items-center rounded-full border border-leaf px-5 py-2.5 text-leaf">
            Open Physics notes
          </Link>
          <Link to="/ecology" className="neet-tap inline-flex items-center rounded-full border border-line bg-paper px-5 py-2.5">
            Open Ecology notes
          </Link>
          <Link to="/sprint" className="neet-tap inline-flex items-center rounded-full bg-saffron px-5 py-2.5 text-paper">
            Today’s 20 questions
          </Link>
          <Link to="/mock" className="neet-tap inline-flex items-center rounded-full border border-line bg-paper px-5 py-2.5">
            Take a mock test
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Botany questions" value={String(questionCount)} hint={`${botany.chapters.length} chapters`} />
        <Stat label="Physics note pages" value={String(pageCount)} hint={`${physics.chapters.length} chapters`} />
        <Stat label="Ecology note pages" value={String(ecologyPages)} hint={`${ecology.chapters.length} chapters`} />
        <Stat label="Questions attempted" value={String(attempted)} hint={`${correct} correct so far`} />
        <Stat label="Bookmarks" value={String(state.bookmarks.length)} hint="Saved for revision" />
      </section>

      <TodayStrip />

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-serif text-2xl">Botany chapters</h2>
          <Link to="/botany" className="neet-tap inline-flex items-center text-sm text-leaf">
            View all
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {botany.chapters.map((chapter) => {
            const done = chapter.questions.filter((question) => state.attempts[question.id]).length
            const pct = Math.round((done / chapter.questions.length) * 100)
            return (
              <Link
                key={chapter.id}
                to={`/practice/${chapter.id}`}
                className="rounded-3xl border border-line bg-card p-5 hover:border-leaf"
              >
                <p className="text-xs uppercase tracking-wide text-muted">
                  {botanyClassLabel(chapter.id, chapter.number)}
                </p>
                <h3 className="mt-1 font-serif text-xl">{chapter.title}</h3>
                <p className="mt-2 text-sm text-muted">{chapter.questions.length} questions</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
                  <div className="h-full bg-leaf" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted">{pct}% attempted</p>
              </Link>
            )
          })}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-serif text-2xl">Physics chapters</h2>
          <Link to="/physics" className="neet-tap inline-flex items-center text-sm text-leaf">
            View all
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {physics.chapters.map((chapter) => {
            const read = state.notesRead[chapter.id]?.length ?? 0
            return (
              <Link
                key={chapter.id}
                to={`/physics/${chapter.id}`}
                className="rounded-3xl border border-line bg-card p-5 hover:border-leaf"
              >
                <p className="text-xs uppercase tracking-wide text-muted">{chapter.unit}</p>
                <h3 className="mt-1 font-serif text-xl">{chapter.title}</h3>
                <p className="mt-2 text-sm text-muted">
                  {chapter.pages} handwritten pages · {read} opened
                </p>
              </Link>
            )
          })}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-serif text-2xl">Ecology chapters</h2>
          <Link to="/ecology" className="neet-tap inline-flex items-center text-sm text-leaf">
            View all
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {ecology.chapters.map((chapter) => {
            const read = state.notesRead[chapter.id]?.length ?? 0
            return (
              <Link
                key={chapter.id}
                to={`/ecology/${chapter.id}`}
                className="rounded-3xl border border-line bg-card p-5 hover:border-leaf"
              >
                <p className="text-xs uppercase tracking-wide text-muted">{chapter.unit}</p>
                <h3 className="mt-1 font-serif text-xl">{chapter.title}</h3>
                <p className="mt-2 text-sm text-muted">
                  {chapter.pages} note pages · {read} opened
                </p>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function TodayStrip() {
  const { state } = useProgress()
  const [weak, setWeak] = useState<{ id: string; title: string; accuracy: number }[]>([])
  const today = state.daily[dateKey()]
  const streak = streakStats(state)
  const due = Object.values(state.mistakes).filter((mistake) => !mistake.cleared && mistake.nextReviewAt <= Date.now()).length
  const solved = today?.questions ?? 0
  const pct = Math.min(100, Math.round((solved / state.goal) * 100))

  useEffect(() => {
    loadBotany().then((bank) => {
      setWeak(weakestChapters(chapterHeatmap(bank, state)).map((row) => ({ id: row.id, title: row.title, accuracy: row.accuracy })))
    })
  }, [state])

  return (
    <section className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
      <div className="rounded-3xl border border-line bg-card p-5">
        <p className="text-sm text-muted">Today’s goal</p>
        <p className="mt-1 font-serif text-3xl">
          {solved} / {state.goal} questions
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
          <div className="h-full bg-leaf" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted">
          Streak {streak.current} day{streak.current === 1 ? '' : 's'} · best {streak.longest} · {due} due for review
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/sprint" className="neet-tap inline-flex items-center rounded-full bg-leaf px-4 py-2 text-sm text-paper">
            Start sprint
          </Link>
          <Link to="/mistakes" className="neet-tap inline-flex items-center rounded-full border border-line px-4 py-2 text-sm">
            Mistake notebook
          </Link>
        </div>
      </div>
      <div className="rounded-3xl border border-line bg-card p-5">
        <p className="text-sm text-muted">Weakest chapters</p>
        {weak.length === 0 && <p className="mt-2 text-sm text-muted">Answer a few questions to see weak chapters.</p>}
        <div className="mt-3 space-y-2">
          {weak.map((chapter) => (
            <div key={chapter.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {chapter.title} · {chapter.accuracy}%
              </span>
              <Link to={`/practice/${chapter.id}`} className="neet-tap inline-flex items-center text-leaf">
                Practice this chapter
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-serif text-3xl">{value}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  )
}
