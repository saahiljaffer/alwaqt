import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventBody, insertEvent } from '../src/lib/create-event'
import { calendarScopes, listCalendars } from '../src/lib/google-calendar'

const draft = {
  title: ' Class ',
  startDate: '2026-12-31',
  endDate: '2026-12-31',
  startTime: '09:00',
  endTime: '10:00',
  allDay: false,
  location: '',
  description: '',
}
test('Google event times use the local zone and all-day end dates are exclusive', () => {
  const body = eventBody(draft, 'abcde')
  assert.equal(body.start.dateTime, new Date('2026-12-31T09:00').toISOString())
  assert.equal(body.summary, 'Class')
  assert.equal(
    eventBody({ ...draft, allDay: true }, 'abcde').end.date,
    '2027-01-01',
  )
  assert.throws(() => eventBody({ ...draft, endTime: '08:00' }, 'abcde'))
  assert.throws(() => eventBody({ ...draft, title: '  ' }, 'abcde'))
})
test('requests writable calendars and sends a single event to the selected calendar', async (t) => {
  const body = eventBody(draft, 'abcde')
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options: RequestInit) => {
      if (url.includes('calendarList')) {
        assert.equal(new URL(url).searchParams.get('minAccessRole'), 'writer')
        return Response.json({
          items: [{ id: 'team@example.com', summary: 'Team' }],
        })
      }
      assert.ok(url.endsWith('/team%40example.com/events'))
      assert.equal(options.method, 'POST')
      assert.equal(
        new Headers(options.headers).get('authorization'),
        'Bearer fake',
      )
      assert.deepEqual(
        JSON.parse(String(options.body)),
        JSON.parse(JSON.stringify(body)),
      )
      return Response.json({ id: 'abcde' })
    },
  )
  const [calendar] = await listCalendars(
    'fake',
    new AbortController().signal,
    'writer',
  )
  await insertEvent('fake', calendar.id, body)
  assert.equal(mock.mock.callCount(), 2)
})

test('initial Google connection requests event editing and read-only calendar listing', () => {
  assert.deepEqual(calendarScopes, [
    'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
    'https://www.googleapis.com/auth/calendar.events',
  ])
})
