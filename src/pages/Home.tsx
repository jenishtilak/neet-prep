import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { botanyClassLabel, loadBotany, loadPhysics } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function HomePage() {
  const { state } = useProgress()
  const [botany, setBotany] = useState<BotanyBank | null>(null)
  const [physics, setPhysics] = useState<PhysicsBank | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([loadBotany(), loadPhysics()])
      .then(([b, p]) => {
        setBotany(b)
        setPhysics(p)
      })
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) return <p className="text-clay">{error}</p>
  if (!botany || !physics) return <p className="text-muted">Loading the study desk…</p>

  const questionCount = botany.chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0)
  const pageCount = physics.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)
  const attempted = Object.keys(state.attempts).length
  const correct = Object.values(state.attempts).filter((item) => item.correct).length

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[2rem] border border-line bg-card p-6 md:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-saffron">NEET study desk</p>
        <h1 className="mt-2 max-w-3xl font-serif text-4xl leading-tight md:text-5xl">
          Practise every Botany MCQ and revise every Physics note page.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          {questionCount} Botany questions from the NCERT line-by-line banks, plus {pageCount} handwritten
          Physics pages across {physics.chapters.length} chapters, with formulas, flashcards and timed mocks.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/botany" className="rounded-full bg-leaf px-5 py-2.5 text-paper">
            Start Botany practice
          </Link>
          <Link to="/physics" className="rounded-full border border-leaf px-5 py-2.5 text-leaf">
            Open Physics notes
          </Link>
          <Link to="/mock" className="rounded-full border border-line bg-paper px-5 py-2.5">
            Take a mock test
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Botany questions" value={String(questionCount)} hint={`${botany.chapters.length} chapters`} />
        <Stat label="Physics note pages" value={String(pageCount)} hint={`${physics.chapters.length} chapters`} />
        <Stat label="Questions attempted" value={String(attempted)} hint={`${correct} correct so far`} />
        <Stat label="Bookmarks" value={String(state.bookmarks.length)} hint="Saved for revision" />
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-serif text-2xl">Botany chapters</h2>
          <Link to="/botany" className="text-sm text-leaf">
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
          <Link to="/physics" className="text-sm text-leaf">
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
    </div>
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
