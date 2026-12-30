import { useState, type FormEvent, type ReactNode } from 'react'
import {
  clearStudyBuddySession,
  readStudyBuddySession,
  saveStudyBuddySession,
  sessionStillAllowed,
  signInWithStudyBuddyPasscode,
  type StudyBuddySession,
} from '../lib/studyBuddy'
import { setProgressOwner } from '../lib/storage'
import { ProgressProvider } from '../lib/progress'

export function StudyBuddyGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StudyBuddySession | null>(() => {
    const saved = readStudyBuddySession()
    if (saved) setProgressOwner(saved.dataId)
    return saved
  })
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [denied, setDenied] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError('')
    try {
      const next = await signInWithStudyBuddyPasscode(passcode)
      if (!next) {
        setError('Incorrect passcode. Please try again.')
        setPasscode('')
        return
      }
      const allowed = next.allowed && (await sessionStillAllowed(next))
      const decided = { ...next, allowed }
      saveStudyBuddySession(decided)
      if (!allowed) {
        setDenied(true)
        setSession(decided)
        return
      }
      setProgressOwner(decided.dataId)
      setSession(decided)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check the passcode.')
    } finally {
      setChecking(false)
    }
  }

  if (denied || (session && !session.allowed)) {
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
        <section className="rounded-[2rem] border border-line bg-card p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Joshi Studies</p>
          <h1 className="mt-2 font-serif text-4xl">No access</h1>
          <p className="mt-3 text-muted">You do not have access to NEET Prep.</p>
          <button
            type="button"
            onClick={() => {
              clearStudyBuddySession()
              setProgressOwner('')
              setDenied(false)
              setSession(null)
            }}
            className="mt-4 rounded-full bg-leaf px-4 py-2 text-paper"
          >
            Back to sign in
          </button>
        </section>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
        <form onSubmit={onSubmit} className="rounded-[2rem] border border-line bg-card p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Joshi Studies</p>
          <h1 className="mt-2 font-serif text-4xl">NEET Prep</h1>
          <p className="mt-2 text-muted">Enter the same passcode you use for Study Buddy.</p>
          <label className="mt-5 block text-sm font-semibold" htmlFor="neet-passcode">
            Passcode
          </label>
          <input
            id="neet-passcode"
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoComplete="off"
            className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
          />
          {error && <p className="mt-2 text-sm text-clay">{error}</p>}
          <button
            type="submit"
            disabled={checking}
            className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-paper disabled:opacity-60"
          >
            {checking ? 'Checking…' : 'Unlock NEET Prep'}
          </button>
        </form>
      </main>
    )
  }

  return (
    <ProgressProvider
      key={session.dataId}
      viewerName={session.name}
      onSignOut={() => {
        clearStudyBuddySession()
        setProgressOwner('')
        setSession(null)
      }}
    >
      {children}
    </ProgressProvider>
  )
}
