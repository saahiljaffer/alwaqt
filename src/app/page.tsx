'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import { UserCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import Script from 'next/script'
import { EventDetails } from '@/components/EventDetails'
import {
  eventsOnDay,
  googleClientId,
  type CalendarEvent,
} from '@/lib/google-calendar'
import { useGoogleCalendar } from '@/lib/use-google-calendar'
import { watchCalendarRefresh } from '@/lib/calendar-refresh'
import dayjs, { type Dayjs } from 'dayjs'
import advancedFormat from 'dayjs/plugin/advancedFormat'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import hijri, { hijriMonthBounds } from '@/lib/hijri'
import {
  Popover,
  PopoverButton,
  PopoverGroup,
  PopoverPanel,
} from '@headlessui/react'

dayjs.extend(customParseFormat)
dayjs.extend(localizedFormat)
dayjs.extend(isSameOrBefore)
dayjs.extend(isSameOrAfter)
dayjs.extend(advancedFormat)
dayjs.extend(hijri)

type PrimaryCalendar = 'hijri' | 'gregorian'

const primaryCalendarKey = 'alwaqt-primary-calendar'

type Holiday = {
  title: string
  date: string
  fallbackDate?: string
  busyStatus?: string
}

type Day = {
  hijriDay: number | null
  englishDate: string
  isCurrentMonth: boolean
  isToday: boolean
  events: Array<Holiday>
}

const holidays: Array<Holiday> = [
  {
    title: 'Ashura',
    date: '1/10',
    busyStatus: 'BUSY',
  },
  {
    title: '10th of Imam Husayn (a)',
    date: '1/20',
  },
  {
    title: 'Shahadat of Imam Zayn al-Abidin (a)',
    date: '1/25',
  },
  {
    title: '20th of Imam Husayn (a)',
    date: '1/30',
    fallbackDate: '2/1',
  },
  {
    title: 'Shahadat of Imam Hasan (a)',
    date: '2/7',
  },
  {
    title: '30th of Imam Husayn (a)',
    date: '2/10',
  },
  {
    title: '40th of Imam Husayn (a) (Chehlum/Arbain)',
    date: '2/20',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wafat of Prophet Muhammad (s)',
    date: '2/28',
  },
  {
    title: 'Shahadat of Imam Ali ar-Ridha (a)',
    date: '2/29',
  },
  {
    title: 'Wafat of Bibi Masuma Qum (a)',
    date: '3/4',
  },
  {
    title: 'Shahadat of Imam Hasan al-Askari (a)',
    date: '3/8',
  },
  {
    title: 'Eid az-Zahra (a)',
    date: '3/9',
  },
  {
    title: 'First Day of Imamat of Imam Mahdi (atfs)',
    date: '3/9',
  },
  {
    title: 'Wiladat of Prophet Muhammad (s)',
    date: '3/17',
  },
  {
    title: 'Wiladat of Imam Jafar as-Sadiq (a)',
    date: '3/17',
  },
  {
    title: 'Wiladat of Imam Hasan al-Askari',
    date: '4/10',
  },
  {
    title: 'Wiladat of Bibi Zaynab (a)',
    date: '5/5',
  },
  {
    title: 'First Fatimiyya - Shahadat of Bibi Fatima (a)',
    date: '5/13',
  },
  {
    title: 'Shahadat of Bibi Fatima (a)',
    date: '6/3',
  },
  {
    title: 'Wiladat of Bibi Fatima (a)',
    date: '6/20',
  },
  {
    title: 'Wiladat of Imam Muhammad al-Baqir (a)',
    date: '7/1',
  },
  {
    title: 'Shahadat of Imam Ali an-Naqi (a)',
    date: '7/3',
  },
  {
    title: 'Wiladat of Imam Muhammad at-Taqi (a)',
    date: '7/10',
  },
  {
    title: 'Wiladat of Imam Ali (a)',
    date: '7/13',
  },
  {
    title: 'Wafat of Bibi Zaynab (a)',
    date: '7/15',
  },
  {
    title: 'Shahadat of Imam Musa al-Kadhim (a)',
    date: '7/25',
  },
  {
    title: 'Wafat of Hazarat Abu Talib (a)',
    date: '7/26',
  },
  {
    title: 'Miraj & Mabath of Holy Prophet (s)',
    date: '7/27',
  },
  {
    title: 'Wiladat of Imam Husayn (a)',
    date: '8/3',
  },
  {
    title: 'Wiladat of Hazarat Abbas (a)',
    date: '8/4',
  },
  {
    title: 'Wiladat of Imam Ali Zayn al-Abidin (a)',
    date: '8/5',
  },
  {
    title: 'Wiladat of Imam Mahdi (atfs)',
    date: '8/15',
  },
  {
    title: 'Wafat of Bibi Khadija (a)',
    date: '9/10',
  },
  {
    title: 'Wiladat of Imam Hasan (a)',
    date: '9/15',
  },
  {
    title: 'Yawm-E-Zarbat of Imam Ali (a)',
    date: '9/19',
  },
  {
    title: 'Shahadat of Imam Ali (a)',
    date: '9/21',
  },
  {
    title: 'Laylatul Qadr',
    date: '9/23',
  },
  {
    title: 'Eid al-Fitr',
    date: '10/1',
    busyStatus: 'BUSY',
  },
  {
    title: 'Shahadat of Imam Jafar as-Sadiq (a)',
    date: '10/25',
  },
  {
    title: 'Wiladat of Imam Ali ar-Ridha (a)',
    date: '11/11',
  },
  {
    title: 'Shahadat of Imam Muhammad at-Taqi (a)',
    date: '11/29',
  },
  {
    title: 'Shahadat of Imam Muhammad al-Baqir (a)',
    date: '12/7',
  },
  {
    title: 'Shahadat of H. Muslim ibn Aqil (a)',
    date: '12/9',
  },
  {
    title: 'Eid al-Adha',
    date: '12/10',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wiladat of Imam Ali an-Naqi (a)',
    date: '12/15',
  },
  {
    title: 'Eid al-Ghadir',
    date: '12/18',
  },
  {
    title: 'Shahadat of sons of H. Muslim ibn Aqil (a)',
    date: '12/22',
  },
  {
    title: 'Eid al-Mubahala',
    date: '12/24',
  },
]

