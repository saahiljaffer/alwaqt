import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  importGuest,
  outgoing,
  pendingCount,
  readState,
  receive,
  writeState,
} from '../src/lib/local-state'
import {
  centreLocations,
  centres,
  prayerLocation,
  resolveCentre,
  scheduleKey,
} from '../src/lib/centres'
import { guest, validChange } from '../src/lib/state-model'

const prayer = 'prayer:2026-12-17:Fajr'
test('guest stays local until explicit import and accounts remain separate', async () => {
  await writeState(guest, prayer, '1')
  assert.equal(await pendingCount(guest), 0)
  assert.throws(() => outgoing(guest))
  await writeState(guest, 'centre', 'mic')
  await writeState('a', 'centre', 'jcc')
  await importGuest('a')
  assert.equal(await readState('a', 'centre'), 'jcc')
  assert.equal(await readState('a', prayer), '1')
  assert.equal(await readState('b', prayer), undefined)
  assert.equal(await pendingCount('a'), 2)
})
test('retrying, undoing in flight and pulling older batches cannot lose edits', async () => {
  await writeState('b', prayer, '1')
  const first = await outgoing('b')
  assert.deepEqual(await outgoing('b'), first)
  await writeState('b', prayer, '0')
  await receive({ ...first, cursor: 1 })
  assert.equal(await pendingCount('b'), 1)
  const second = await outgoing('b')
  await receive({ ...second, cursor: 2 })
  await receive({ ...first, cursor: 1 })
  assert.equal(await readState('b', prayer), '0')
  assert.deepEqual(await outgoing('b'), {
    subject: 'b',
    cursor: 2,
    changes: [],
  })
})
test('rejects invalid dates, keys and values', () => {
  const change = {
    key: prayer,
    value: '1',
    version: Date.now() + '-' + crypto.randomUUID(),
  }
  assert.ok(validChange(change))
  for (const key of [
    'prayer:2026-02-30:Fajr',
    'prayer:2026-12-17:Sunrise',
    'centre',
    'email',
  ])
    assert.ok(!validChange({ ...change, key }))
})

test('all four event centres round-trip and unknown selections fall back to JCC', () => {
  const version = Date.now() + '-' + crypto.randomUUID()
  for (const value of ['jcc', 'mic', 'rcc', 'zcc']) {
    assert.equal(resolveCentre(value), value)
    assert.ok(validChange({ key: 'centre', value, version }))
  }
  for (const value of ['unknown', 'constructor', '__proto__']) {
    assert.equal(resolveCentre(value), 'jcc')
    assert.ok(!validChange({ key: 'centre', value, version }))
  }
})

test('prayer location follows the centre unless a device fix is active', () => {
  const device = { latitude: 45, longitude: -80 }
  const keys = new Set()
  for (const centre of ['jcc', 'mic', 'rcc', 'zcc'] as const) {
    assert.deepEqual(prayerLocation(centre, null), {
      location: centreLocations[centre],
      locationName: centres[centre],
    })
    assert.equal(prayerLocation(centre, device).location, device)
    keys.add(scheduleKey(centre, 2026))
  }
  assert.equal(keys.size, 4)
  assert.equal(scheduleKey('jcc', 2026), 2026)
})
