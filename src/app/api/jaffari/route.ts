import ICAL from 'ical.js'
import type { CalendarEvent } from '@/lib/google-calendar'
import { centres, resolveCentre } from '@/lib/centres'

const feed =
  'https://jaffari.org/?post_type=tribe_events&ical=1&eventDisplay=list'

function eventDate(date: InstanceType<typeof ICAL.Time>) {
  return date.isDate ? date.toString() : date.toJSDate().toISOString()
}

export async function GET(request: Request) {
  const centre = resolveCentre(new URL(request.url).searchParams.get('centre'))
  const url = new URL(feed)
  // Zainabiya Community Centre still uses the ZIC category on jaffari.org.
  url.searchParams.set('tribe_events_cat', centre === 'zcc' ? 'zic' : centre)
  try {
    const options = {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10000),
    }
    const response = await fetch(url, options)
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

    return Response.json(events, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    })
  } catch {
    return Response.json(
      { error: 'Jaffari calendar unavailable' },
      { status: 502 },
    )
  }
}
