import { useEffect, useState } from 'react'
import { loadBotany, loadPhysics } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function ProgressPage() {
  const { state, reset } = useProgress()
  const [botany, setBotany] = useState<BotanyBank | null>(null)
  const [physics, setPhysics] = useState<PhysicsBank | null>(null)

  useEffect(() => {
    Promise.all([loadBotany(), loadPhysics()]).then(([b, p]) => {
      setBotany(b)
      setPhysics(p)
    })
  }, [])

  if (!botany || !physics) return <p className="text-muted">Loading progress…</p>

  const attempts = Object.values(state.attempts)
  const correct = attempts.filter((item) => item.correct).length
  const accuracy = attempts.length ? Math.round((correct / attempts.length) * 100) : 0
  const pagesRead = Object.values(state.notesRead).reduce((sum, pages) => sum + pages.length, 0)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">Your progress</h1>
          <p className="mt-2 text-muted">Scores, bookmarks and chapter work stay on this device.</p>
        </div>
        <button
          onClick={() => {
            if (window.confirm('Reset all saved progress on this device?')) reset()
          }}
          className="rounded-full border border-line px-4 py-2 text-sm"
        >
          Reset progress
        </button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Attempted" value={String(attempts.length)} />
        <Stat label="Accuracy" value={`${accuracy}%`} />
        <Stat label="Note pages opened" value={`${pagesRead} / 100`} />
        <Stat label="Flashcards known" value={String(state.flashKnown.length)} />
      </div>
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-serif text-3xl">{value}</p>
    </div>
  )
}