function generateCalendarArray(startOfMonth: Dayjs, endOfMonth: Dayjs) {
  const today = dayjs()
  const days: Day[] = []
  const endOfWeek = endOfMonth.endOf('week')

  for (
    let date = startOfMonth.startOf('week');
    date.isSameOrBefore(endOfWeek);
    date = date.add(1, 'day')
  ) {
    const hijriDay = date.iDay()
    const occasionDate = Number.isFinite(hijriDay) ? date.format('iM/iD') : null
    days.push({
      hijriDay: occasionDate ? hijriDay : null,
      englishDate: date.format('YYYY-MM-DD'),
      isCurrentMonth:
        date.isSameOrAfter(startOfMonth, 'day') &&
        date.isSameOrBefore(endOfMonth, 'day'),
      isToday: date.isSame(today, 'day'),
      events: holidays.filter((holiday) => holiday.date === occasionDate),
    })
  }

  return days
}

function occasionEvents(day: Day): CalendarEvent[] {
  const end = dayjs(day.englishDate).add(1, 'day').format('YYYY-MM-DD')
  return day.events.map(({ title }) => ({
    id: `occasion:${title}`,
    title,
    start: day.englishDate,
    end,
    allDay: true,
    calendarName: 'Hijri occasion',
  }))
}

function PrayerTimes({ date }: { date: string }) {
  const [times, setTimes] = useState({
    imsak: '–',
    fajr: '–',
    sunrise: '–',
    dhuhr: '–',
    sunset: '–',
    maghrib: '–',
  })
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/timings/${date}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data && !controller.signal.aborted) setTimes(data)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [date])

  return (
    <ul className="grid grid-cols-3 gap-1 whitespace-nowrap text-xs @min-[17rem]:grid-cols-5 @min-[21rem]:grid-cols-6">
      <li className="hidden text-center @min-[21rem]:block">
        <p className="font-medium">Imsak</p>
        <p>{times.imsak}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Fajr</p>
        <p>{times.fajr}</p>
      </li>
      <li className="hidden text-center @min-[17rem]:block">
        <p className="font-medium">Sunrise</p>
        <p>{times.sunrise}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Dhuhr</p>
        <p>{times.dhuhr}</p>
      </li>
      <li className="hidden text-center @min-[17rem]:block">
        <p className="font-medium">Sunset</p>
        <p>{times.sunset}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Maghrib</p>
        <p>{times.maghrib}</p>
      </li>
    </ul>
  )
}

