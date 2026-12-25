import { useEffect, useMemo, useState } from 'react'
import { loadBotanyFlashcards, loadPhysics } from '../lib/data'
import { MathText } from '../lib/math'
import { useProgress } from '../lib/progress'
import type { Flashcard } from '../lib/types'

export function FlashcardsPage() {
  const { state, knowFlash, reviewFlash } = useProgress()
  const [cards, setCards] = useState<Flashcard[]>([])
  const [subject, setSubject] = useState<'All' | 'Botany' | 'Physics'>('All')
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    Promise.all([loadBotanyFlashcards(), loadPhysics()]).then(([botany, physics]) => {
      const physicsCards = physics.chapters.flatMap((chapter) =>
        chapter.flashcards.map((card, cardIndex) => ({
          ...card,
          id: `${chapter.id}-f${cardIndex + 1}`,
          subject: 'Physics',
          chapterId: chapter.id,
        })),
      )
      setCards([...botany, ...physicsCards])
    })
  }, [])

  const deck = useMemo(
    () => cards.filter((card) => subject === 'All' || card.subject === subject),
    [cards, subject],
  )
  const card = deck[index]

  useEffect(() => {
    setIndex(0)
    setFlipped(false)
  }, [subject])

  if (!card) return <p className="text-muted">Loading flashcards…</p>

  const known = card.id ? state.flashKnown.includes(card.id) : false

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-saffron">Quick revision</p>
        <h1 className="font-serif text-4xl">Flashcards</h1>
        <p className="mt-2 text-muted">
          {deck.length} cards · {state.flashKnown.length} marked known
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        {(['All', 'Botany', 'Physics'] as const).map((item) => (
          <button
            key={item}
            onClick={() => setSubject(item)}
            className={`rounded-full px-4 py-2 text-sm ${
              subject === item ? 'bg-leaf text-paper' : 'border border-line bg-card'
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          setFlipped((value) => {
            if (!value) reviewFlash()
            return !value
          })
        }}
        className="min-h-64 w-full rounded-[2rem] border border-line bg-card p-8 text-left shadow-sm"
      >
        <p className="text-xs uppercase tracking-wide text-muted">
          {flipped ? 'Answer' : 'Prompt'} · {index + 1} / {deck.length}
        </p>
        <p className="mt-4 font-serif text-3xl leading-snug">
          <MathText text={flipped ? card.back : card.front} />
        </p>
        <p className="mt-6 text-sm text-muted">Tap to flip</p>
      </button>
      <div className="flex flex-wrap justify-between gap-2">
        <button
          disabled={index === 0}
          onClick={() => {
            setIndex(index - 1)
            setFlipped(false)
          }}
          className="rounded-full border border-line px-4 py-2 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          onClick={() => card.id && knowFlash(card.id)}
          className={`rounded-full px-4 py-2 ${known ? 'bg-leaf text-paper' : 'border border-line'}`}
        >
          {known ? 'Known' : 'Mark known'}
        </button>
        <button
          disabled={index >= deck.length - 1}
          onClick={() => {
            setIndex(index + 1)
            setFlipped(false)
          }}
          className="rounded-full bg-leaf px-4 py-2 text-paper disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  )
}
