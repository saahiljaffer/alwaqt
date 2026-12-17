import ICAL from 'ical.js'
import type { CalendarEvent } from '@/lib/google-calendar'
import { centres, resolveCentre } from '@/lib/centres'

const feed =
  'https://jaffari.org/?post_type=tribe_events&ical=1&eventDisplay=list'

function eventDate(date: InstanceType<typeof ICAL.Time>) {
  return date.isDate ? date.toString() : date.toJSDate().toISOString()
}

// Only public centre data is shared. Coalesce requests for the same feed.
const cache = new Map<
  string,
  { expires: number; events: Promise<CalendarEvent[]> }
>()

export async function GET(request: Request) {
  const centre = resolveCentre(new URL(request.url).searchParams.get('centre'))
  let entry = cache.get(centre)
  if (!entry || entry.expires <= Date.now()) {
    entry = { expires: Date.now() + 3600000, events: fetchEvents(centre) }
    cache.set(centre, entry)
  }
  try {
    return Response.json(await entry.events, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    })
  } catch {
    if (entry === cache.get(centre)) cache.delete(centre)
    return Response.json(
      { error: 'Jaffari calendar unavailable' },
      { status: 502 },
    )
  }
}

async function fetchEvents(centre: keyof typeof centres) {
  const url = new URL(feed)
  // Zainabiya Community Centre still uses the ZIC category on jaffari.org.
  url.searchParams.set('tribe_events_cat', centre === 'zcc' ? 'zic' : centre)
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('Jaffari calendar unavailable')

  const source = await response.text()
  if (!source.trimStart().startsWith('BEGIN:VCALENDAR')) {
    throw new Error('Invalid Jaffari calendar')
  }

  const calendar = new ICAL.Component(ICAL.parse(source))
  const events: CalendarEvent[] = []
  for (const component of calendar.getAllSubcomponents('vevent')) {
    if (component.getFirstPropertyValue('status') === 'CANCELLED') continue
    if (!component.hasProperty('dtstart')) continue

    const event = new ICAL.Event(component)
    const start = eventDate(event.startDate)
    events.push({
      id: `jaffari:${event.uid}:${start}`,
      title: event.summary || 'Jaffari event',
      start,
      end: eventDate(event.endDate),
      allDay: event.startDate.isDate,
      calendarName: centres[centre],
      description: event.description || undefined,
      location: event.location || undefined,
      url: component.getFirstPropertyValue('url')?.toString(),
    })
  }

  return events
}
