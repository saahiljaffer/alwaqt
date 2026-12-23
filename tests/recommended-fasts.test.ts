import assert from 'node:assert/strict'
import { test } from 'node:test'
import dayjs from 'dayjs'
import {
  hijriMonthStart,
  followingHijriMonth,
} from '../src/lib/calendar-position'
import { recommendedFast } from '../src/lib/recommended-fasts.mjs'
import { occasionsOn } from '../src/lib/widget-schedule'

function fast(month: number, day: number) {
  return recommendedFast(hijriMonthStart(1448, month).add(day - 1, 'day'))
}

test('monthly weekday rules follow the actual Hijri month length', () => {
  for (let month = 1; month <= 12; month++) {
    if (month === 9) continue
    const start = hijriMonthStart(1448, month)
    const length = followingHijriMonth(1448, month).diff(start, 'day')
    const dates = Array.from({ length }, (_, i) => start.add(i, 'day'))
    const thursdays = dates.filter((d) => d.day() === 4)
    const wednesday = dates.find((d) => d.day() === 3 && d.iDay() > 10)
    const expected = [thursdays[0], wednesday, thursdays.at(-1)].filter(
      (d) => !(month === 10 && d?.iDay() === 1),
    )
    assert.deepEqual(
      dates.filter((d) => recommendedFast(d)?.includes('mudd')),
      expected,
    )
    for (const day of [13, 14, 15])
      assert.match(fast(month, day) ?? '', /13th–15th/)
  }
})

test('special dates and ranges retain overlapping reasons without adding events', () => {
  for (const [m, d] of [
    [1, 1],
    [1, 3],
    [1, 7],
    [3, 17],
    [5, 15],
    [7, 27],
    [11, 25],
    [11, 29],
    [12, 18],
    [12, 24],
  ])
    assert.ok(fast(m, d))
  for (let d = 1; d <= 10; d++) {
    assert.equal(Boolean(fast(10, d)?.includes('Shawwāl')), d >= 4 && d <= 9)
    assert.equal(Boolean(fast(12, d)?.includes('Ḥijjah')), d <= 9)
  }
  assert.match(fast(12, 9) ?? '', /too weak/)
  assert.deepEqual(
    occasionsOn(hijriMonthStart(1448, 7).add(26, 'day')).map((o) => o.title),
    ['Miraj & Mabath of Holy Prophet (s)'],
  )
})

test('Rajab and Shaʿbān only highlight individually recommended days', () => {
  function highlightedDays(month: number) {
    const length = followingHijriMonth(1448, month).diff(
      hijriMonthStart(1448, month),
      'day',
    )
    return Array.from({ length }, (_, i) => i + 1).filter((d) => fast(month, d))
  }
  assert.deepEqual(highlightedDays(7), [7, 13, 14, 15, 27, 28])
  assert.deepEqual(highlightedDays(8), [5, 11, 13, 14, 15, 26])
  assert.match(fast(7, 27) ?? '', /Mabaʿth/)
})

test('Ramadan, Ashura and the two Eids are excluded', () => {
  for (let d = 1; d <= 29; d++) assert.equal(fast(9, d), undefined)
  for (const [m, d] of [
    [1, 10],
    [10, 1],
    [12, 10],
  ])
    assert.equal(fast(m, d), undefined)
  assert.equal(recommendedFast(dayjs('2026-03-20')), undefined)
})

test('Nawrūz follows the local date of the March equinox', () => {
  const local = dayjs('2028-03-20T02:17:00Z').startOf('day')
  assert.match(recommendedFast(local) ?? '', /Nawrūz/)
  assert.doesNotMatch(recommendedFast(local.add(1, 'day')) ?? '', /Nawrūz/)
})
