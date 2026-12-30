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

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">Botany</p>
        <h1 className="font-serif text-4xl">NCERT line-by-line question bank</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Every question from both Botany packs is here: Class 11 chapters from The Living World through Plant
          Growth and Development, and Class 12 chapters from Sexual Reproduction through Biodiversity. Each
          question keeps its answer key, NCERT page reference and diagram crop where the paper uses a figure.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {bank.chapters.map((chapter) => {
          const attempted = chapter.questions.filter((question) => state.attempts[question.id]).length
          const correct = chapter.questions.filter((question) => state.attempts[question.id]?.correct).length
          const figures = chapter.questions.filter((question) => question.figure).length
          return (
            <article key={chapter.id} className="rounded-3xl border border-line bg-card p-5">
              <p className="text-xs uppercase tracking-wide text-muted">
                {botanyClassLabel(chapter.id, chapter.number)}
              </p>
              <h2 className="mt-1 font-serif text-2xl">{chapter.title}</h2>
              <p className="mt-2 text-sm text-muted">
                {chapter.questions.length} questions · {figures} diagram questions · {attempted} attempted ·{' '}
                {correct} correct
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to={`/practice/${chapter.id}`}
                  className="neet-tap inline-flex items-center rounded-full bg-leaf px-4 py-2 text-sm text-paper"
                >
                  Practise chapter
                </Link>
                <Link
                  to={`/mock?chapter=${chapter.id}`}
                  className="neet-tap inline-flex items-center rounded-full border border-line px-4 py-2 text-sm"
                >
                  Chapter mock
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