function MonthView({
  startOfMonth,
  endOfMonth,
  primaryCalendar,
  todayJump,
  calendarEvents,
  jaffariEvents,
}: {
  startOfMonth: Dayjs
  endOfMonth: Dayjs
  primaryCalendar: PrimaryCalendar
  todayJump: number
  calendarEvents: CalendarEvent[]
  jaffariEvents: CalendarEvent[]
}) {
  const [days, setDays] = useState<Day[]>([])
  useEffect(() => {
    setDays(generateCalendarArray(startOfMonth, endOfMonth))
  }, [startOfMonth, endOfMonth])
  const grid = useRef<HTMLDivElement>(null)
  const firstDateHeader = useRef<HTMLTimeElement>(null)
  const [eventLineLimit, setEventLineLimit] = useState(0)
  const weekCount = days.length / 7
  const firstGridDate = days[0]?.englishDate
  useEffect(() => {
    const gridElement = grid.current
    const dateHeader = firstDateHeader.current
    if (!gridElement || !dateHeader || !weekCount) return
    const observer = new ResizeObserver(() => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      const gap = Number.parseFloat(getComputedStyle(gridElement).rowGap)
      const weekHeight = (gridElement.clientHeight - (weekCount - 1) * gap) / weekCount
      const eventGap = 0.125
      const availableHeight = (weekHeight - dateHeader.offsetHeight) / rem - 0.25
      setEventLineLimit(
        Math.max(0, Math.floor((availableHeight + eventGap) / (1.25 + eventGap))),
      )
    })
    observer.observe(gridElement)
    observer.observe(dateHeader)
    return () => observer.disconnect()
  }, [firstGridDate, weekCount])
  const todayCell = useRef<HTMLButtonElement>(null)
  const completedJump = useRef(0)
  useEffect(() => {
    if (todayJump !== completedJump.current && todayCell.current) {
      todayCell.current.scrollIntoView({ block: 'center' })
      completedJump.current = todayJump
    }
  }, [days, todayJump])
  return (
    <PopoverGroup className="flex min-h-0 flex-1">
      <div className="mx-2 flex min-w-0 flex-1 flex-col">
        <div className="grid grid-cols-7 gap-px border-b border-slate-300 bg-slate-200 text-center text-xs font-semibold leading-6 text-slate-700 shrink-0">
          <div className="bg-white py-2">
            S<span className="sr-only sm:not-sr-only">un</span>
          </div>
          <div className="bg-white py-2">
            M<span className="sr-only sm:not-sr-only">on</span>
          </div>
          <div className="bg-white py-2">
            T<span className="sr-only sm:not-sr-only">ue</span>
          </div>
          <div className="bg-white py-2">
            W<span className="sr-only sm:not-sr-only">ed</span>
          </div>
          <div className="bg-white py-2">
            T<span className="sr-only sm:not-sr-only">hu</span>
          </div>
          <div className="bg-white py-2">
            F<span className="sr-only sm:not-sr-only">ri</span>
          </div>
          <div className="bg-white py-2">
            S<span className="sr-only sm:not-sr-only">at</span>
          </div>
        </div>
        <div
          ref={grid}
          className="grid min-h-0 flex-1 auto-rows-[minmax(3.5rem,1fr)] grid-cols-7 gap-px overflow-y-auto bg-slate-200 text-xs text-slate-700"
        >
          {days.map((day, index) => {
            const personalEvents = eventsOnDay(calendarEvents, day.englishDate)
            const communityEvents = eventsOnDay(jaffariEvents, day.englishDate)
            const eventLines = [
              ...occasionEvents(day).map((event) => ({
                ...event,
                color: 'font-medium',
              })),
              ...communityEvents.map((event) => ({
                ...event,
                color: 'bg-olive-200 text-olive-950',
              })),
              ...personalEvents.map((event) => ({
                ...event,
                color: 'bg-sky-100 text-sky-900',
              })),
            ]
            const gregorianDay = Number(day.englishDate.slice(-2))
            const primaryDay = primaryCalendar === 'hijri' ? day.hijriDay : gregorianDay
            const secondaryDay = primaryCalendar === 'hijri' ? gregorianDay : day.hijriDay
            const hasOverflow = eventLines.length > eventLineLimit
            const visibleEventCount = hasOverflow
              ? Math.max(0, eventLineLimit - 1)
              : eventLines.length
            return (
              <Popover
                key={day.englishDate}
                className={clsx(
                  day.events.length > 0
                    ? 'bg-olive-100 font-semibold text-olive-950'
                    : day.isCurrentMonth
                    ? 'bg-white'
                    : 'bg-slate-50 text-slate-500',
                  '@container relative flex min-w-0 w-full flex-col justify-start overflow-hidden text-start data-open:ring-2 data-open:ring-olive-600 data-open:ring-inset',
                )}
              >
                <PopoverButton
                  type="button"
                  ref={day.isToday && day.isCurrentMonth ? todayCell : undefined}
                  disabled={primaryDay === null}
                  aria-haspopup="dialog"
                  aria-label={`${day.isToday ? 'Today, ' : ''}${dayjs(day.englishDate).format('dddd, MMMM Do, YYYY')}, day details`}
                  className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-olive-600 disabled:cursor-default"
                />
                <time
                  ref={index === 0 ? firstDateHeader : undefined}
                  dateTime={day.englishDate}
                  aria-hidden="true"
                  className="pointer-events-none flex h-14 w-full shrink-0 flex-col items-end gap-0.5 px-1 pt-0.5 leading-4 @min-[3.5rem]:h-10 @min-[3.5rem]:flex-row-reverse @min-[3.5rem]:items-center @min-[3.5rem]:justify-between @min-[3.5rem]:pt-0 @min-[5rem]:px-3"
                >
                  <span
                    className={clsx(
                      'inline-flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold sm:h-9 sm:w-9',
                      day.isToday &&
                        'bg-olive-300 text-black ring-1 ring-white/80',
                    )}
                  >
                    {primaryDay}
                  </span>
                  {secondaryDay !== null && (
                    <span className="w-8 text-center text-xs opacity-80 sm:w-9 @min-[3.5rem]:w-auto">
                      {secondaryDay}
                    </span>
                  )}
                </time>
                <span className="grid w-full gap-y-0.5 px-1 sm:px-3">
                  {eventLines.slice(0, visibleEventCount).map((event) => {
                    let label = event.title
                    if (!event.allDay) {
                      const start = dayjs(event.start)
                      const time = start.format(start.minute() === 0 ? 'ha' : 'h:mma')
                      label = `${time} • ${event.title}`
                    }
                    return (
                      <EventDetails
                        key={event.id}
                        event={event}
                        label={label}
                        className={clsx(
                          'relative block h-5 w-full cursor-pointer truncate rounded-sm px-1 text-left leading-5 hover:brightness-95 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-olive-600',
                          event.color,
                        )}
                      >
                        {label}
                      </EventDetails>
                    )
                  })}
                  {hasOverflow && (
                    <span className={eventLineLimit ? 'pointer-events-none block h-5 truncate px-1 leading-5' : 'sr-only'}>
                      +{eventLines.length - visibleEventCount}
                      <span className="sr-only sm:not-sr-only"> more</span>
                    </span>
                  )}
                </span>
                <DayDetails
                  day={day}
                  primaryCalendar={primaryCalendar}
                  events={[...communityEvents, ...personalEvents]}
                />
              </Popover>
            )
          })}
        </div>
      </div>
    </PopoverGroup>
  )
}

