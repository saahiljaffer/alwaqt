import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { database } from '../src/lib/postgres'
import { googleAccounts, watches } from '../src/lib/schema'
import { calendarScopes } from '../src/lib/google-calendar'
import { channelToken, cookieName, db, signIn } from '../src/lib/push/auth'
import { disconnectGoogle, reconcile } from '../src/lib/push/sync'
import { POST as webhook } from '../src/app/api/google/webhook/route'
import { GET as events } from '../src/app/api/google/events/route'
import { GET as stream } from '../src/app/api/google/stream/route'

test(
  'Google watch → incremental Postgres sync → SSE → refreshed range',
  { skip: !process.env.TEST_DATABASE_URL, timeout: 20000 },
  async (t) => {
    const url = process.env.TEST_DATABASE_URL!
    assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    const sub = crypto.randomUUID()
    const origin = 'https://example.invalid'
    Object.assign(process.env, {
      DATABASE_URL: url,
      NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'test',
      GOOGLE_CLIENT_SECRET: 'secret',
      GOOGLE_WEBHOOK_ORIGIN: origin,
      APP_ORIGIN: origin,
      GOOGLE_PUSH_KEY: 'ab'.repeat(32),
    })
    const year = new Date().getUTCFullYear()
    const event = {
      id: 'event',
      summary: 'party',
      start: { date: year + '-12-17' },
      end: { date: year + '-12-18' },
    }
    let phase = 'initial'
    let stopped = 0
    let watchesCreated = 0
    const mock = t.mock.method(
      globalThis,
      'fetch',
      async (input: string, opts: RequestInit) => {
        const url = new URL(input)
        if (url.pathname === '/token')
          return Response.json({
            access_token: 'fake',
            refresh_token: 'private-refresh',
            scope: calendarScopes.join(' '),
            expires_in: 3600,
          })
        if (url.pathname.endsWith('userinfo'))
          return Response.json({ sub, email: 'test@example.invalid' })
        if (url.pathname.endsWith('/watch')) {
          const data = JSON.parse(String(opts.body))
          assert.equal(data.token, channelToken(data.id))
          assert.equal(data.address, origin + '/api/google/webhook')
          watchesCreated++
          return Response.json({
            id: data.id,
            resourceId: 'resource',
            expiration: Date.now() + 604800000,
          })
        }
        if (url.pathname.endsWith('/channels/stop')) {
          stopped++
          return new Response(null, { status: 204 })
        }
        if (url.pathname.endsWith('calendarList'))
          return Response.json({ items: [{ id: 'work', summary: 'Work' }] })
        assert.ok(url.pathname.endsWith('/calendars/work/events'))
        const cursor = url.searchParams.get('syncToken')
        if (!cursor) {
          assert.ok(url.searchParams.has('timeMin'))
          if (!url.searchParams.has('pageToken'))
            return Response.json({ items: [event], nextPageToken: 'two' })
          return Response.json({ nextSyncToken: 'one' })
        }
        assert.equal(url.searchParams.has('timeMin'), false)
        if (phase === 'invalid') return new Response(null, { status: 410 })
        if (phase === 'delete') {
          assert.equal(cursor, 'one')
          return Response.json({
            items: [{ id: event.id, status: 'cancelled' }],
            nextSyncToken: 'two',
          })
        }
        return Response.json({ nextSyncToken: 'two' })
      },
    )
    t.after(async () => {
      await db().delete(googleAccounts).where(eq(googleAccounts.subject, sub))
      await database().end({ timeout: 1 })
    })
    const session = await signIn('code')
    const [stored] = await db()
      .select()
      .from(googleAccounts)
      .where(eq(googleAccounts.subject, sub))
    assert.ok(!stored.refresh.includes('private-refresh'))
    await reconcile(sub, 'fake')
    assert.equal(watchesCreated, 2)
    const headers = { cookie: cookieName + '=' + session.secret }
    const range = (subject: string = sub) =>
      new Request(
        origin +
          '/api/google/events?' +
          new URLSearchParams({
            subject,
            start: year + '-12-01T00:00:00.000Z',
            end: year + '-12-31T23:59:59.999Z',
          }),
        { headers },
      )
    assert.equal((await events(range('other'))).status, 401)
    assert.equal((await (await events(range())).json())[0].title, 'party')
    const reader = (
      await stream(new Request(origin + '/api/google/stream', { headers }))
    ).body!.getReader()
    t.after(() => reader.cancel())
    assert.match(new TextDecoder().decode((await reader.read()).value), /ready/)
    const channels = await db()
      .select()
      .from(watches)
      .where(eq(watches.subject, sub))
    const watch = channels.find((w) => w.calendar === 'work')!
    const send = (token = channelToken(watch.id), resource = watch.resource) =>
      webhook(
        new Request(origin + '/api/google/webhook', {
          method: 'POST',
          headers: {
            'X-Goog-Channel-ID': watch.id,
            'X-Goog-Channel-Token': token,
            'X-Goog-Resource-ID': resource,
            'X-Goog-Resource-State': 'exists',
          },
        }),
      )
    const before = mock.mock.callCount()
    assert.equal((await send('forged')).status, 403)
    assert.equal((await send(undefined, 'wrong')).status, 404)
    assert.equal(mock.mock.callCount(), before)
    phase = 'delete'
    assert.equal((await send()).status, 204)
    assert.match(
      new TextDecoder().decode((await reader.read()).value),
      /changed/,
    )
    assert.deepEqual(await (await events(range())).json(), [])
    phase = 'invalid'
    assert.equal((await send()).status, 204)
    assert.equal((await (await events(range())).json()).length, 1)
    await db()
      .update(watches)
      .set({ expires: new Date() })
      .where(eq(watches.id, watch.id))
    phase = 'renew'
    await reconcile(sub, 'fake')
    assert.equal(watchesCreated, 3)
    assert.equal(stopped, 1)
    await reader.cancel()
    await disconnectGoogle(sub)
    assert.equal(stopped, 3)
    assert.equal((await events(range())).status, 401)
  },
)
