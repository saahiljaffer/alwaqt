import dayjs, { type Dayjs } from 'dayjs'
import advancedFormat from 'dayjs/plugin/advancedFormat'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import hijri, { hijriMonthBounds } from '@/lib/hijri'

dayjs.extend(customParseFormat)
dayjs.extend(localizedFormat)
dayjs.extend(isSameOrBefore)
dayjs.extend(isSameOrAfter)
dayjs.extend(advancedFormat)
dayjs.extend(hijri)

export const views = ['Month', 'Week', 'Day'] as const
export type View = (typeof views)[number]

export function hijriMonthStart(year: number, month: number) {
  return dayjs(`${year}-${month}-01`, 'iYYYY-iM-iDD')
}

export function followingHijriMonth(year: number, month: number) {
  return month === 12
    ? hijriMonthStart(year + 1, 1)
    : hijriMonthStart(year, month + 1)
}

const { first, last } = hijriMonthBounds
export const firstSupportedDate = hijriMonthStart(first.year, first.month)
export const lastSupportedDate = followingHijriMonth(
  last.year,
  last.month,
).subtract(1, 'day')

export function supportedDate(date: Dayjs) {
  if (date.isBefore(firstSupportedDate, 'day')) return firstSupportedDate
  if (date.isAfter(lastSupportedDate, 'day')) return lastSupportedDate
  return date
}

export function calendarDate(value?: string) {
  // The Hijri plugin handles format-string parsing. Round-trip civil dates instead.
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = dayjs(value)
    if (date.format('YYYY-MM-DD') === value)
      return supportedDate(date).format('YYYY-MM-DD')
  }
  return supportedDate(dayjs()).format('YYYY-MM-DD')
}

export type CalendarPosition = { date: string; view: View }
