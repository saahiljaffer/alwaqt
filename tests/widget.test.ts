import { test } from 'node:test'
import assert from 'node:assert/strict'
import { widgetSchedule } from '../src/lib/widget-schedule'

test('widget uses the calendar Hijri table and only shares public display fields', () => {
  const date = '2026-12-17'
  const snapshot = widgetSchedule(date, 'JCC', {
    [date]: { fajr: 363, dhuhr: 736, maghrib: 1021, sunset: 1000 },
  })
  assert.equal(Object.keys(snapshot.days).length, 92)
  assert.deepEqual(snapshot.days[date], {
    hijri: '7 Rajab 1448',
    occasion: 'Imam Musa al-Kazim (a) Day',
    fajr: 363,
    dhuhr: 736,
    maghrib: 1021,
  })
})

test('next prayer after December 31 uses the next schedule without borrowing missing times', () => {
  const snapshot = widgetSchedule(
    '2026-12-31',
    'MIC',
    {
      '2026-12-31': { maghrib: 1030 },
    },
    { '2027-01-01': { fajr: 374 } },
  )
  assert.equal(snapshot.days['2027-01-01'].fajr, 374)
  assert.equal(snapshot.days['2027-01-01'].maghrib, undefined)
  assert.equal(snapshot.days['2027-01-02'].fajr, undefined)
})
