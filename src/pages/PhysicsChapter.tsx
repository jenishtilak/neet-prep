import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import { loadEcology, loadPhysics } from '../lib/data'
import { Formula, MathText } from '../lib/math'
import { useArrowKeys, useSwipe } from '../lib/touch'
import { useProgress } from '../lib/progress'
import type { PhysicsChapter } from '../lib/types'

type Tab = 'notes' | 'formulas' | 'pages'

export function PhysicsChapterPage({ subject = 'physics' }: { subject?: 'physics' | 'ecology' }) {
  const { chapterId } = useParams()
  const { readPage } = useProgress()
  const [chapter, setChapter] = useState<PhysicsChapter | null>(null)
  const ecology = subject === 'ecology'
  const [tab, setTab] = useState<Tab>('notes')
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [query, setQuery] = useState('')
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const noteFrame = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const load = ecology ? loadEcology : loadPhysics
    load().then((bank) => {
      setChapter(bank.chapters.find((item) => item.id === chapterId) ?? null)
      setPage(1)
      setZoom(1)
      setTab('notes')
    })
  }, [chapterId, ecology])

  useEffect(() => {
    if (chapter && tab === 'pages') readPage(chapter.id, page)
    // readPage identity changes after save; page and chapter are the real triggers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, page, tab])

  const sections = useMemo(() => {
    if (!chapter) return []
    const needle = query.trim().toLowerCase()
    if (!needle) return chapter.sections
    return chapter.sections.filter(
      (section) =>
        section.heading.toLowerCase().includes(needle) || section.body.toLowerCase().includes(needle),
    )
  }, [chapter, query])

  const pageCount = chapter?.pages ?? 0
  const swipeRef = useSwipe<HTMLDivElement>(
    () => setPage((current) => Math.min(current + 1, Math.max(pageCount, 1))),
    () => setPage((current) => Math.max(current - 1, 1)),
    tab === 'pages' && pageCount > 0 && zoom === 1,
  )
  useArrowKeys(
    () => setPage((current) => Math.max(current - 1, 1)),
    () => setPage((current) => Math.min(current + 1, Math.max(pageCount, 1))),
    tab === 'pages' && pageCount > 0,
  )

  useEffect(() => {
    const node = noteFrame.current
    if (!node || tab !== 'pages') return
    const onMove = (event: TouchEvent) => {
      if (event.touches.length === 2 && event.cancelable) event.preventDefault()
    }
    node.addEventListener('touchmove', onMove, { passive: false })
    return () => node.removeEventListener('touchmove', onMove)
  }, [tab, page, chapter])

  if (!chapter) return <p className="text-muted">Loading notes…</p>

  const image = chapter.pageImages[page - 1]

  return (
    <div className="space-y-5">
      <div>
        <Link to={ecology ? '/ecology' : '/physics'} className="neet-tap inline-flex items-center text-sm text-leaf">
          {ecology ? 'Ecology' : 'Physics'}
        </Link>
        <h1 className="font-serif text-4xl">{chapter.title}</h1>
        <p className="mt-2 max-w-3xl text-muted">{chapter.summary}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['notes', 'Study notes'],
            ['formulas', ecology ? 'Key facts' : 'Formula sheet'],
            ['pages', ecology ? 'Original note pages' : 'Original handwritten pages'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`neet-tap rounded-full px-4 py-2 text-sm ${tab === id ? 'bg-leaf text-white' : 'border border-line bg-card'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'notes' && (
        <div className="space-y-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search this chapter"
            className="neet-tap w-full rounded-full border border-line bg-card px-4 py-2"
          />
          {sections.map((section) => (
            <article key={section.heading} className="rounded-3xl border border-line bg-card p-5">
              <h2 className="font-serif text-2xl">{section.heading}</h2>
              <p className="mt-3 leading-relaxed text-[1.05rem]">
                <MathText text={section.body} />
              </p>
            </article>
          ))}
          <article className="rounded-3xl border border-line bg-card p-5">
            <h2 className="font-serif text-2xl">Common NEET traps</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {chapter.traps.map((trap) => (
                <li key={trap}>
                  <MathText text={trap} />
                </li>
              ))}
            </ul>
          </article>
        </div>
      )}

      {tab === 'formulas' && (
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          {chapter.formulas.map((formula) => (
            <article key={formula.name} className="min-w-0 rounded-3xl border border-line bg-card p-5">
              <h2 className="font-serif text-xl">{formula.name}</h2>
              <Formula latex={formula.latex} />
              <p className="text-sm text-muted">{formula.note}</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'pages' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              Page {page} of {chapter.pages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setZoom((value) => Math.max(0.7, value - 0.15))}
                className="grid min-h-11 min-w-11 place-items-center rounded-full border border-line bg-card"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                onClick={() => setZoom((value) => Math.min(2.4, value + 0.15))}
                className="grid min-h-11 min-w-11 place-items-center rounded-full border border-line bg-card"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="grid min-h-11 min-w-11 place-items-center rounded-full border border-line bg-card disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={page === chapter.pages}
                onClick={() => setPage(page + 1)}
                className="grid min-h-11 min-w-11 place-items-center rounded-full border border-line bg-card disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div
            ref={(node) => {
              swipeRef(node)
              noteFrame.current = node
            }}
            className="neet-slide neet-note-frame overflow-auto rounded-3xl border border-line bg-[#efe6d4] p-3"
            style={{ touchAction: zoom > 1 ? 'pan-x pan-y' : 'pan-y' }}
            onTouchStart={(event) => {
              if (event.touches.length !== 2) return
              const [first, second] = [event.touches[0], event.touches[1]]
              const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
              pinch.current = { distance, zoom }
            }}
            onTouchMove={(event) => {
              if (event.touches.length !== 2 || !pinch.current) return
              const [first, second] = [event.touches[0], event.touches[1]]
              const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
              const next = Math.min(2.4, Math.max(0.7, pinch.current.zoom * (distance / pinch.current.distance)))
              setZoom(Number(next.toFixed(2)))
            }}
            onTouchEnd={() => {
              pinch.current = null
            }}
          >
            <img
              src={image}
              alt={`${chapter.title} note page ${page}`}
              loading="lazy"
              className="mx-auto h-auto w-full origin-top"
              style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {chapter.pageImages.map((src, index) => (
              <button
                key={src}
                onClick={() => setPage(index + 1)}
                className={`min-h-11 shrink-0 overflow-hidden rounded-xl border ${
                  page === index + 1 ? 'border-leaf' : 'border-line'
                }`}
                aria-label={`Open page ${index + 1}`}
              >
                {Math.abs(index + 1 - page) <= 2 ? (
                  <img src={src} alt="" loading="lazy" className="h-20 w-14 object-cover object-top" />
                ) : (
                  <span className="grid h-20 w-14 place-items-center text-xs text-muted">{index + 1}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
