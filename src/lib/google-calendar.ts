export const calendarScopes = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events',
]
export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

export type GoogleAccount = { sub: string; email?: string }
export type CalendarEvent = {
  id: string
  title: string
  start: string
  end: string
  allDay: boolean
  calendarName?: string
  description?: string
  location?: string
  url?: string
}
export type CalendarSnapshot = { events: CalendarEvent[]; syncedAt?: number }

type TokenResponse = {
  access_token?: string
  expires_in: number
  scope?: string
}

export type GoogleOAuth = {
  initCodeClient(config: {
    client_id: string
    scope: string
    ux_mode: 'popup'
    select_account: boolean
    include_granted_scopes: boolean
    callback: (response: { code?: string }) => void
    error_callback: (error: { type: string }) => void
  }): { requestCode(): void }
  initTokenClient(config: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    callback: (response: TokenResponse) => void
    error_callback: (error: { type: string }) => void
  }): { requestAccessToken(options: { prompt: string }): void }
  revoke(token: string, callback: () => void): void
}

export function googleOAuth() {
  return (window as Window & { google?: { accounts: { oauth2: GoogleOAuth } } })
    .google?.accounts.oauth2
}

export class GoogleRequestError extends Error {
  constructor(public status: number) {
    super(`Google returned ${status}`)
  }
}

async function googleGet<T>(
  url: string,
  token: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) throw new GoogleRequestError(response.status)
  return response.json()
}

export async function fetchGoogleAccount(token: string) {
  const account = await googleGet<GoogleAccount>(
    'https://openidconnect.googleapis.com/v1/userinfo',
    token,
  )
  if (!account.sub) throw new Error('Missing Google account ID')
  return { sub: account.sub, email: account.email }
}

type EventDate = { date?: string; dateTime?: string }
export type ReadableCalendar = {
  primary?: boolean
  id: string
  summary: string
  summaryOverride?: string
}
type CalendarListPage = {
  nextPageToken?: string
  items?: ReadableCalendar[]
}
export type EventPage = {
  nextSyncToken?: string
  nextPageToken?: string
  items?: {
    id: string
    summary?: string
    start?: EventDate
    end?: EventDate
    description?: string
    location?: string
    status?: string
  }[]
}

export async function listCalendars(
  token: string,
  signal: AbortSignal,
  minAccessRole: 'reader' | 'writer',
) {
  const query = new URLSearchParams({
    minAccessRole,
    fields: 'nextPageToken,items(id,summary,summaryOverride,primary)',
  })
  const calendars: ReadableCalendar[] = []
  do {
    const page = await googleGet<CalendarListPage>(
      `https://www.googleapis.com/calendar/v3/users/me/calendarList?${query}`,
      token,
      signal,
    )
    calendars.push(...(page.items ?? []))
    if (!page.nextPageToken) break
    query.set('pageToken', page.nextPageToken)
  } while (true)

  return calendars
}

export async function fetchCalendarEvents(
  token: string,
  start: string,
  end: string,
  signal: AbortSignal,
) {
  const calendars = await listCalendars(token, signal, 'reader')
  const events = await Promise.all(
    calendars.map((calendar) =>
      fetchEventsForCalendar(calendar, token, start, end, signal),
    ),
  )
  return events
    .flat()
    .sort((left, right) => Date.parse(left.start) - Date.parse(right.start))
}

