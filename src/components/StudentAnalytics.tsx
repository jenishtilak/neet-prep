import { useMemo, useState } from 'react'
import { analyticsModel, formatWhen, type DayPoint } from '../lib/analytics'
import type { BotanyBank, PhysicsBank, ProgressState } from '../lib/types'

export function StudentAnalytics({
  state,
  botany,
  physics,
  ecology,
  studentName,
  updatedAt,
}: {
  state: ProgressState
  botany: BotanyBank
  physics: PhysicsBank
  ecology: PhysicsBank
  studentName: string
  updatedAt?: number | null
}) {
  const model = useMemo(
    () => analyticsModel(state, { botany, physics, ecology }, updatedAt),
    [state, botany, physics, ecology, updatedAt],
  )
  const [range, setRange] = useState<7 | 30>(7)
  const trend = range === 7 ? model.trend7 : model.trend30
  const questionById = useMemo(() => {
    const map = new Map(botany.chapters.flatMap((chapter) => chapter.questions.map((question) => [question.id, question] as const)))
    return map
  }, [botany])

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">Admin</p>
        <h1 className="mt-1 font-serif text-4xl">Student analytics</h1>
        <p className="mt-2 text-muted">Read-only view of {studentName}&apos;s NEET progress.</p>
      </header>

      <section>
        <h2 className="mb-3 font-serif text-2xl">Today at a glance</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Questions today" value={String(model.today.questions)} />
        <Stat
          label="Accuracy today"
          value={model.today.accuracyReady && model.today.accuracy != null ? `${model.today.accuracy}%` : 'Collecting data'}
        />
        <Stat label="Study minutes" value={String(model.today.minutes)} />
        <Stat label="Sprint today" value={model.today.sprintDone ? 'Done' : model.today.sprintStarted ? 'In progress' : 'Not started'} />
        <Stat label="Sprint score" value={model.today.sprintScore == null ? '—' : String(model.today.sprintScore)} />
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Streak</h2>
        <p className="mt-1 text-sm text-muted">
          Current {model.streak.current} day{model.streak.current === 1 ? '' : 's'} · longest {model.streak.longest}
        </p>
        <div className="mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
          {model.calendar.map((day) => (
            <div
              key={day.key}
              title={`${day.key}: ${day.questions} questions`}
              className={`h-6 rounded ${day.questions === 0 ? 'bg-paper' : day.met ? 'bg-leaf' : 'bg-saffron/70'}`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Last 30 days. Green means the daily question goal was met.</p>
      </section>

      <section className="rounded-3xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">Daily trend</h2>
          <div className="flex gap-2">
            {([7, 30] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setRange(count)}
                className={`neet-tap rounded-full px-4 py-2 text-sm ${range === count ? 'bg-leaf text-white' : 'border border-line'}`}
              >
                {count} days
              </button>
            ))}
          </div>
        </div>
        {model.accuracyCollecting && (
          <p className="mt-2 text-sm text-muted">Accuracy is collecting data for days saved before this update.</p>
        )}
        <TrendChart points={trend} />
      </section>

      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Weak chapters</h2>
        <p className="mt-1 text-sm text-muted">Sorted weakest first. Chapters with no attempts sit at the end.</p>
        <div className="mt-4 space-y-3">
          {model.chapters.map((chapter) => (
            <article key={chapter.id} className="rounded-2xl bg-paper p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{chapter.title}</h3>
                <p className="text-sm text-muted">
                  {chapter.attempted} attempted · {chapter.attempted ? `${chapter.accuracy}%` : '—'}
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-card">
                <div
                  className={`h-full ${chapter.accuracy < 50 ? 'bg-clay' : chapter.accuracy < 75 ? 'bg-saffron' : 'bg-leaf'}`}
                  style={{ width: `${chapter.attempted ? chapter.accuracy : 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">Last practised {formatWhen(chapter.lastPractised)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Mistake notebook</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <Stat label="Open mistakes" value={String(model.mistakes.open)} />
          <Stat label="Due · 1 day" value={String(model.mistakes.due1)} />
          <Stat label="Due · 3 day" value={String(model.mistakes.due3)} />
          <Stat label="Due · 7 day" value={String(model.mistakes.due7)} />
        </div>
        <div className="mt-4 space-y-3">
          {model.mistakes.recent.length === 0 && <p className="text-sm text-muted">No open mistakes.</p>}
          {model.mistakes.recent.map((mistake) => {
            const question = questionById.get(mistake.questionId)
            return (
              <article key={mistake.questionId} className="rounded-2xl bg-paper p-3">
                <p className="text-sm">{question ? `Q${question.number}. ${question.stem}` : mistake.questionId}</p>
                <p className="mt-1 text-xs text-muted">
                  Last wrong {formatWhen(mistake.lastWrongAt)} · {mistake.intervalDays}-day review
                </p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Recent activity</h2>
        <p className="mt-1 text-sm text-muted">Last active {formatWhen(model.lastActiveAt)}</p>
        {!model.sessionsReady && <p className="mt-3 text-sm text-muted">Collecting data. Sessions are recorded from this update onward.</p>}
        {model.sessionsReady && model.sessions.length === 0 && <p className="mt-3 text-sm text-muted">No sessions recorded yet.</p>}
        <div className="mt-3 space-y-2">
          {model.sessions.map((session) => (
            <p key={session.id} className="rounded-2xl bg-paper px-3 py-2 text-sm">
              {formatWhen(session.startedAt)} · {session.questions} questions · {session.minutes} min
            </p>
          ))}
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <Stat
          label="Botany MCQs"
          value={`${model.subjects.botanyAttempted} / ${model.subjects.botanyTotal}`}
        />
        <Stat label="Physics notes viewed" value={`${model.subjects.physics.viewed} / ${model.subjects.physics.total}`} />
        <Stat label="Ecology notes viewed" value={`${model.subjects.ecology.viewed} / ${model.subjects.ecology.total}`} />
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-serif text-3xl">{value}</p>
    </div>
  )
}

function TrendChart({ points }: { points: DayPoint[] }) {
  const maxQuestions = Math.max(1, ...points.map((point) => point.questions))
  const maxMinutes = Math.max(1, ...points.map((point) => point.minutes))
  return (
    <div className="mt-4 space-y-4">
      <ChartRow label="Questions" points={points} max={maxQuestions} value={(point) => point.questions} tone="bg-leaf" />
      <ChartRow
        label="Accuracy %"
        points={points}
        max={100}
        value={(point) => (point.accuracyReady ? (point.accuracy ?? 0) : 0)}
        tone="bg-saffron"
        missing={(point) => point.questions > 0 && !point.accuracyReady}
      />
      <ChartRow label="Minutes" points={points} max={maxMinutes} value={(point) => point.minutes} tone="bg-clay" />
    </div>
  )
}

function ChartRow({
  label,
  points,
  max,
  value,
  tone,
  missing,
}: {
  label: string
  points: DayPoint[]
  max: number
  value: (point: DayPoint) => number
  tone: string
  missing?: (point: DayPoint) => boolean
}) {
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 flex h-24 items-end gap-1">
        {points.map((point) => {
          const amount = value(point)
          const height = Math.max(amount > 0 ? 8 : 2, Math.round((amount / max) * 88))
          return (
            <div
              key={point.key}
              title={`${point.key}: ${missing?.(point) ? 'collecting data' : amount}`}
              className={`min-w-0 flex-1 rounded-t ${missing?.(point) ? 'bg-line' : tone}`}
              style={{ height: `${height}px` }}
            />
          )
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{points[0]?.key.slice(5)}</span>
        <span>{points[points.length - 1]?.key.slice(5)}</span>
      </div>
    </div>
  )
}
