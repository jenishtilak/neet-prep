import { useEffect, useMemo, useRef, useState } from 'react'
import { loadBotanyFlashcards, loadEcology, loadPhysics } from '../lib/data'
import { MathText } from '../lib/math'
import { useSwipe } from '../lib/touch'
import { useProgress } from '../lib/progress'
import type { Flashcard } from '../lib/types'

export function FlashcardsPage() {
  const { state, knowFlash, reviewFlash } = useProgress()
  const [cards, setCards] = useState<Flashcard[]>([])
  const [subject, setSubject] = useState<'All' | 'Botany' | 'Physics' | 'Ecology'>('All')
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const deckLengthRef = useRef(0)
  const flipRef = useRef<() => void>(() => {})

  useEffect(() => {
    Promise.all([loadBotanyFlashcards(), loadPhysics(), loadEcology()]).then(([botany, physics, ecology]) => {
      const noteCards = (bank: typeof physics, subjectName: string) =>
        bank.chapters.flatMap((chapter) =>
          chapter.flashcards.map((card, cardIndex) => ({
            ...card,
            id: `${chapter.id}-f${cardIndex + 1}`,
            subject: subjectName,
            chapterId: chapter.id,
          })),
        )
      setCards([...botany, ...noteCards(physics, 'Physics'), ...noteCards(ecology, 'Ecology')])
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

  const known = card?.id ? state.flashKnown.includes(card.id) : false

  function flipCard() {
    if (!flipped) reviewFlash()
    setFlipped((value) => !value)
  }

  function go(next: number) {
    setIndex(next)
    setFlipped(false)
  }

  deckLengthRef.current = deck.length
  flipRef.current = flipCard

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIndex((current) => Math.min(current + 1, Math.max(deckLengthRef.current - 1, 0)))
        setFlipped(false)
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((current) => Math.max(current - 1, 0))
        setFlipped(false)
        return
      }
      if (event.key === ' ' || event.key === 'Enter') {
        const control = target instanceof HTMLElement ? target.closest('button, a') : null
        if (control) {
          // Space would otherwise scroll, and preventDefault also cancels the button click.
          if (event.key === ' ') {
            event.preventDefault()
            if (control instanceof HTMLElement) control.click()
          }
          return
        }
        if (event.key === ' ') event.preventDefault()
        flipRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const swipeRef = useSwipe<HTMLButtonElement>(
    () => go(Math.min(index + 1, Math.max(deck.length - 1, 0))),
    () => go(Math.max(index - 1, 0)),
    Boolean(card),
  )

  if (!card) return <p className="text-muted">Loading flashcards…</p>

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
        {(['All', 'Botany', 'Physics', 'Ecology'] as const).map((item) => (
          <button
            key={item}
            onClick={() => setSubject(item)}
            className={`neet-tap rounded-full px-4 py-2 text-sm ${
              subject === item ? 'bg-leaf text-white' : 'border border-line bg-card'
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      <button
        ref={swipeRef}
        onClick={flipCard}
        className="neet-slide neet-swipe h-80 w-full overflow-auto rounded-[2rem] border border-line bg-card p-6 text-left shadow-sm md:h-96 md:p-8"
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
          onClick={() => go(index - 1)}
          className="min-h-11 rounded-full border border-line px-4 py-2 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          onClick={() => card.id && knowFlash(card.id)}
          className={`min-h-11 rounded-full px-4 py-2 ${known ? 'bg-leaf text-white' : 'border border-line'}`}
        >
          {known ? 'Known' : 'Mark known'}
        </button>
        <button
          disabled={index >= deck.length - 1}
          onClick={() => go(index + 1)}
          className="min-h-11 rounded-full bg-leaf px-4 py-2 text-white disabled:opacity-40"
        >
          Next
        </button>
      </div>
      <p className="text-center text-sm text-muted">Swipe or use ← / → · tap to flip</p>
    </div>
  )
}