async function fetchEventsForCalendar(
  calendar: ReadableCalendar,
  token: string,
  start: string,
  end: string,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({
    timeMin: start,
    timeMax: end,
    singleEvents: 'true',
    orderBy: 'startTime',
    fields:
      'nextPageToken,items(id,summary,start,end,description,location,status)',
  })
  const events: CalendarEvent[] = []
  do {
    const page = await googleGet<EventPage>(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendar.id,
      )}/events?${query}`,
      token,
      signal,
    )
    for (const item of page.items ?? []) {
      const event = toCalendarEvent(calendar, item)
      if (event) events.push(event)
    }
    if (!page.nextPageToken) break
    query.set('pageToken', page.nextPageToken)
  } while (true)
  return events
}

export function toCalendarEvent(
  calendar: ReadableCalendar,
  item: NonNullable<EventPage['items']>[number],
): CalendarEvent | undefined {
  const start = item.start?.date ?? item.start?.dateTime
  const end = item.end?.date ?? item.end?.dateTime
  if (!start || !end || item.status === 'cancelled') return
  return {
    id: JSON.stringify([calendar.id, item.id]),
    title: item.summary || 'Busy',
    start,
    end,
    allDay: !!item.start?.date,
    calendarName: calendar.summaryOverride || calendar.summary,
    description: item.description,
    location: item.location,
  }
}

export function eventsOnDay(events: CalendarEvent[], date: string) {
  const start = new Date(`${date}T00:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return events.filter((event) =>
    event.allDay
      ? event.start <= date && event.end > date
      : new Date(event.start) < end && new Date(event.end) > start,
  )
}

function openCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('alwaqt-google-calendar', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('calendar')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function cacheTransaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T | undefined> {
  const db = await openCache()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('calendar', mode)
      let value: T | undefined
      tx.oncomplete = () => resolve(value)
      tx.onabort = () => reject(tx.error)
      run(tx.objectStore('calendar'), (result) => {
        value = result
      })
    })
  } finally {
    db.close()
  }
}

export function readCalendarCache<T>(key: IDBValidKey) {
  return cacheTransaction<T>('readonly', (store, result) => {
    const request = store.get(key)
    request.onsuccess = () => result(request.result)
  })
}

export function eventOverlapsRange(
  event: CalendarEvent,
  start: string,
  end: string,
) {
  if (event.allDay) {
    return event.start <= end.slice(0, 10) && event.end > start.slice(0, 10)
  }
  return (
    Date.parse(event.start) < Date.parse(end) &&
    Date.parse(event.end) > Date.parse(start)
  )
}

export function readCalendarSnapshot(
  account: GoogleAccount,
  start: string,
  end: string,
) {
  return cacheTransaction<CalendarSnapshot>('readonly', (store, result) => {
    const keys = IDBKeyRange.bound([account.sub, ''], [account.sub, '\uffff'])
    const request = store.openCursor(keys)
    const matches: {
      start: string
      end: string
      snapshot: CalendarSnapshot
    }[] = []
    request.onsuccess = () => {
      const cursor = request.result
      if (cursor) {
        const [, range] = cursor.key as [string, string]
        const [rangeStart, rangeEnd] = range.split('/')
        if (rangeStart < end && rangeEnd > start) {
          matches.push({
            start: rangeStart,
            end: rangeEnd,
            snapshot: cursor.value,
          })
        }
        cursor.continue()
        return
      }
      if (!matches.length) return

      matches.sort(
        (left, right) =>
          (left.snapshot.syncedAt ?? 0) - (right.snapshot.syncedAt ?? 0),
      )
      const events = new Map<string, CalendarEvent>()
      for (const match of matches) {
        // A newer response supersedes older entries in the dates it fetched, including deletions.
        for (const [id, event] of events) {
          if (eventOverlapsRange(event, match.start, match.end))
            events.delete(id)
        }
        for (const event of match.snapshot.events) {
          if (eventOverlapsRange(event, start, end)) events.set(event.id, event)
        }
      }
      result({
        events: [...events.values()].sort(
          (left, right) => Date.parse(left.start) - Date.parse(right.start),
        ),
      })
    }
  })
}

export function rememberCalendarAccount(account: GoogleAccount | null) {
  return cacheTransaction('readwrite', (store) => {
    const request = store.get('account')
    request.onsuccess = () => {
      if (request.result?.sub !== account?.sub || !account) store.clear()
      if (account) store.put(account, 'account')
    }
  })
}

export function saveCalendarSnapshot(
  account: GoogleAccount,
  range: string,
  snapshot: CalendarSnapshot,
) {
  return cacheTransaction('readwrite', (store) => {
    const request = store.get('account')
    request.onsuccess = () => {
      if (request.result?.sub === account.sub)
        store.put(snapshot, [account.sub, range])
    }
  })
}
