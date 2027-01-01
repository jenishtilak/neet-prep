import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { botanyClassLabel, loadBotany } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { BotanyBank } from '../lib/types'

export function BotanyPage() {
  const { state } = useProgress()
  const [bank, setBank] = useState<BotanyBank | null>(null)

  useEffect(() => {
    loadBotany().then(setBank)
  }, [])

  if (!bank) return <p className="text-muted">Loading Botany chapters…</p>

  const heat = bank.chapters.map((chapter) => {
    const attempted = chapter.questions.filter((question) => state.attempts[question.id]).length
    const correct = chapter.questions.filter((question) => state.attempts[question.id]?.correct).length
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0
    return { chapter, attempted, correct, accuracy }
  })

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[22px] font-bold leading-7 text-ink">Chapters & Heatmap</h1>
        <p className="mt-1 text-sm text-muted">{bank.chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0)} Botany MCQs</p>
      </header>
      <section className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <p className="text-sm font-semibold text-ink">Weak-Chapter Heatmap ({bank.chapters.length})</p>
        <p className="text-xs text-muted">Red = Weak · Teal = Mastered</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {heat.map((row) => (
            <Link
              key={row.chapter.id}
              to={`/practice/${row.chapter.id}`}
              title={`${row.chapter.title}: ${row.attempted ? `${row.accuracy}%` : 'not started'}`}
              className={`neet-heat ${heatTone(row.attempted, row.accuracy)}`}
            />
          ))}
        </div>
      </section>
      <div className="space-y-2">
        {heat.map((row) => (
          <article key={row.chapter.id} className="rounded-2xl border border-line bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">{row.chapter.title}</h2>
                <p className="text-sm text-muted">
                  {botanyClassLabel(row.chapter.id, row.chapter.number)} · {row.chapter.questions.length} Qs · {row.attempted} done
                </p>
              </div>
              <span className={`neet-chip ${row.attempted && row.accuracy < 60 ? 'bg-[#fef2f2] text-[#b91c1c]' : 'bg-[#ecfdf5] text-leaf'}`}>
                {row.attempted ? `${row.accuracy}%` : 'New'}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={`/practice/${row.chapter.id}`} className="neet-btn neet-btn-primary">
                Practise chapter
              </Link>
              <Link to={`/mock?chapter=${row.chapter.id}`} className="neet-btn neet-btn-ghost">
                Chapter mock
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

function heatTone(attempted: number, accuracy: number) {
  if (!attempted) return 'neet-heat-none'
  if (accuracy < 50) return 'neet-heat-weak'
  if (accuracy < 70) return 'neet-heat-medium'
  if (accuracy < 85) return 'neet-heat-strong'
  return 'neet-heat-mastered'
}
