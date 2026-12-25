import { requireIdentity } from '../cursor/identity.js'
import { sql } from '../src/server/db.js'

const MAX_BODY = 2_000_000

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'cache-control': 'private, no-store' },
  })
}

function sameOriginWrite(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  if (site === 'same-origin' || site === 'none') return true
  if (site) return false
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === new URL(request.url).host
  } catch {
    return false
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validState(value: unknown) {
  if (!isRecord(value)) return false
  if (!Array.isArray(value.bookmarks) || value.bookmarks.length > 5000) return false
  if (!isRecord(value.attempts) || Object.keys(value.attempts).length > 8000) return false
  if (!isRecord(value.notesRead)) return false
  if (!Array.isArray(value.flashKnown) || value.flashKnown.length > 5000) return false
  if (!Array.isArray(value.mockHistory) || value.mockHistory.length > 40) return false
  if (value.mistakes != null && (!isRecord(value.mistakes) || Object.keys(value.mistakes).length > 8000)) {
    return false
  }
  if (value.daily != null && (!isRecord(value.daily) || Object.keys(value.daily).length > 800)) return false
  return true
}

export async function GET(request: Request) {
  const identity = await requireIdentity(request)
  if (identity instanceof Response) return identity
  const rows = await sql<{ payload: unknown; updated_at: string }>(
    'select payload, updated_at from student_progress where owner = $1 and stage = $2',
    [identity.sub, identity.stage],
  )
  return json({
    state: rows[0]?.payload ?? null,
    updatedAt: rows[0]?.updated_at ?? null,
    viewerName: identity.name || 'Student',
    simulated: identity.simulated,
  })
}

export async function PUT(request: Request) {
  const identity = await requireIdentity(request)
  if (identity instanceof Response) return identity
  if (!sameOriginWrite(request)) return json({ error: 'forbidden' }, 403)
  const raw = await request.text()
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413)
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'invalid_json' }, 400)
  }
  if (!isRecord(body) || !validState(body.state)) return json({ error: 'invalid_state' }, 400)
  await sql(
    `insert into student_progress (owner, stage, payload, updated_at)
     values ($1, $2, $3::jsonb, now())
     on conflict (owner, stage)
     do update set payload = excluded.payload, updated_at = now()`,
    [identity.sub, identity.stage, JSON.stringify(body.state)],
  )
  return json({ ok: true })
}
