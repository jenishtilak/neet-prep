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
import { useState, type FormEvent } from 'react'
import { useProgress } from '../lib/progress'

const links = [
  { to: '/', label: 'Home', icon: Sparkles },
  { to: '/botany', label: 'Botany', icon: BookOpen },
  { to: '/physics', label: 'Physics', icon: Layers },
  { to: '/ecology', label: 'Ecology', icon: BookOpen },
  { to: '/sprint', label: 'Sprint', icon: Timer },
  { to: '/mistakes', label: 'Mistakes', icon: NotebookPen },
  { to: '/mock', label: 'Mock test', icon: ClipboardList },
  { to: '/flashcards', label: 'Flashcards', icon: Layers },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/progress', label: 'Progress', icon: LineChart },
]

export function Layout() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { syncStatus, simulated, viewerName, signOut } = useProgress()

  function onSearch(event: FormEvent) {
    event.preventDefault()
    const value = query.trim()
    if (!value) return
    navigate(`/search?q=${encodeURIComponent(value)}`)
  }

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2 md:flex-row md:items-center md:justify-between md:gap-3 md:py-3">
          <NavLink to="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-leaf text-lg font-serif text-paper">
              N
            </span>
            <span>
              <span className="block font-serif text-xl leading-none">NEET Prep</span>
              <span className="text-xs text-muted">
                {syncStatus === 'saved'
                  ? simulated
                    ? 'Saved for the local preview viewer'
                    : viewerName
                    ? `Saved for ${viewerName}`
                    : 'Saved to your account'
                  : syncStatus === 'saving'
                    ? 'Saving…'
                    : syncStatus === 'offline'
                      ? 'Saved on this device'
                      : 'Loading progress…'}
              </span>
            </span>
          </NavLink>
          <form onSubmit={onSearch} className="flex min-w-0 flex-1 items-center gap-2 md:max-w-sm">
            <label className="sr-only" htmlFor="global-search">
              Search
            </label>
            <div className="flex w-full items-center gap-2 rounded-full border border-line bg-card px-3 py-2">
              <Search className="h-4 w-4 text-muted" />
              <input
                id="global-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search questions, notes, formulas"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl flex-wrap gap-1 px-3 pb-2">
          {links.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm ${
                    isActive ? 'bg-leaf text-paper' : 'text-ink hover:bg-card'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {link.label}
              </NavLink>
            )
          })}
          {signOut && (
            <button type="button" onClick={signOut} className="rounded-full px-2.5 py-1 text-xs text-ink hover:bg-card sm:px-3 sm:text-sm">
              Sign out
            </button>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 pb-16">
        <Outlet />
      </main>
    </div>
  )
}
