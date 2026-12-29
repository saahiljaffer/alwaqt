import assert from 'node:assert/strict'
import { test } from 'node:test'
import convert, { config } from '../netlify/functions/gregorian-to-hijri'

test('Netlify redirects /api/gToH to the Toronto date and returns its Hijri date', async (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2026-12-18T02:00:00Z'),
  })
  assert.deepEqual(config.path, ['/api/gToH', '/api/gToH/:date'])
  const request = new Request('https://example.com/api/gToH')
  const redirect = await convert(request, { params: {} })
  assert.equal(redirect.status, 307)
  const location = redirect.headers.get('location')
  assert.equal(location, '/api/gToH/2026-12-17')
  const response = await convert(new Request(new URL(location, request.url)), {
    params: { date: '2026-12-17' },
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    year: '1448',
    month: 'Rajab',
    day: '7',
  })
})
