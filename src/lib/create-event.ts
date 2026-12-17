import dayjs from 'dayjs'
import { GoogleRequestError } from './google-calendar'

export type EventDraft = {
  title: string
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  allDay: boolean
  location: string
  description: string
}

export function eventBody(draft: EventDraft, id: string) {
  const { startDate, endDate, startTime, endTime, allDay } = draft
  const start = dayjs(allDay ? startDate : `${startDate}T${startTime}`)
  const end = dayjs(allDay ? endDate : `${endDate}T${endTime}`)
  const format = allDay ? 'YYYY-MM-DD' : 'YYYY-MM-DDTHH:mm'
  if (!draft.title.trim()) throw new Error('Enter an event title.')
  if (
    start.format(format) !==
      (allDay ? startDate : `${startDate}T${startTime}`) ||
    end.format(format) !== (allDay ? endDate : `${endDate}T${endTime}`)
  )
    throw new Error('Choose valid dates and times.')
  if (end.isBefore(start) || (!allDay && end.isSame(start)))
    throw new Error('The event must end after it starts.')
  return {
    id,
    summary: draft.title.trim(),
    location: draft.location.trim() || undefined,
    description: draft.description.trim() || undefined,
    start: allDay ? { date: startDate } : { dateTime: start.toISOString() },
    end: allDay
      ? { date: end.add(1, 'day').format('YYYY-MM-DD') }
      : { dateTime: end.toISOString() },
  }
}

export async function insertEvent(
  token: string,
  calendar: string,
  body: ReturnType<typeof eventBody>,
) {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendar,
  )}/events`
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  // Reuse the draft ID if the previous response was lost after Google saved it.
  if (response.status === 409) {
    const existing = await fetch(`${url}/${body.id}`, {
      headers,
      signal: AbortSignal.timeout(10000),
    })
    if (existing.ok && (await existing.json()).id === body.id) return
  }
  if (!response.ok) throw new GoogleRequestError(response.status)
}