function DayDetails({
  day,
  primaryCalendar,
  events,
}: {
  day: Day
  primaryCalendar: PrimaryCalendar
  events: CalendarEvent[]
}) {
  const date = dayjs(day.englishDate)
  const hijriDate = day.hijriDay === null ? null : date.format('iDo iMMMM iYYYY')
  const gregorianDate = date.format('ddd, MMM Do, YYYY')
  const title = primaryCalendar === 'hijri' ? hijriDate ?? gregorianDate : gregorianDate
  const subtitle = primaryCalendar === 'hijri' ? gregorianDate : hijriDate
  const sortedEvents = [...events].sort(
    (left, right) =>
      Number(right.allDay) - Number(left.allDay) ||
      Date.parse(left.start) - Date.parse(right.start),
  )
  const heading = useId()
  return (
    <PopoverPanel
      focus
      role="dialog"
      aria-labelledby={heading}
      anchor={{ to: 'bottom end', gap: 6, padding: 8 }}
      className="z-30 max-h-[min(30rem,calc(100dvh-1rem))] w-96 max-w-[calc(100dvw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl"
    >
      {({ close }) => (
        <PopoverGroup>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={heading} className="text-lg font-semibold leading-tight text-slate-900">
                {title}
              </h2>
              <p className="text-sm leading-tight text-slate-600">
                {subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => close()}
              aria-label="Close day details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
            >
              <XMarkIcon aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          {(day.events.length > 0 || sortedEvents.length > 0) && (
            <ul aria-label="Events" className="mt-4 space-y-1 text-sm">
              {occasionEvents(day).map((event) => (
                <li key={event.id}>
                  <EventDetails
                    event={event}
                    className="w-full cursor-pointer rounded-sm bg-olive-100 px-2 py-1 text-left font-medium text-olive-950 hover:bg-olive-200"
                  >
                    {event.title}
                  </EventDetails>
                </li>
              ))}
              {sortedEvents.map((event) => (
                <li key={event.id}>
                  <EventDetails
                    event={event}
                    className={clsx(
                      'w-full cursor-pointer rounded-sm px-2 py-1 text-left',
                      event.id.startsWith('jaffari:')
                        ? 'bg-olive-100 text-olive-950 hover:bg-olive-200'
                        : 'bg-sky-50 text-sky-950 hover:bg-sky-100',
                    )}
                  >
                    <span className="mr-2 opacity-80">
                      {event.allDay ? 'All day' : dayjs(event.start).format('h:mm A')}
                    </span>
                    {event.title}
                    {event.calendarName && (
                      <span className="block text-xs opacity-80">{event.calendarName}</span>
                    )}
                  </EventDetails>
                </li>
              ))}
            </ul>
          )}
          <section className="@container mt-4 border-t border-slate-200 pt-3">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Prayer times</h3>
            <PrayerTimes key={day.englishDate} date={day.englishDate} />
          </section>
        </PopoverGroup>
      )}
    </PopoverPanel>
  )
}

