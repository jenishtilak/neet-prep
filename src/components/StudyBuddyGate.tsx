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
  loadNeetProgressRecord,
  NeetProgressDenied,
  type StudyBuddySession,
} from '../lib/studyBuddy'
import { setProgressOwner } from '../lib/storage'
import { ProgressProvider } from '../lib/progress'
import { loadBotany, loadEcology, loadPhysics } from '../lib/data'
import { StudentAnalytics } from './StudentAnalytics'
import type { BotanyBank, PhysicsBank, ProgressState } from '../lib/types'

export function StudyBuddyGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StudyBuddySession | null>(() => {
    const saved = readStudyBuddySession()
    if (saved?.allowed) setProgressOwner(saved.dataId)
    return saved
  })
  const [mode, setMode] = useState<'loading' | 'setup' | 'login'>('loading')
  const [passcode, setPasscode] = useState('')
  const [adminPasscode, setAdminPasscode] = useState('')
  const [adminMode, setAdminMode] = useState(false)
  const [showPasscode, setShowPasscode] = useState(false)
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
          setError('Incorrect passcode. Please try again.')
          setAdminPasscode('')
          return
        }
        saveStudyBuddySession(next)
        setSession(next)
        return
      }
      const next = await signInStudent(passcode)
      if (!next) {
        setError('Incorrect passcode. Please try again.')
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
      <main className="neet-welcome">
        <div className="neet-welcome-shell">
          <div className="neet-welcome-icon" aria-hidden="true">📚</div>
          <h1 className="neet-welcome-title">NEET Prep</h1>
          <p className="neet-welcome-sub">You do not have access to NEET Prep.</p>
          <button
            type="button"
            onClick={() => {
              clearStudyBuddySession()
              setProgressOwner('')
              setDenied(false)
              setSession(null)
            }}
            className="neet-welcome-btn"
          >
            Back to sign in
          </button>
        </div>
      </main>
    )
  }

  if (!session && mode === 'loading') {
    return (
      <main className="neet-welcome">
        <p className="neet-welcome-sub">Getting your desk ready…</p>
      </main>
    )
  }

  if (!session && mode === 'setup') {
    return (
      <main className="neet-welcome">
        <form onSubmit={onSetup} className="neet-welcome-shell">
          <div className="neet-welcome-icon" aria-hidden="true">📚</div>
          <h1 className="neet-welcome-title">NEET Prep</h1>
          <p className="neet-welcome-sub">No NEET admin exists yet. Set the admin passcode now.</p>
          <div className="neet-welcome-card">
            <p className="neet-welcome-card-title">🔒 Create admin passcode</p>
            <PasscodeField
              id="neet-admin-setup"
              value={adminPasscode}
              visible={showPasscode}
              placeholder="Enter your passcode"
              onChange={setAdminPasscode}
              onToggle={() => setShowPasscode((value) => !value)}
            />
            <p className="neet-welcome-error">{error}</p>
            <button type="submit" disabled={checking} className="neet-welcome-btn">
              {checking ? 'Checking…' : 'Create admin passcode'}
            </button>
          </div>
        </form>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="neet-welcome">
        <form onSubmit={onSubmit} className="neet-welcome-shell">
          <div className="neet-welcome-icon" aria-hidden="true">{adminMode ? '✓' : '🍃'}</div>
          <h1 className="neet-welcome-title">{adminMode ? 'Admin Console' : 'NEET Prep'}</h1>
          <p className="neet-welcome-sub">
            {adminMode ? 'View student analytics & manage passcode' : 'Botany, Ecology & Physics · Personal Study'}
          </p>
          <div className="neet-welcome-card">
            <p className="neet-welcome-card-title">{adminMode ? 'Admin Passcode' : 'Student Passcode'}</p>
            {adminMode ? (
              <PasscodeField
                id="neet-admin-passcode"
                value={adminPasscode}
                visible={showPasscode}
                placeholder="Enter your passcode"
                onChange={(value) => {
                  setAdminPasscode(value)
                  setError('')
                }}
                onToggle={() => setShowPasscode((value) => !value)}
              />
            ) : (
              <PasscodeField
                id="neet-passcode"
                value={passcode}
                visible={showPasscode}
                placeholder="Enter your passcode"
                onChange={(value) => {
                  setPasscode(value)
                  setError('')
                }}
                onToggle={() => setShowPasscode((value) => !value)}
              />
            )}
            <p className="neet-welcome-hint">{adminMode ? 'Private tutor / parent access only' : 'Numeric keypad · Enter your passcode'}</p>
            <p className="neet-welcome-error">{error}</p>
            <button type="submit" disabled={checking} className="neet-welcome-btn">
              {checking ? 'Checking…' : adminMode ? 'Sign in to Admin' : 'Unlock Study Space'}
            </button>
          </div>
          <button
            type="button"
            className="neet-welcome-admin"
            onClick={() => {
              setAdminMode((value) => !value)
              setError('')
              setShowPasscode(false)
            }}
          >
            {adminMode ? '← Back to Student Login' : 'Admin sign in →'}
          </button>
          <p className="neet-welcome-footer">Progress, streaks & mistake reviews sync automatically</p>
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

function PasscodeField({
  id,
  value,
  visible,
  placeholder,
  onChange,
  onToggle,
}: {
  id: string
  value: string
  visible: boolean
  placeholder: string
  onChange: (value: string) => void
  onToggle: () => void
}) {
  return (
    <div className="neet-welcome-input-wrap">
      <span className="neet-welcome-input-icon" aria-hidden="true">🔑</span>
      <input
        id={id}
        className="neet-welcome-input"
        type={visible ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        maxLength={20}
        inputMode="numeric"
        autoComplete="off"
        aria-label="Passcode"
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="button" className="neet-welcome-toggle" onClick={onToggle} title="Show/hide" aria-label={visible ? 'Hide passcode' : 'Show passcode'}>
        {visible ? '🙈' : '👁'}
      </button>
    </div>
  )
}

function NeetAdminBar({ onSignOut }: { onSignOut: () => void }) {
  const [passcode, setPasscode] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [status, setStatus] = useState('Loading the NEET access record…')
  const [saving, setSaving] = useState(false)
  const [analytics, setAnalytics] = useState<'loading' | 'none' | 'blocked' | 'ready'>('loading')
  const [studentName, setStudentName] = useState('Student')
  const [progress, setProgress] = useState<ProgressState | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [banks, setBanks] = useState<{ botany: BotanyBank; physics: PhysicsBank; ecology: PhysicsBank } | null>(null)
  const [analyticsError, setAnalyticsError] = useState('')

  useEffect(() => {
    loadNeetAccess()
      .then(async (record) => {
        if (!record) {
          setStatus('No NEET student is set yet.')
          setAnalytics('none')
          return
        }
        setEnabled(record.enabled)
        setStudentName(record.name || 'Student')
        setStatus(record.enabled ? 'NEET access is enabled.' : 'NEET access is disabled.')
        try {
          const [loaded, botany, physics, ecology] = await Promise.all([
            loadNeetProgressRecord(record.dataId),
            loadBotany(),
            loadPhysics(),
            loadEcology(),
          ])
          setBanks({ botany, physics, ecology })
          setProgress(loaded?.state ?? null)
          setUpdatedAt(loaded?.updatedAt ?? null)
          setAnalytics('ready')
        } catch (err) {
          setAnalytics('blocked')
          setAnalyticsError(
            err instanceof NeetProgressDenied
              ? 'Student progress cannot be read until the updated Firestore rules are published.'
              : err instanceof Error
                ? err.message
                : 'Could not load student progress.',
          )
        }
      })
      .catch(() => {
        setStatus('Could not read NEET access. Publish the Firestore rules and enable Anonymous Auth first.')
        setAnalytics('blocked')
      })
  }, [])

  async function onSave(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      await saveNeetAccess({ passcode, enabled })
      setPasscode('')
      setStatus(enabled ? 'Saved. NEET access is enabled.' : 'Saved. NEET access is disabled.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save NEET access.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{status}</p>
        <button type="button" onClick={onSignOut} className="neet-tap rounded-full border border-line px-4 py-2">
          Sign out
        </button>
      </div>
      {analytics === 'loading' && <p className="text-muted">Loading student analytics…</p>}
      {analytics === 'none' && (
        <section className="rounded-[2rem] border border-line bg-card p-6">
          <h1 className="font-serif text-4xl">Student analytics</h1>
          <p className="mt-3 text-muted">No student set up yet.</p>
        </section>
      )}
      {analytics === 'blocked' && (
        <section className="rounded-[2rem] border border-line bg-card p-6">
          <h1 className="font-serif text-4xl">Student analytics</h1>
          <p className="mt-3 text-clay">{analyticsError || 'Could not load student progress.'}</p>
        </section>
      )}
      {analytics === 'ready' && banks && progress && (
        <StudentAnalytics
          state={progress}
          botany={banks.botany}
          physics={banks.physics}
          ecology={banks.ecology}
          studentName={studentName}
          updatedAt={updatedAt}
        />
      )}
      {analytics === 'ready' && banks && !progress && (
        <section className="rounded-[2rem] border border-line bg-card p-6">
          <h1 className="font-serif text-4xl">Student analytics</h1>
          <p className="mt-3 text-muted">This student has not saved any progress yet.</p>
        </section>
      )}
      <form onSubmit={onSave} className="mt-6 rounded-[2rem] border border-line bg-card p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Access</p>
        <h2 className="mt-2 font-serif text-3xl">NEET access</h2>
        <label className="mt-4 block text-sm font-semibold" htmlFor="neet-student-passcode">
          New passcode
        </label>
        <input
          id="neet-student-passcode"
          type="password"
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          autoComplete="off"
          inputMode="numeric"
          placeholder="Leave blank to keep the current passcode"
          className="neet-tap mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3"
        />
        <label className="mt-4 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
          Access enabled
        </label>
        <button type="submit" disabled={saving} className="mt-4 w-full rounded-full bg-leaf px-4 py-3 text-white disabled:opacity-60">
          {saving ? 'Saving…' : 'Save access'}
        </button>
      </form>
    </main>
  )
}
