import { randomUUID } from 'node:crypto'
import { and, eq, sql, inArray } from 'drizzle-orm'
import { googleAccounts, googleEvents, watches } from '../schema'
import { channelToken, credentials, db } from './auth'
import {
  listCalendars,
  toCalendarEvent,
  eventOverlapsRange,
  type EventPage,
} from '../google-calendar'

type Watch = typeof watches.$inferSelect
type Tx = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]
const base = 'https://www.googleapis.com/calendar/v3'
const day = 86400000
function endpoint(id: string) {
  return id
    ? `${base}/calendars/${encodeURIComponent(id)}/events`
    : `${base}/users/me/calendarList`
}
function google(url: string, access: string, body?: object) {
  return fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + access,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
}
async function stop(watch: Watch, access: string) {
  // Expired channels also stop delivering on their own.
  await google(base + '/channels/stop', access, {
    id: watch.id,
    resourceId: watch.resource,
  }).catch(() => {})
}
async function subscribe(
  subject: string,
  calendar: string,
  name: string,
  access: string,
  old?: Watch,
): Promise<Watch> {
  const id = randomUUID()
  const result = await google(endpoint(calendar) + '/watch', access, {
    id,
    type: 'web_hook',
    address: new URL('/api/google/webhook', process.env.GOOGLE_WEBHOOK_ORIGIN)
      .href,
    token: channelToken(id),
    params: { ttl: '604800' },
  })
  if (!result.ok) throw new Error('Watch unavailable')
  const info = await result.json()
  if (
    info.id !== id ||
    !info.resourceId ||
    !(Number(info.expiration) > Date.now())
  )
    throw new Error('Invalid channel')
  const year = new Date().getUTCFullYear()
  const windowStart = new Date(Date.UTC(year - 1, 0, 1)).toISOString()
  const windowEnd = new Date(Date.UTC(year + 2, 0, 1)).toISOString()
  const cursor =
    old?.windowStart === windowStart && old.name === name ? old.cursor : null
  return {
    subject,
    calendar,
    name,
    id,
    resource: info.resourceId,
    expires: new Date(Number(info.expiration)),
    cursor,
    windowStart,
    windowEnd,
  }
}

function whereEvents(w: Watch) {
  return and(
    eq(googleEvents.subject, w.subject),
    eq(googleEvents.calendar, w.calendar),
  )
}

async function pull(
  tx: Tx,
  w: Watch,
  access: string,
  reset = false,
): Promise<void> {
  const cursor = reset ? null : w.cursor
  const query = new URLSearchParams({
    singleEvents: 'true',
    maxResults: '1000',
    fields:
      'nextPageToken,nextSyncToken,items(id,status,summary,start,end,description,location)',
  })
  if (cursor) query.set('syncToken', cursor)
  else {
    query.set('timeMin', w.windowStart)
    query.set('timeMax', w.windowEnd)
    await tx.delete(googleEvents).where(whereEvents(w))
  }
  for (;;) {
    const response = await google(endpoint(w.calendar) + '?' + query, access)
    if (response.status === 410 && cursor) return pull(tx, w, access, true)
    if (!response.ok) throw new Error('Event sync failed')
    const page: EventPage = await response.json()
    const items = page.items ?? []
    const removed: string[] = []
    const upserts = []
    for (const item of items) {
      const event = toCalendarEvent({ id: w.calendar, summary: w.name }, item)
      if (!event || !eventOverlapsRange(event, w.windowStart, w.windowEnd))
        removed.push(item.id)
      else
        upserts.push({
          subject: w.subject,
          calendar: w.calendar,
          id: item.id,
          event,
        })
    }
    if (removed.length)
      await tx
        .delete(googleEvents)
        .where(and(whereEvents(w), inArray(googleEvents.id, removed)))
    if (upserts.length)
      await tx
        .insert(googleEvents)
        .values(upserts)
        .onConflictDoUpdate({
          target: [
            googleEvents.subject,
            googleEvents.calendar,
            googleEvents.id,
          ],
          set: { event: sql`excluded.event` },
        })
    if (page.nextPageToken) {
      query.set('pageToken', page.nextPageToken)
      continue
    }
    if (!page.nextSyncToken) throw new Error('Missing sync cursor')
    await tx
      .update(watches)
      .set({ cursor: page.nextSyncToken })
      .where(eq(watches.id, w.id))
    break
  }
}

async function lock(tx: Tx, subject: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${'gcal:' + subject}))`,
  )
}

// Register before the initial pull. Do not stop replaced channels until commit.
export async function reconcile(subject: string, access: string) {
  const obsolete: Watch[] = []
  const created: Watch[] = []
  try {
    await db().transaction(async (tx) => {
      await lock(tx, subject)
      const existing = await tx
        .select()
        .from(watches)
        .where(eq(watches.subject, subject))
      const byCalendar = new Map(existing.map((w) => [w.calendar, w]))
      const ensure = async (calendar: string, name: string) => {
        const old = byCalendar.get(calendar)
        byCalendar.delete(calendar)
        if (
          old &&
          old.expires.getTime() > Date.now() + day &&
          old.windowStart.startsWith(String(new Date().getUTCFullYear() - 1)) &&
          name === old.name
        )
          return old
        const next = await subscribe(subject, calendar, name, access, old)
        created.push(next)
        await tx.insert(watches).values(next)
        if (old) obsolete.push(old)
        return next
      }
      await ensure('', '')
      const calendars = await listCalendars(
        access,
        AbortSignal.timeout(20000),
        'reader',
      )
      for (const cal of calendars) {
        const w = await ensure(cal.id, cal.summaryOverride || cal.summary)
        await pull(tx, w, access)
      }
      for (const removed of byCalendar.values()) {
        await tx.delete(googleEvents).where(whereEvents(removed))
        obsolete.push(removed)
      }
      for (const w of obsolete)
        await tx.delete(watches).where(eq(watches.id, w.id))
      await notify(tx, subject)
    })
  } catch (error) {
    await Promise.all(created.map((w) => stop(w, access)))
    throw error
  }
  await Promise.all(obsolete.map((w) => stop(w, access)))
}
async function notify(tx: Tx, subject: string) {
  await tx.execute(sql`select pg_notify('alwaqt_calendar',${subject})`)
}

export async function handleChange(id: string, resource: string) {
  const [watch] = await db()
    .select()
    .from(watches)
    .where(and(eq(watches.id, id), eq(watches.resource, resource)))
  if (!watch) return false
  const { token } = await credentials(watch.subject)
  if (!watch.calendar) await reconcile(watch.subject, token.value)
  else
    await db().transaction(async (tx) => {
      await lock(tx, watch.subject)
      const [current] = await tx
        .select()
        .from(watches)
        .where(eq(watches.id, id))
      if (!current) return
      await pull(tx, current, token.value)
      await notify(tx, current.subject)
    })
  return true
}

export async function disconnectGoogle(subject: string) {
  const access = await credentials(subject).catch(() => null)
  const channels = await db().transaction(async (tx) => {
    await lock(tx, subject)
    const rows = await tx
      .select()
      .from(watches)
      .where(eq(watches.subject, subject))
    await tx.delete(googleAccounts).where(eq(googleAccounts.subject, subject))
    await notify(tx, subject)
    return rows
  })
  if (access)
    await Promise.all(channels.map((w) => stop(w, access.token.value)))
}