function CalendarMenu({
  calendar,
  primaryCalendar,
  onCalendarChange,
}: {
  calendar: ReturnType<typeof useGoogleCalendar>
  primaryCalendar: PrimaryCalendar
  onCalendarChange: (value: PrimaryCalendar) => void
}) {
  const [scriptReady, setScriptReady] = useState(false)
  const [scriptFailed, setScriptFailed] = useState(false)
  const itemClass =
    'block w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-slate-100 disabled:opacity-50'
  const status = calendar.status || (scriptFailed
    ? 'Google sign-in could not load.'
    : calendar.loading ? 'Refreshing events…' : '')

  return (
    <Popover>
      {googleClientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setScriptReady(true)}
          onError={() => setScriptFailed(true)}
        />
      )}
      <PopoverButton
        aria-label="Calendar and account settings"
        className="inline-flex size-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
      >
        <UserCircleIcon className="h-6 w-6" aria-hidden="true" />
      </PopoverButton>
      <PopoverPanel
        anchor="bottom end"
        className="z-20 w-64 rounded-md border border-slate-200 bg-white p-3 text-slate-900 shadow-lg"
      >
        <label className="block text-sm font-medium">
          Primary calendar
          <select
            value={primaryCalendar}
            onChange={(event) => onCalendarChange(event.currentTarget.value === 'gregorian' ? 'gregorian' : 'hijri')}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-normal"
          >
            <option value="hijri">Hijri</option>
            <option value="gregorian">Gregorian</option>
          </select>
        </label>
        {googleClientId && (
          <div className="mt-3 border-t border-slate-200 pt-2">
            {calendar.account?.email && (
              <p className="break-all px-2 pb-1 text-xs text-slate-600">{calendar.account.email}</p>
            )}
            <button
              type="button"
              className={itemClass}
              disabled={calendar.connected ? calendar.loading : !scriptReady || !calendar.ready || calendar.connecting}
              onClick={calendar.connected ? calendar.refresh : calendar.connect}
            >
              {calendar.connected ? 'Refresh' : calendar.connecting ? 'Connecting…' : calendar.account ? 'Reconnect' : 'Sign in with Google'}
            </button>
            {calendar.account && (
              <button
                type="button"
                className={itemClass}
                disabled={calendar.connecting}
                onClick={calendar.disconnect}
              >
                Disconnect
              </button>
            )}
            {status && <p role="status" className="px-2 pt-1 text-xs text-slate-600">{status}</p>}
          </div>
        )}
      </PopoverPanel>
    </Popover>
  )
}

