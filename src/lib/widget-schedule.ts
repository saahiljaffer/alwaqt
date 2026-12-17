import dayjs, { type Dayjs } from 'dayjs'
import { firstSupportedDate, lastSupportedDate } from './calendar-position'
import { occasions, resolveOccasionDate } from './occasions.mjs'
import type { PrayerSchedule } from './nojumi-prayer-times'

export function occasionsOn(date: Dayjs) {
  if (!Number.isFinite(date.iDay())) return []
  const key = date.format('iM/iD')
  return occasions.filter(
    (occasion) =>
      occasion.date === key ||
      (occasion.fallbackDate === key &&
        resolveOccasionDate(dayjs, date.iYear(), occasion).isSame(date, 'day')),
  )
}

export function widgetSchedule(
  today: string,
  location: string,
  current: PrayerSchedule,
  following?: PrayerSchedule | null,
) {
  const start = dayjs(today)
  const days = Object.fromEntries(
    Array.from({ length: 92 }, (_, index) => {
      const date = start.add(index, 'day')
      const key = date.format('YYYY-MM-DD')
      const { fajr, dhuhr, maghrib } = current[key] ?? following?.[key] ?? {}
      const supported =
        !date.isBefore(firstSupportedDate, 'day') &&
        !date.isAfter(lastSupportedDate, 'day')
      return [
        key,
        {
          hijri: supported ? date.format('iD iMMMM iYYYY') : '',
          occasion: supported ? occasionsOn(date)[0]?.title : undefined,
          fajr,
          dhuhr,
          maghrib,
        },
      ]
    }),
  )
  return { location, days }
}
