import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { MathText } from '../lib/math'
import type { BotanyBank, PhysicsBank } from '../lib/types'

export function SearchPage() {
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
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

  const results = useMemo(() => {
    if (!botany || !physics || !ecology || query.length < 2) {
      return { questions: [], notes: [], formulas: [], ecologyNotes: [], ecologyFacts: [] }
    }
    const needle = query.toLowerCase()
    const questions = botany.chapters.flatMap((chapter) =>
      chapter.questions
        .filter(
          (question) =>
            question.stem.toLowerCase().includes(needle) ||
            question.options.some((option) => option.toLowerCase().includes(needle)),
        )
        .slice(0, 8)
        .map((question) => ({ ...question, chapterId: chapter.id, chapterTitle: chapter.title })),
    ).slice(0, 20)
    const notes = physics.chapters.flatMap((chapter) =>
      chapter.sections
        .filter(
          (section) =>
            section.heading.toLowerCase().includes(needle) || section.body.toLowerCase().includes(needle),
        )
        .map((section) => ({ chapterId: chapter.id, chapterTitle: chapter.title, ...section })),
    )
    const formulas = physics.chapters.flatMap((chapter) =>
      chapter.formulas
        .filter(
          (formula) =>
            formula.name.toLowerCase().includes(needle) || formula.note.toLowerCase().includes(needle),
        )
        .map((formula) => ({ chapterId: chapter.id, chapterTitle: chapter.title, ...formula })),
    )
    const ecologyNotes = ecology.chapters.flatMap((chapter) =>
      chapter.sections
        .filter(
          (section) =>
            section.heading.toLowerCase().includes(needle) || section.body.toLowerCase().includes(needle),
        )
        .map((section) => ({ chapterId: chapter.id, chapterTitle: chapter.title, ...section })),
    )
    const ecologyFacts = ecology.chapters.flatMap((chapter) =>
      chapter.formulas
        .filter(
          (formula) =>
            formula.name.toLowerCase().includes(needle) || formula.note.toLowerCase().includes(needle),
        )
        .map((formula) => ({ chapterId: chapter.id, chapterTitle: chapter.title, ...formula })),
    )
    return { questions, notes, formulas, ecologyNotes, ecologyFacts }
  }, [botany, physics, ecology, query])

  if (!botany || !physics || !ecology) return <p className="text-muted">Searching…</p>

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-4xl">Search</h1>
        <p className="mt-2 text-muted">
          {query ? `Results for “${query}”` : 'Type at least two characters in the search box.'}
        </p>
      </header>
      <section>
        <h2 className="font-serif text-2xl">Botany questions</h2>
        <div className="mt-3 space-y-2">
          {results.questions.map((question) => (
            <Link
              key={question.id}
              to={`/practice/${question.chapterId}?q=${question.id}`}
              className="block rounded-2xl border border-line bg-card p-4"
            >
              <p className="text-xs text-muted">{question.chapterTitle}</p>
              <p className="mt-1">{question.stem}</p>
            </Link>
          ))}
          {query.length >= 2 && results.questions.length === 0 && (
            <p className="text-sm text-muted">No matching questions.</p>
          )}
        </div>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Physics notes</h2>
        <div className="mt-3 space-y-2">
          {results.notes.map((note) => (
            <Link
              key={`${note.chapterId}-${note.heading}`}
              to={`/physics/${note.chapterId}`}
              className="block rounded-2xl border border-line bg-card p-4"
            >
              <p className="text-xs text-muted">{note.chapterTitle}</p>
              <p className="mt-1 font-semibold">{note.heading}</p>
              <p className="mt-1 text-sm text-muted">
                <MathText text={note.body.slice(0, 180)} />
              </p>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Ecology notes</h2>
        <div className="mt-3 space-y-2">
          {results.ecologyNotes.map((note) => (
            <Link
              key={`${note.chapterId}-${note.heading}`}
              to={`/ecology/${note.chapterId}`}
              className="block rounded-2xl border border-line bg-card p-4"
            >
              <p className="text-xs text-muted">{note.chapterTitle}</p>
              <p className="mt-1 font-semibold">{note.heading}</p>
              <p className="mt-1 text-sm text-muted">
                <MathText text={note.body.slice(0, 180)} />
              </p>
            </Link>
          ))}
          {query.length >= 2 && results.ecologyNotes.length === 0 && (
            <p className="text-sm text-muted">No matching ecology notes.</p>
          )}
        </div>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Ecology key facts</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {results.ecologyFacts.map((formula) => (
            <Link
              key={`${formula.chapterId}-${formula.name}`}
              to={`/ecology/${formula.chapterId}`}
              className="rounded-2xl border border-line bg-card p-4"
            >
              <p className="text-xs text-muted">{formula.chapterTitle}</p>
              <p className="font-semibold">{formula.name}</p>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Formulas</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {results.formulas.map((formula) => (
            <Link
              key={`${formula.chapterId}-${formula.name}`}
              to={`/physics/${formula.chapterId}`}
              className="rounded-2xl border border-line bg-card p-4"
            >
              <p className="text-xs text-muted">{formula.chapterTitle}</p>
              <p className="font-semibold">{formula.name}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
