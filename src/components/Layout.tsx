import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, House, LineChart, NotebookPen, Search, Timer } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useProgress } from '../lib/progress'

const desktopLinks = [
  { to: '/', label: 'Home' },
  { to: '/botany', label: 'Practice' },
  { to: '/sprint', label: 'Sprint' },
  { to: '/physics', label: 'Notes' },
  { to: '/ecology', label: 'Ecology' },
  { to: '/mistakes', label: 'Mistakes' },
  { to: '/mock', label: 'Mock' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/bookmarks', label: 'Bookmarks' },
  { to: '/progress', label: 'Progress' },
]

const mobileLinks = [
  { to: '/', label: 'Home', icon: House, match: (path: string) => path === '/' },
  { to: '/botany', label: 'Practice', icon: NotebookPen, match: (path: string) => path.startsWith('/botany') || path.startsWith('/practice') },
  { to: '/sprint', label: 'Sprint', icon: Timer, match: (path: string) => path.startsWith('/sprint') },
  { to: '/physics', label: 'Notes', icon: BookOpen, match: (path: string) => path.startsWith('/physics') || path.startsWith('/ecology') },
  { to: '/progress', label: 'Progress', icon: LineChart, match: (path: string) => path.startsWith('/progress') },
]

export function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const pullStart = useRef<number | null>(null)
  const { signOut } = useProgress()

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

  return (
    <div className="min-h-svh pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-line bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <NavLink to="/" className="flex min-h-12 items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-leaf text-lg font-bold text-white">N</span>
            <span className="text-lg font-bold text-ink">NEET Prep</span>
          </NavLink>
          <form onSubmit={onSearch} className="order-3 flex w-full min-w-0 items-center gap-2 md:order-none md:ml-auto md:w-auto md:flex-1 md:max-w-sm">
            <label className="sr-only" htmlFor="global-search">
              Search
            </label>
            <div className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-line bg-paper px-3">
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
            <button type="button" onClick={signOut} className="neet-tap ml-auto rounded-xl px-3 text-sm text-ink md:ml-0">
              Sign out
            </button>
          )}
        </div>
        {refreshing && <p className="px-4 pb-2 text-xs text-muted">Refreshing…</p>}
        <nav className="mx-auto hidden max-w-6xl flex-wrap gap-1 px-3 pb-3 md:flex" aria-label="Main">
          {desktopLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-12 shrink-0 items-center rounded-xl px-3 text-sm font-semibold ${
                  isActive ? 'bg-leaf text-white' : 'text-ink hover:bg-paper'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        <Outlet />
      </main>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Main sections"
      >
        <div className="grid h-[72px] grid-cols-5">
          {mobileLinks.map((link) => {
            const Icon = link.icon
            const active = link.match(location.pathname)
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
              >
                <span className={`grid h-8 w-12 place-items-center rounded-full ${active ? 'bg-[#ecfdf5] text-leaf' : 'text-muted'}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className={active ? 'text-leaf' : 'text-muted'}>{link.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