function hijriMonthStart(year: number, month: number) {
  return dayjs(`${year}-${month}-01`, 'iYYYY-iM-iDD')
}

function followingHijriMonth(year: number, month: number) {
  return month === 12
    ? hijriMonthStart(year + 1, 1)
    : hijriMonthStart(year, month + 1)
}

const { first, last } = hijriMonthBounds
const firstSupportedDate = hijriMonthStart(first.year, first.month)
const lastSupportedDate = followingHijriMonth(last.year, last.month).subtract(1, 'day')

function supportedDate(date: Dayjs) {
  if (date.isBefore(firstSupportedDate, 'day')) return firstSupportedDate
  if (date.isAfter(lastSupportedDate, 'day')) return lastSupportedDate
  return date
}

function formatHijriRange(start: Dayjs, end: Dayjs) {
  const firstDay = supportedDate(start)
  const lastDay = supportedDate(end)
  const startFormat =
    firstDay.iYear() !== lastDay.iYear()
      ? 'iD iMMMM iYYYY'
      : firstDay.iMonth() !== lastDay.iMonth()
        ? 'iD iMMMM'
        : 'iD'
  return `${firstDay.format(startFormat)} – ${lastDay.format('iD iMMMM iYYYY')}`
}

export default function Page() {
  const [primaryCalendar, setPrimaryCalendar] = useState<PrimaryCalendar>('hijri')
  const [anchorDate, setAnchorDate] = useState(() =>
    supportedDate(dayjs()).format('YYYY-MM-DD'),
  )
  useEffect(() => {
    try {
      if (localStorage.getItem(primaryCalendarKey) === 'gregorian') setPrimaryCalendar('gregorian')
    } catch {}
  }, [])

  function changePrimaryCalendar(value: PrimaryCalendar) {
    setPrimaryCalendar(value)
    try {
      localStorage.setItem(primaryCalendarKey, value)
    } catch {}
  }
  const [todayJump, setTodayJump] = useState(0)
  const [jaffariEvents, setJaffariEvents] = useState<CalendarEvent[]>([])
  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function refreshJaffari() {
      if (loading) return
      loading = true
      try {
        const response = await fetch('/api/jaffari', { signal: controller.signal })
        if (!response.ok) return
        const events: CalendarEvent[] = await response.json()
        if (!controller.signal.aborted) setJaffariEvents(events)
      } catch {
        // Keep the last successful response available if the feed is down.
      } finally {
        loading = false
      }
    }

    void refreshJaffari()
    const stopWatching = watchCalendarRefresh(refreshJaffari)
    return () => {
      stopWatching()
      controller.abort()
    }
  }, [])

  const date = dayjs(anchorDate)
  const isHijri = primaryCalendar === 'hijri'
  const startOfMonth = isHijri
    ? hijriMonthStart(date.iYear(), date.iMonth() + 1)
    : date.startOf('month')
  const endOfMonth = isHijri
    ? followingHijriMonth(date.iYear(), date.iMonth() + 1).subtract(1, 'day')
    : date.endOf('month').startOf('day')
  const previousDate = startOfMonth.subtract(1, 'day')
  const nextDate = endOfMonth.add(1, 'day')
  const startDate = startOfMonth.startOf('week')
  const endDate = endOfMonth.endOf('week')
  // All-day events are interpreted in the Google calendar's time zone.
  const calendar = useGoogleCalendar(
    startDate.subtract(2, 'day').toISOString(),
    endDate.add(2, 'day').toISOString(),
  )
  const gregorianRange = new Intl.DateTimeFormat('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
    .formatRange(startOfMonth.toDate(), endOfMonth.toDate())
    .replace(/\s*–\s*/g, ' – ')

  return (
    <div className="col-span-3 flex h-dvh max-h-screen w-full flex-col overflow-hidden tabular-nums">
      <header className="shrink-0 border-b border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 sm:px-6">
          <button
            type="button"
            aria-label="alwaqt, go to today"
            className="cursor-pointer appearance-none border-0 bg-transparent p-0 font-semibold text-slate-900"
            onClick={() => {
              setAnchorDate(supportedDate(dayjs()).format('YYYY-MM-DD'))
              setTodayJump((jump) => jump + 1)
            }}
          >
            alwaqt
          </button>
          <CalendarMenu
            calendar={calendar}
            primaryCalendar={primaryCalendar}
            onCalendarChange={changePrimaryCalendar}
          />
        </div>

        <div className="flex justify-center px-3 py-4 sm:px-6">
          <div className="grid w-full max-w-sm grid-cols-[2rem_minmax(0,1fr)_2rem] items-start">
            <button
              type="button"
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              disabled={!startOfMonth.isAfter(firstSupportedDate, 'day')}
              onClick={() => setAnchorDate(supportedDate(previousDate).format('YYYY-MM-DD'))}
            >
              <ChevronLeftIcon className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="px-1 text-center">
              <h1 className="text-lg font-semibold leading-8 text-slate-900 sm:text-xl">
                {startOfMonth.format(isHijri ? 'iMMMM iYYYY' : 'MMMM YYYY')}
              </h1>
              <p className="text-xs text-slate-600 sm:text-sm">
                {isHijri ? gregorianRange : formatHijriRange(startOfMonth, endOfMonth)}
              </p>
            </div>

            <button
              type="button"
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              disabled={!endOfMonth.isBefore(lastSupportedDate, 'day')}
              onClick={() => setAnchorDate(supportedDate(nextDate).format('YYYY-MM-DD'))}
            >
              <ChevronRightIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <MonthView
        startOfMonth={startOfMonth}
        endOfMonth={endOfMonth}
        primaryCalendar={primaryCalendar}
        todayJump={todayJump}
        calendarEvents={calendar.snapshot?.events ?? []}
        jaffariEvents={jaffariEvents}
      />
    </div>
  )
}
