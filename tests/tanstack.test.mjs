import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startServer } from '../src/http.mjs'
import { readFile } from 'node:fs/promises'
import ICAL from 'ical.js'

// Use the real HTTP adapter and compiled route tree. Only Google is simulated.
async function listen(t) {
  const server = await startServer(0).ready()
  t.after(() => server.close(true))
  const send = globalThis.fetch
  return (path, init) => send(new URL(path, server.url), init)
}

test('public calendar and subscription aliases retain the original event IDs', async (t) => {
  const request = await listen(t)
  const source = await readFile('public/events.ics', 'utf8')
  const calendar = new ICAL.Component(ICAL.parse(source))
  assert.ok(calendar.getAllSubcomponents('vevent').length > 0)
  for (const path of ['/events.ics', '/events', '/api/ical']) {
    const feed = await request(path)
    assert.equal(feed.status, 200)
    assert.equal(new URL(feed.url).pathname, '/events.ics')
    assert.match(feed.headers.get('content-type'), /^text\/calendar/)
    assert.equal(await feed.text(), source)
  }
  assert.equal((await request('/docs')).status, 404)
})

test('calendar, date APIs and unauthenticated routes', async (t) => {
  const request = await listen(t)
  assert.equal((await request('/?date=2026-12-24&view=Week')).status, 200)
  const hijri = await request('/api/gToH/2026-12-17')
  assert.equal((await hijri.json()).month, 'Rajab')
  const times = await request('/api/timings/2026-12-17')
  assert.equal((await times.json()).fajr, '6:03')
  assert.equal((await request('/api/google/stream')).status, 401)
  assert.equal(
    (await request('/api/google/session', { method: 'POST' })).status,
    403,
  )
  assert.equal((await request('/api/sync', { method: 'POST' })).status, 401)
})

test(
  'OAuth cookie, event watch, webhook, live stream and logout',
  {
    skip: !process.env.TEST_DATABASE_URL,
    timeout: 20000,
  },
  async (t) => {
    const request = await listen(t)
    const origin = 'https://example.invalid'
    const subject = crypto.randomUUID()
    const db = process.env.TEST_DATABASE_URL
    assert.ok(['localhost', '127.0.0.1'].includes(new URL(db).hostname))
    Object.assign(process.env, {
      DATABASE_URL: db,
      APP_ORIGIN: origin,
      GOOGLE_WEBHOOK_ORIGIN: origin,
      GOOGLE_PUSH_KEY: 'ab'.repeat(32),
      GOOGLE_CLIENT_SECRET: 'secret',
      NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'test',
    })
    const year = new Date().getUTCFullYear()
    let watch
    t.mock.method(globalThis, 'fetch', async (input, opts) => {
      const url = new URL(input)
      const path = url.pathname
      if (path === '/token')
        return Response.json({
          access_token: 'test',
          refresh_token: 'private',
          expires_in: 3600,
          scope:
            'https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events',
        })
      if (path.endsWith('/userinfo')) return Response.json({ sub: subject })
      if (path.endsWith('/watch')) {
        const data = JSON.parse(opts.body)
        if (path.includes('/work/')) watch = data
        return Response.json({
          id: data.id,
          resourceId: 'resource',
          expiration: Date.now() + 604800000,
        })
      }
      if (path.endsWith('/calendarList'))
        return Response.json({ items: [{ id: 'work', summary: 'Work' }] })
      if (path.endsWith('/channels/stop'))
        return new Response(null, { status: 204 })
      assert.ok(path.endsWith('/work/events'))
      const changed = url.searchParams.has('syncToken')
      return Response.json({
        items: changed
          ? [
              {
                id: 'event',
                summary: 'Meeting',
                start: { date: year + '-12-17' },
                end: { date: year + '-12-18' },
              },
            ]
          : [],
        nextSyncToken: changed ? 'two' : 'one',
      })
    })
    const headers = {
      origin,
      'x-requested-with': 'XMLHttpRequest',
      'content-type': 'application/json',
    }
    const login = await request('/api/google/session', {
      method: 'POST',
      headers,
      body: JSON.stringify({ code: 'test' }),
    })
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie')
    for (const flag of [
      'HttpOnly',
      'SameSite=Strict',
      'Secure',
      'Path=/api/google',
    ])
      assert.ok(cookie.includes(flag))
    headers.cookie = cookie.split(';')[0]
    const restored = await request('/api/google/session', { headers })
    assert.equal((await restored.json()).account.sub, subject)
    const sync = await request('/api/google/events', {
      method: 'POST',
      headers,
    })
    assert.equal(sync.status, 204)
    const stream = await request('/api/google/stream', {
      headers,
      signal: AbortSignal.timeout(12000),
    })
    assert.equal(stream.headers.get('content-type'), 'text/event-stream')
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
    try {
      assert.match((await reader.read()).value, /data: ready/)
      const result = await request('/api/google/webhook', {
        method: 'POST',
        headers: {
          'x-goog-channel-id': watch.id,
          'x-goog-channel-token': watch.token,
          'x-goog-resource-id': 'resource',
          'x-goog-resource-state': 'exists',
        },
      })
      assert.equal(result.status, 204)
      assert.match((await reader.read()).value, /data: changed/)
    } finally {
      await reader.cancel()
    }
    const range = new URLSearchParams({
      subject,
      start: year + '-12-01T00:00:00Z',
      end: year + '-12-31T23:59:59Z',
    })
    const events = await request('/api/google/events?' + range, { headers })
    assert.equal((await events.json())[0].title, 'Meeting')
    const logout = await request('/api/google/session', {
      method: 'DELETE',
      headers,
    })
    assert.equal(logout.status, 200)
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
    assert.equal((await request('/api/google/stream', { headers })).status, 401)
  },
)
