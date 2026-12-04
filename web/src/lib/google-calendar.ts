export const calendarScopes = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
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
}
export type CalendarSnapshot = { events: CalendarEvent[] }

type TokenResponse = {
  access_token?: string
  expires_in: number
  scope?: string
}

export type GoogleOAuth = {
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
type ReadableCalendar = {
  id: string
  summary: string
  summaryOverride?: string
}
type CalendarListPage = {
  nextPageToken?: string
  items?: ReadableCalendar[]
}
type EventPage = {
  nextPageToken?: string
  items?: { id: string; summary?: string; start?: EventDate; end?: EventDate }[]
}

export async function fetchCalendarEvents(
  token: string,
  start: string,
  end: string,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({
    minAccessRole: 'reader',
    fields: 'nextPageToken,items(id,summary,summaryOverride)',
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
    fields: 'nextPageToken,items(id,summary,start,end)',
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
      const start = item.start?.date ?? item.start?.dateTime
      const end = item.end?.date ?? item.end?.dateTime
      if (start && end) {
        events.push({
          id: JSON.stringify([calendar.id, item.id]),
          title: item.summary || 'Busy',
          start,
          end,
          allDay: !!item.start?.date,
          calendarName: calendar.summaryOverride || calendar.summary,
        })
      }
    }
    if (!page.nextPageToken) break
    query.set('pageToken', page.nextPageToken)
  } while (true)
  return events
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
