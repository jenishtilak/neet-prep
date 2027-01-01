import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadPhysics } from '../lib/data'
import { useProgress } from '../lib/progress'
import type { PhysicsBank } from '../lib/types'

export function PhysicsPage() {
  const { state } = useProgress()
  const [bank, setBank] = useState<PhysicsBank | null>(null)

  useEffect(() => {
    loadPhysics().then(setBank)
  }, [])

  if (!bank) return <p className="text-muted">Loading Physics chapters…</p>

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">Notes</p>
        <h1 className="font-serif text-4xl">Handwritten notes, formulas and diagrams</h1>
        <Link to="/ecology" className="neet-btn neet-btn-secondary mt-3">
          Open Ecology notes
        </Link>
        <p className="mt-2 max-w-2xl text-muted">
          All 9 Physics packs and 100 original pages are here. Read the structured notes, then open the
          handwritten viewer for every diagram and derivation.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {bank.chapters.map((chapter) => {
          const read = state.notesRead[chapter.id]?.length ?? 0
          return (
            <Link
              key={chapter.id}
              to={`/physics/${chapter.id}`}
              className="rounded-3xl border border-line bg-card p-5 hover:border-leaf"
            >
              <p className="text-xs uppercase tracking-wide text-muted">{chapter.unit}</p>
              <h2 className="mt-1 font-serif text-2xl">{chapter.title}</h2>
              <p className="mt-2 text-sm text-muted">{chapter.summary}</p>
              <p className="mt-3 text-sm">
                {chapter.pages} pages · {chapter.formulas.length} formulas · {read} pages opened
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
