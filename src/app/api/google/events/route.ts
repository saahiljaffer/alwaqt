import { and, eq, sql } from 'drizzle-orm'
import { db, credentials, sessionOwner } from '@/lib/push/auth'
import { reconcile } from '@/lib/push/sync'
import { watches, googleEvents } from '@/lib/schema'
import { eventOverlapsRange } from '@/lib/google-calendar'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (
    request.headers.get('origin') !== process.env.APP_ORIGIN ||
    request.headers.get('x-requested-with') !== 'XMLHttpRequest'
  )
    return new Response(null, { status: 403 })
  const owner = await sessionOwner(request)
  if (!owner) return new Response(null, { status: 401 })
  try {
    const { token } = await credentials(owner.subject)
    await reconcile(owner.subject, token.value)
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 503 })
  }
}
export async function GET(request: Request) {
  const owner = await sessionOwner(request)
  const params = new URL(request.url).searchParams
  if (!owner || owner.subject !== params.get('subject'))
    return new Response(null, { status: 401 })
  const start = params.get('start'),
    end = params.get('end')
  if (!start || !end || !(Date.parse(start) < Date.parse(end)))
    return new Response(null, { status: 400 })
  const active = await db()
    .select()
    .from(watches)
    .where(eq(watches.subject, owner.subject))
  if (
    !active.length ||
    active.some(
      (w) =>
        w.expires <= new Date() || w.windowStart > start || w.windowEnd < end,
    )
  )
    return new Response(null, { status: 409 })
  const rows = await db()
    .select({ event: googleEvents.event })
    .from(googleEvents)
    .where(
      and(
        eq(googleEvents.subject, owner.subject),
        sql`left(${googleEvents.event}->>'start',10)::date <= ${end.slice(
          0,
          10,
        )}::date + 1`,
        sql`left(${googleEvents.event}->>'end',10)::date >= ${start.slice(
          0,
          10,
        )}::date - 1`,
      ),
    )
  const events = rows
    .map((row) => row.event)
    .filter((e) => eventOverlapsRange(e, start, end))
  events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  return Response.json(events, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
