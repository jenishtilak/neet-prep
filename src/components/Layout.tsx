import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Bookmark,
  ClipboardList,
  Layers,
  LineChart,
  NotebookPen,
  Search,
  Sparkles,
  Timer,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useProgress } from '../lib/progress'

const links = [
  { to: '/', label: 'Home', icon: Sparkles },
  { to: '/botany', label: 'Botany', icon: BookOpen },
  { to: '/physics', label: 'Physics', icon: Layers },
  { to: '/ecology', label: 'Ecology', icon: BookOpen },
  { to: '/sprint', label: 'Sprint', icon: Timer },
  { to: '/mistakes', label: 'Mistakes', icon: NotebookPen },
  { to: '/mock', label: 'Mock', icon: ClipboardList },
  { to: '/flashcards', label: 'Cards', icon: Layers },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
  { to: '/progress', label: 'Progress', icon: LineChart },
]

const mobileLinks = links.filter((link) => ['/', '/botany', '/sprint', '/mistakes', '/progress'].includes(link.to))

export function Layout() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const sheetStart = useRef<number | null>(null)
  const pullStart = useRef<number | null>(null)
  const { syncStatus, simulated, viewerName, signOut } = useProgress()

  function onSearch(event: FormEvent) {
    event.preventDefault()
    const value = query.trim()
    if (!value) return
    navigate(`/search?q=${encodeURIComponent(value)}`)
  }

  useEffect(() => {
    function onStart(event: TouchEvent) {
      if (window.scrollY <= 0) pullStart.current = event.touches[0]?.clientY ?? null
      else pullStart.current = null
    }
    function onEnd(event: TouchEvent) {
      if (pullStart.current == null) return
      const dy = (event.changedTouches[0]?.clientY ?? 0) - pullStart.current
      pullStart.current = null
      if (dy > 72 && window.scrollY <= 0) {
        setRefreshing(true)
        window.location.reload()
      }
    }
    let swipeStart: { x: number; y: number } | null = null
    function onSwipeStart(event: TouchEvent) {
      if (event.touches.length !== 1) {
        swipeStart = null
        return
      }
      swipeStart = { x: event.touches[0].clientX, y: event.touches[0].clientY }
    }
    function onSwipeMove(event: TouchEvent) {
      if (!swipeStart || event.touches.length !== 1) return
      const target = event.target
      if (target instanceof Element && target.closest('.overflow-x-auto, .neet-note-frame')) return
      const dx = event.touches[0].clientX - swipeStart.x
      const dy = event.touches[0].clientY - swipeStart.y
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15 && event.cancelable) {
        event.preventDefault()
      }
    }
    function onSwipeEnd() {
      swipeStart = null
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchstart', onSwipeStart, { passive: true })
    window.addEventListener('touchmove', onSwipeMove, { passive: false })
    window.addEventListener('touchend', onSwipeEnd)
    window.addEventListener('touchcancel', onSwipeEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchstart', onSwipeStart)
      window.removeEventListener('touchmove', onSwipeMove)
      window.removeEventListener('touchend', onSwipeEnd)
      window.removeEventListener('touchcancel', onSwipeEnd)
    }
  }, [])

  const status =
    syncStatus === 'saved'
      ? simulated
        ? 'Saved for the local preview viewer'
        : viewerName
          ? `Saved for ${viewerName}`
          : 'Saved to your account'
      : syncStatus === 'saving'
        ? 'Saving…'
        : syncStatus === 'offline'
          ? 'Saved on this device'
          : 'Loading progress…'

  return (
    <div className="min-h-svh pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2 md:py-3">
          <NavLink to="/" className="flex min-h-11 items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-leaf text-lg font-serif text-paper">N</span>
            <span>
              <span className="block font-serif text-xl leading-none">NEET Prep</span>
              <span className="text-xs text-muted">{refreshing ? 'Refreshing…' : status}</span>
            </span>
          </NavLink>
          <form onSubmit={onSearch} className="order-3 flex w-full min-w-0 items-center gap-2 md:order-none md:ml-auto md:w-auto md:flex-1 md:max-w-sm">
            <label className="sr-only" htmlFor="global-search">
              Search
            </label>
            <div className="flex min-h-11 w-full items-center gap-2 rounded-full border border-line bg-card px-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                id="global-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search questions, notes, formulas"
                className="w-full bg-transparent text-base outline-none"
              />
            </div>
          </form>
          {signOut && (
            <button type="button" onClick={signOut} className="ml-auto min-h-11 rounded-full px-3 text-sm text-ink md:ml-0">
              Sign out
            </button>
          )}
        </div>
        <nav className="mx-auto hidden max-w-6xl flex-wrap gap-1 px-3 pb-2 md:flex" aria-label="Main">
          {links.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm ${
                    isActive ? 'bg-leaf text-paper' : 'text-ink hover:bg-card'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </NavLink>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        <Outlet />
      </main>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Main sections"
      >
        <div className="grid grid-cols-6">
          {mobileLinks.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
                    isActive ? 'text-leaf' : 'text-muted'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                {link.label}
              </NavLink>
            )
          })}
          <button
            type="button"
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted"
            aria-label="More sections"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <Layers className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-ink/40 md:hidden" onClick={() => setMoreOpen(false)}>
          <div
            role="dialog"
            aria-label="More sections"
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
            onClick={(event) => event.stopPropagation()}
            onTouchStart={(event) => {
              sheetStart.current = event.touches[0]?.clientY ?? null
            }}
            onTouchEnd={(event) => {
              if (sheetStart.current == null) return
              const dy = (event.changedTouches[0]?.clientY ?? 0) - sheetStart.current
              sheetStart.current = null
              if (dy > 48) setMoreOpen(false)
            }}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
            <div className="grid grid-cols-2 gap-2">
              {links
                .filter((link) => !mobileLinks.includes(link))
                .map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMoreOpen(false)}
                    className="flex min-h-12 items-center rounded-2xl border border-line px-3 text-sm"
                  >
                    {link.label === 'Cards' ? 'Flashcards' : link.label === 'Saved' ? 'Bookmarks' : link.label}
                  </NavLink>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
