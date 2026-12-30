import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { staticOnly, studyBuddyAuth } from '../lib/assets'
import { loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { dateKey } from '../lib/dates'
import { useProgress } from '../lib/progress'
import { chapterHeatmap, lastThirtyDays, streakStats, weakestChapters } from '../lib/stats'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function ProgressPage() {
  const { state, reset } = useProgress()
  const [botany, setBotany] = useState<BotanyBank | null>(null)
  const [physics, setPhysics] = useState<PhysicsBank | null>(null)
  const [ecology, setEcology] = useState<PhysicsBank | null>(null)

  useEffect(() => {
    Promise.all([loadBotany(), loadPhysics(), loadEcology()]).then(([b, p, e]) => {
      setBotany(b)
      setPhysics(p)
      setEcology(e)
    })
  }, [])

  if (!botany || !physics || !ecology) return <p className="text-muted">Loading progress…</p>

  const attempts = Object.values(state.attempts)
  const correct = attempts.filter((item) => item.correct).length
  const accuracy = attempts.length ? Math.round((correct / attempts.length) * 100) : 0
  const pagesRead = Object.values(state.notesRead).reduce((sum, pages) => sum + pages.length, 0)
  const notePages =
    physics.chapters.reduce((sum, chapter) => sum + chapter.pages, 0) +
    ecology.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">Your progress</h1>
          <p className="mt-2 text-muted">
            {studyBuddyAuth
              ? 'Scores, mistakes, streaks and bookmarks sync to this NEET sign-in. A copy stays on this device.'
              : staticOnly
                ? 'Scores, mistakes, streaks and bookmarks stay on this device.'
                : 'Scores, mistakes, streaks and bookmarks sync to your signed-in account.'}
          </p>
        </div>
        <button
          onClick={() => {
            if (window.confirm('Reset all saved progress on this device?')) reset()
          }}
          className="neet-tap rounded-full border border-line px-4 py-2 text-sm"
        >
          Reset progress
        </button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Attempted" value={String(attempts.length)} />
        <Stat label="Accuracy" value={`${accuracy}%`} />
        <Stat label="Note pages opened" value={`${pagesRead} / ${notePages}`} />
        <Stat label="Flashcards known" value={String(state.flashKnown.length)} />
      </div>
      <StudyTracker />
      <Heatmap bank={botany} />
      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Botany chapters</h2>
        <div className="mt-4 space-y-3">
          {botany.chapters.map((chapter) => {
            const done = chapter.questions.filter((question) => state.attempts[question.id]).length
            const right = chapter.questions.filter((question) => state.attempts[question.id]?.correct).length
            return (
              <div key={chapter.id}>
                <div className="flex justify-between text-sm">
                  <span>{chapter.title}</span>
                  <span className="text-muted">
                    {done}/{chapter.questions.length} · {right} correct
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full bg-leaf"
                    style={{ width: `${(done / chapter.questions.length) * 100}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Physics notes</h2>
        <div className="mt-4 space-y-3">
          {physics.chapters.map((chapter) => {
            const read = state.notesRead[chapter.id]?.length ?? 0
            return (
              <div key={chapter.id} className="flex justify-between text-sm">
                <span>{chapter.title}</span>
                <span className="text-muted">
                  {read}/{chapter.pages} pages
                </span>
              </div>
            )
          })}
        </div>
      </section>
      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Ecology notes</h2>
        <div className="mt-4 space-y-3">
          {ecology.chapters.map((chapter) => {
            const read = state.notesRead[chapter.id]?.length ?? 0
            return (
              <div key={chapter.id} className="flex justify-between text-sm">
                <Link to={`/ecology/${chapter.id}`} className="neet-tap inline-flex items-center text-leaf">
                  {chapter.title}
                </Link>
                <span className="text-muted">
                  {read}/{chapter.pages} pages
                </span>
              </div>
            )
          })}
        </div>
      </section>
      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Recent mocks</h2>
        {state.mockHistory.length === 0 && <p className="mt-3 text-muted">No mock submitted yet.</p>}
        <div className="mt-3 space-y-2">
          {state.mockHistory.map((mock) => (
            <p key={mock.id} className="text-sm">
              {new Date(mock.at).toLocaleString()} · {mock.score}/{mock.max} · {mock.correct} correct,{' '}
              {mock.incorrect} incorrect, {mock.unattempted} blank
            </p>
          ))}
        </div>
      </section>
    </div>
  )
}

function StudyTracker() {
  const { state, setDailyGoal } = useProgress()
  const today = state.daily[dateKey()] ?? { questions: 0, minutes: 0, notes: 0, flashcards: 0 }
  const streak = streakStats(state)
  const pct = Math.min(100, Math.round((today.questions / state.goal) * 100))
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Daily study tracker</h2>
          <p className="mt-1 text-sm text-muted">
            Streak {streak.current} · longest {streak.longest} · {today.minutes} min today · {today.notes} note pages ·{' '}
            {today.flashcards} flashcards
          </p>
        </div>
        <label className="text-sm">
          Daily goal
          <input
            type="number"
            min={1}
            max={200}
            value={state.goal}
            onChange={(event) => setDailyGoal(Number(event.target.value))}
            className="neet-tap mt-1 block w-24 rounded-xl border border-line bg-paper px-3 py-2"
          />
        </label>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div
          className="grid h-20 w-20 place-items-center rounded-full"
          style={{ background: `conic-gradient(#1b5e45 ${pct}%, #f4efe4 0)` }}
        >
          <div className="grid h-14 w-14 place-items-center rounded-full bg-card text-sm font-semibold">{pct}%</div>
        </div>
        <p className="text-sm text-muted">
          {today.questions} of {state.goal} questions today
        </p>
      </div>
      <div className="mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
        {lastThirtyDays().map((key) => {
          const count = state.daily[key]?.questions ?? 0
          const tone = count === 0 ? 'bg-paper' : count >= state.goal ? 'bg-leaf' : 'bg-saffron/70'
          return <div key={key} title={`${key}: ${count} questions`} className={`h-6 rounded ${tone}`} />
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Last 30 days. Green means the daily question goal was met.</p>
    </section>
  )
}

function Heatmap({ bank }: { bank: BotanyBank }) {
  const { state } = useProgress()
  const rows = chapterHeatmap(bank, state)
  const weak = new Set(weakestChapters(rows).map((row) => row.id))
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <h2 className="font-serif text-2xl">Weak-chapter heatmap</h2>
      <p className="mt-1 text-sm text-muted">Accuracy, attempts, average time and negative marks lost.</p>
      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row.id} className={`rounded-2xl p-3 ${weak.has(row.id) ? 'bg-clay/10' : 'bg-paper'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{row.title}</p>
              {weak.has(row.id) && (
                <Link to={`/practice/${row.id}`} className="neet-tap inline-flex items-center text-sm text-leaf">
                  Practice this chapter
                </Link>
              )}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-card">
              <div
                className={`h-full ${row.accuracy < 50 ? 'bg-clay' : row.accuracy < 75 ? 'bg-saffron' : 'bg-leaf'}`}
                style={{ width: `${row.attempted ? row.accuracy : 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {row.attempted} attempted · {row.accuracy}% accuracy · {row.avgTimeSec || '—'} s average · {row.negative}{' '}
              negative mark{row.negative === 1 ? '' : 's'}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-serif text-3xl">{value}</p>
    </div>
  )
}
