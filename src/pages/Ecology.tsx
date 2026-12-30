import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadEcology } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { PhysicsBank } from '../lib/types'

export function EcologyPage() {
  const { state } = useProgress()
  const [bank, setBank] = useState<PhysicsBank | null>(null)

  useEffect(() => {
    loadEcology().then(setBank)
  }, [])

  if (!bank) return <p className="text-muted">Loading Ecology chapters…</p>

  const pages = bank.chapters.reduce((sum, chapter) => sum + chapter.pages, 0)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">Ecology</p>
        <h1 className="font-serif text-4xl">Population growth and population interactions</h1>
        <p className="mt-2 max-w-2xl text-muted">
          {bank.chapters.length} Class 12 ecology note packs and {pages} original pages, with structured notes,
          key facts, flashcards and the page viewer.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {bank.chapters.map((chapter) => {
          const read = state.notesRead[chapter.id]?.length ?? 0
          return (
            <Link
              key={chapter.id}
              to={`/ecology/${chapter.id}`}
              className="rounded-3xl border border-line bg-card p-5 hover:border-leaf"
            >
              <p className="text-xs uppercase tracking-wide text-muted">{chapter.unit}</p>
              <h2 className="mt-1 font-serif text-2xl">{chapter.title}</h2>
              <p className="mt-2 text-sm text-muted">{chapter.summary}</p>
              <p className="mt-3 text-sm">
                {chapter.pages} pages · {chapter.formulas.length} key facts · {read} pages opened
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
