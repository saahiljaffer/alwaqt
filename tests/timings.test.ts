import assert from 'node:assert/strict'
import { test } from 'node:test'
import timings, { config } from '../netlify/functions/timings'

test('Netlify redirects to the Toronto date and serves the dated prayer times', async (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2026-12-18T02:00:00Z'),
  })
  assert.deepEqual(config.path, ['/api/timings', '/api/timings/:date'])
  const request = new Request('https://example.com/api/timings')
  const redirect = await timings(request, { params: {} })
  assert.equal(redirect.status, 307)
  const location = redirect.headers.get('location')
  assert.equal(location, '/api/timings/2026-12-17')
  const response = await timings(new Request(new URL(location, request.url)), {
    params: { date: '2026-12-17' },
  })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).fajr, '6:03')
})
