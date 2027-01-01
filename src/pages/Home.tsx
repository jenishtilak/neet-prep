import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { dateKey } from '../lib/dates'
import { chapterHeatmap, streakStats } from '../lib/stats'
import { useProgress } from '../lib/progress'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function HomePage() {
  const { state, viewerName } = useProgress()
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

  const today = state.daily[dateKey()]
  const streak = streakStats(state)
  const solved = today?.questions ?? 0
  const pct = Math.min(100, Math.round((solved / state.goal) * 100))
  const attempts = Object.values(state.attempts)
  const accuracy = attempts.length ? Math.round((attempts.filter((item) => item.correct).length / attempts.length) * 100) : 0
  const due = Object.values(state.mistakes).filter((mistake) => !mistake.cleared && mistake.nextReviewAt <= Date.now()).length
  const heat = chapterHeatmap(botany, state)
  const weak = heat.filter((row) => row.attempted > 0).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3)
  const continueChapter =
    botany.chapters.find((chapter) => chapter.questions.some((question) => !state.attempts[question.id])) ?? botany.chapters[0]
  const done = continueChapter.questions.filter((question) => state.attempts[question.id]).length
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{greeting}</p>
          <h1 className="text-[28px] font-bold leading-[34px] text-ink">NEET Prep</h1>
          {viewerName && <p className="text-sm text-muted">{viewerName}</p>}
        </div>
        <span className="neet-streak">🔥 {streak.current}d streak</span>
      </header>

      <section className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Today’s Goal</h2>
          <p className="text-sm font-semibold text-leaf">
            {solved} / {state.goal} Qs · {pct}%
          </p>
        </div>
        <div className="neet-progress mt-3">
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted">
          {accuracy}% accuracy · {today?.minutes ?? 0} min studied · {due} mistakes due
        </p>
      </section>

      <section className="rounded-2xl bg-leaf p-5 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Daily 20-question sprint</p>
        <h2 className="mt-1 text-[22px] font-bold leading-7 text-white">Mixed Botany and Ecology · 15 min</h2>
        <p className="mt-1 text-sm text-white/85">NEET marking (+4 / −1 / 0). Instant weak-spot check.</p>
        <Link to="/sprint" className="neet-btn mt-4 w-full bg-white text-leaf">
          Start Today’s Sprint →
        </Link>
      </section>

      <Link to={`/practice/${continueChapter.id}`} className="block rounded-2xl border border-line bg-card p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-leaf">Continue practising</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">{continueChapter.title}</h2>
            <p className="text-sm text-muted">
              Q{done} of {continueChapter.questions.length} · Botany Ch {continueChapter.number}
            </p>
          </div>
          <span className="text-sm font-semibold text-leaf">Resume →</span>
        </div>
      </Link>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">Needs Attention</h2>
          <Link to="/botany" className="text-sm font-semibold text-leaf">
            View Heatmap →
          </Link>
        </div>
        {weak.length === 0 && <p className="text-sm text-muted">Answer a few questions to see weak chapters.</p>}
        <div className="space-y-2">
          {weak.map((chapter) => (
            <Link
              key={chapter.id}
              to={`/practice/${chapter.id}`}
              className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-[#fef2f2] px-4 py-3"
            >
              <span className="font-medium text-ink">{chapter.title}</span>
              <span className="shrink-0 text-sm font-semibold text-[#b91c1c]">
                {chapter.accuracy}% · {chapter.negative} wrong
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2">
        <Link to="/mistakes" className="neet-btn neet-btn-secondary">Mistake notebook</Link>
        <Link to="/ecology" className="neet-btn neet-btn-ghost">Ecology notes</Link>
        <Link to="/mock" className="neet-btn neet-btn-ghost">Mock test</Link>
        <Link to="/flashcards" className="neet-btn neet-btn-ghost">Flashcards</Link>
        <Link to="/bookmarks" className="neet-btn neet-btn-ghost col-span-2">Bookmarks</Link>
      </section>
    </div>
  )
}
