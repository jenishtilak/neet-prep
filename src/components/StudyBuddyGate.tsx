import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  clearStudyBuddySession,
  createAdminPasscode,
  loadNeetAccess,
  readNeetStatus,
  readStudyBuddySession,
  saveNeetAccess,
  saveStudyBuddySession,
  sessionStillAllowed,
  signInAdmin,
  signInStudent,
  type StudyBuddySession,
} from '../lib/studyBuddy'
import { setProgressOwner } from '../lib/storage'
import { ProgressProvider } from '../lib/progress'

export function StudyBuddyGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StudyBuddySession | null>(() => {
    const saved = readStudyBuddySession()
    if (saved?.allowed) setProgressOwner(saved.dataId)
    return saved
  })
  const [mode, setMode] = useState<'loading' | 'setup' | 'login'>('loading')
  const [phone, setPhone] = useState('')
  const [passcode, setPasscode] = useState('')
  const [adminPasscode, setAdminPasscode] = useState('')
  const [adminMode, setAdminMode] = useState(false)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [denied, setDenied] = useState(false)

  useEffect(() => {
    let cancelled = false
    readNeetStatus()
      .then((status) => {
        if (cancelled) return
        setMode(status.adminReady ? 'login' : 'setup')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setMode('login')
        setError(err instanceof Error ? err.message : 'Could not reach NEET Firebase.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function onSetup(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError('')
    try {
      await createAdminPasscode(adminPasscode)
      const next = { dataId: 'admin', admin: true, name: 'Admin', allowed: false }
      saveStudyBuddySession(next)
      setSession(next)
      setAdminPasscode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the admin passcode.')
    } finally {
      setChecking(false)
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError('')
    try {
      if (adminMode) {
        const next = await signInAdmin(adminPasscode)
        if (!next) {
          setError('Incorrect admin passcode.')
          setAdminPasscode('')
          return
        }
        saveStudyBuddySession(next)
        setSession(next)
        return
      }
      const status = await readNeetStatus()
      if (!status.studentEnabled) {
        setDenied(true)
        return
      }
      const next = await signInStudent(phone, passcode)
      if (!next) {
        setError('Incorrect phone number or passcode.')
        setPasscode('')
        return
      }
      const allowed = await sessionStillAllowed(next)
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
      setError(err instanceof Error ? err.message : 'Could not sign in.')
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
          setMode('login')
        }}
      />
    )
  }

  if (denied || (session && !session.allowed && !session.admin)) {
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

  if (!session && mode === 'loading') {
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
        <p className="text-muted">Checking NEET access…</p>
      </main>
    )
  }

  if (!session && mode === 'setup') {
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
        <form onSubmit={onSetup} className="rounded-[2rem] border border-line bg-card p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">First-time setup</p>
          <h1 className="mt-2 font-serif text-4xl">Create admin passcode</h1>
          <p className="mt-2 text-muted">No NEET admin exists yet. Set the admin passcode now. It is stored only as a salted hash.</p>
          <label className="mt-5 block text-sm font-semibold" htmlFor="neet-admin-setup">
            Admin passcode
          </label>
          <input
            id="neet-admin-setup"
            type="password"
            value={adminPasscode}
            onChange={(event) => setAdminPasscode(event.target.value)}
            autoComplete="new-password"
            className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
          />
          {error && <p className="mt-2 text-sm text-clay">{error}</p>}
          <button type="submit" disabled={checking} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-paper disabled:opacity-60">
            {checking ? 'Saving…' : 'Create admin passcode'}
          </button>
        </form>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-4">
        <form onSubmit={onSubmit} className="rounded-[2rem] border border-line bg-card p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Joshi Studies</p>
          <h1 className="mt-2 font-serif text-4xl">NEET Prep</h1>
          {adminMode ? (
            <>
              <p className="mt-2 text-muted">Enter the NEET admin passcode.</p>
              <label className="mt-5 block text-sm font-semibold" htmlFor="neet-admin-passcode">
                Admin passcode
              </label>
              <input
                id="neet-admin-passcode"
                type="password"
                value={adminPasscode}
                onChange={(event) => setAdminPasscode(event.target.value)}
                autoComplete="off"
                className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
            </>
          ) : (
            <>
              <p className="mt-2 text-muted">Enter your phone number and passcode.</p>
              <label className="mt-5 block text-sm font-semibold" htmlFor="neet-login-phone">
                Phone number
              </label>
              <input
                id="neet-login-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="numeric"
                autoComplete="tel"
                className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <label className="mt-4 block text-sm font-semibold" htmlFor="neet-passcode">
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
            </>
          )}
          {error && <p className="mt-2 text-sm text-clay">{error}</p>}
          <button type="submit" disabled={checking} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-paper disabled:opacity-60">
            {checking ? 'Checking…' : adminMode ? 'Open admin' : 'Unlock NEET Prep'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminMode((value) => !value)
            }}
            className="mt-3 w-full rounded-full border border-line px-4 py-2"
          >
            {adminMode ? 'Student sign in' : 'Admin sign in'}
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
      .catch(() => setStatus('Could not read NEET access. Publish the Firestore rules and enable Anonymous Auth first.'))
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
