import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { watchCalendarRefresh } from '../src/lib/calendar-refresh'
import {
  fetchCalendarEvents,
  readCalendarSnapshot,
  rememberCalendarAccount,
  saveCalendarSnapshot,
} from '../src/lib/google-calendar'

test('a quick return to Google events refreshes once without the 30 second delay', async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const browser = Object.assign(new EventTarget(), {
    setTimeout,
    clearTimeout,
    setInterval() {
      assert.fail('Returning to the calendar must not install a polling timer')
    },
  })
  Object.assign(globalThis, { document: page, window: browser })
  Object.defineProperty(navigator, 'onLine', {
    value: true,
    configurable: true,
  })
  let calls = 0
  const stop = watchCalendarRefresh(() => calls++, { refreshOnReturn: true })
  try {
    page.dispatchEvent(new Event('visibilitychange'))
    browser.dispatchEvent(new Event('focus'))
    await new Promise((resolve) => setTimeout(resolve, 250))
    assert.equal(calls, 1)
  } finally {
    stop()
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(navigator, 'onLine')
  }
})

test('a deletion in a refreshed day supersedes an older month snapshot', async (t) => {
  const account = { sub: 'test' }
  const month = ['2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z'] as const
  const day = ['2026-12-17T00:00:00Z', '2026-12-18T00:00:00Z'] as const
  const item = {
    id: 'one',
    summary: 'Party',
    start: { date: '2026-12-17' },
    end: { date: '2026-12-18' },
    htmlLink: 'https://calendar.google.com/',
  }
  let cancelled = false
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json({
      items: url.includes('calendarList')
        ? [{ id: 'test', summary: 'Work' }]
        : [{ ...item, status: cancelled ? 'cancelled' : 'confirmed' }],
    }),
  )
  const signal = new AbortController().signal
  await rememberCalendarAccount(account)
  const events = await fetchCalendarEvents('fake', ...month, signal)
  assert.equal(events.length, 1)
  assert.equal(events[0].url, undefined)
  await saveCalendarSnapshot(account, month.join('/'), { events, syncedAt: 1 })
  cancelled = true
  const updated = await fetchCalendarEvents('fake', ...day, signal)
  assert.deepEqual(updated, [])
  await saveCalendarSnapshot(account, day.join('/'), {
    events: updated,
    syncedAt: 2,
  })
  assert.deepEqual((await readCalendarSnapshot(account, ...month))?.events, [])
})
