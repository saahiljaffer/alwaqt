import { test } from 'node:test'
import assert from 'node:assert/strict'
import postgres from 'postgres'
import { POST } from '../src/app/api/sync/route'
import type { Batch } from '../src/lib/state-model'

test(
  'authenticated incremental sync isolates accounts and reconciles stale writes',
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const url = process.env.TEST_DATABASE_URL!
    assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    process.env.DATABASE_URL = url
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'test'
    const subject = crypto.randomUUID()
    const other = crypto.randomUUID()
    process.env.VITE_IOS_GOOGLE_CLIENT_ID = 'test-ios'
    let audience = 'test'
    const sql = postgres(url)
    t.after(async () => {
      await sql`delete from user_state where subject in (${subject},${other})`
      await sql.end()
    })
    t.mock.method(
      globalThis,
      'fetch',
      async (url: string, opts: RequestInit) => {
        assert.equal(url, 'https://oauth2.googleapis.com/tokeninfo')
        return Response.json({
          sub: new Headers(opts.headers).get('authorization')?.slice(7),
          aud: audience,
          expires_in: 100,
        })
      },
    )
    function send(data: Batch, as = subject) {
      return POST(
        new Request('http://localhost/api/sync', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + as },
          body: JSON.stringify(data),
        }),
      )
    }
    const initial = { subject, cursor: 0, changes: [] }
    const change = {
      key: 'centre',
      value: 'mic',
      version: Date.now() + '-' + crypto.randomUUID(),
    }
    assert.equal((await send(initial, other)).status, 401)
    audience = 'other-client'
    assert.equal((await send(initial)).status, 401)
    audience = 'test-ios'
    assert.equal((await send(initial)).status, 200)
    assert.equal((await send(initial, other)).status, 401)
    audience = 'test'
    const write = await send({ ...initial, changes: [change] })
    assert.equal(write.status, 200)
    const saved = await write.json()
    assert.deepEqual(saved.changes, [change])
    assert.deepEqual(
      (await (await send({ ...initial, subject: other }, other)).json())
        .changes,
      [],
    )
    const delta = { ...initial, cursor: saved.cursor }
    assert.deepEqual((await (await send(delta)).json()).changes, [])
    const stale = {
      ...change,
      value: 'jcc',
      version: Date.now() - 50000 + '-' + crypto.randomUUID(),
    }
    assert.deepEqual(
      (await (await send({ ...delta, changes: [stale] })).json()).changes,
      [change],
    )
    assert.deepEqual((await (await send(initial)).json()).changes, [change])
  },
)
