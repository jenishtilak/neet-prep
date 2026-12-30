import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  clearStudyBuddySession,
  readStudyBuddySession,
  saveStudyBuddySession,
  loadNeetAccess,
  saveNeetAccess,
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
      if (next.admin) {
        saveStudyBuddySession(next)
        setSession(next)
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

  if (session?.admin) {
    return (
      <NeetAdminBar
        onSignOut={() => {
          clearStudyBuddySession()
          setProgressOwner('')
          setSession(null)
        }}
      />
    )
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
          <p className="mt-2 text-muted">Enter your passcode.</p>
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

function NeetAdminBar({ onSignOut }: { onSignOut: () => void }) {
  const [phone, setPhone] = useState('')
  const [passcode, setPasscode] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [status, setStatus] = useState('Loading the NEET access record…')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadNeetAccess()
      .then((record) => {
        if (!record) {
          setStatus('No NEET student is set yet.')
          return
        }
        setPhone(record.phone)
        setEnabled(record.enabled)
        setStatus(record.enabled ? 'NEET access is enabled.' : 'NEET access is disabled.')
      })
      .catch(() => setStatus('Could not read neetAccess. Publish the Firestore rules first.'))
  }, [])

  async function onSave(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      await saveNeetAccess({ phone, passcode, enabled })
      setPasscode('')
      setStatus(enabled ? 'Saved. NEET access is enabled.' : 'Saved. NEET access is disabled.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save NEET access.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
      <form onSubmit={onSave} className="rounded-[2rem] border border-line bg-card p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Admin</p>
        <h1 className="mt-2 font-serif text-4xl">NEET access</h1>
        <p className="mt-2 text-sm text-muted">{status}</p>
        <label className="mt-4 block text-sm font-semibold" htmlFor="neet-phone">
          Student phone
        </label>
        <input
          id="neet-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="numeric"
          autoComplete="off"
          className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="neet-student-passcode">
          New passcode
        </label>
        <input
          id="neet-student-passcode"
          type="password"
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          autoComplete="off"
          placeholder="Leave blank to keep the current passcode"
          className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
        />
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
          Access enabled
        </label>
        <button type="submit" disabled={saving} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-paper disabled:opacity-60">
          {saving ? 'Saving…' : 'Save access'}
        </button>
        <button type="button" onClick={onSignOut} className="mt-3 w-full rounded-full border border-line px-4 py-2">
          Sign out
        </button>
      </form>
    </main>
  )
}
