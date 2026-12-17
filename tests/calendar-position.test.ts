import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calendarDate } from '../src/lib/calendar-position'

test('calendar URLs retain civil dates and reject impossible dates', () => {
  assert.equal(calendarDate('2026-12-24'), '2026-12-24')
  assert.equal(calendarDate('2024-02-29'), '2024-02-29')
  assert.equal(calendarDate('2026-02-29'), calendarDate())
  assert.equal(calendarDate('not-a-date'), calendarDate())
})
