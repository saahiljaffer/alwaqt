'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import Script from 'next/script'
import { TimeGrid, prayerEvents } from '@/components/TimeGrid'
import { displayTime } from '@/lib/nojumi-prayer-times'
import { NewEvent } from '@/components/NewEvent'
import { EventDetails } from '@/components/EventDetails'
import {
  eventsOnDay,
  googleClientId,
  type CalendarEvent,
} from '@/lib/google-calendar'
import { PrayerTracker, PrayerSession } from '@/components/PrayerTracker'
import { centres } from '@/lib/centres'
import { feeds, readState, writeState } from '@/lib/local-state'
import { guest } from '@/lib/state-model'
import { useLocalState } from '@/lib/use-local-state'
import { useGoogleCalendar, useGoogleSession } from '@/lib/use-google-calendar'
import { watchCalendarRefresh } from '@/lib/calendar-refresh'
import { useNojumiPrayerTimes } from '@/lib/use-nojumi-prayer-times'
import dayjs, { type Dayjs } from 'dayjs'
import advancedFormat from 'dayjs/plugin/advancedFormat'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import hijri, { hijriMonthBounds } from '@/lib/hijri'
import {
  occasions,
  resolveOccasionDate,
  type Occasion,
} from '@/lib/occasions.mjs'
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

const views = ['Month', 'Week', 'Day'] as const
type View = (typeof views)[number]
type PrimaryCalendar = 'hijri' | 'gregorian'

const primaryCalendarKey = 'alwaqt-primary-calendar'

type Day = {
  hijriDay: number | null
  englishDate: string
  isCurrentMonth: boolean
  isToday: boolean
  events: Occasion[]
}

function generateCalendarArray(
  start: Dayjs,
  end: Dayjs,
  monthStart = start,
  monthEnd = end,
) {
  const today = dayjs()
  const days: Day[] = []

  for (
    let date = start;
    date.isSameOrBefore(end, 'day');
    date = date.add(1, 'day')
  ) {
    const hijriDay = date.iDay()
    const occasionDate = Number.isFinite(hijriDay) ? date.format('iM/iD') : null
    const events = occasionDate
      ? occasions.filter(
          (occasion) =>
            occasion.date === occasionDate ||
            (occasion.fallbackDate === occasionDate &&
              resolveOccasionDate(dayjs, date.iYear(), occasion).isSame(
                date,
                'day',
              )),
        )
      : []
    days.push({
      hijriDay: occasionDate ? hijriDay : null,
      englishDate: date.format('YYYY-MM-DD'),
      isCurrentMonth:
        date.isSameOrAfter(monthStart, 'day') &&
        date.isSameOrBefore(monthEnd, 'day'),
      isToday: date.isSame(today, 'day'),
      events,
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
    calendarName: `Hijri occasion · ${dayjs(day.englishDate).format(
      'iD iMMMM iYYYY',
    )} AH`,
  }))
}

function PrayerTimes({
  date,
  prayerTimes,
}: {
  date: string
  prayerTimes: ReturnType<typeof useNojumiPrayerTimes>
}) {
  const schedule = prayerTimes.scheduleFor(date)
  const times = schedule?.[date]
  if (!times) {
    return (
      <p role="status" className="text-xs text-slate-600">
        {schedule === undefined
          ? 'Loading prayer times…'
          : 'Prayer times unavailable.'}
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-3 gap-1 whitespace-nowrap text-xs @min-[17rem]:grid-cols-5 @min-[21rem]:grid-cols-6">
      <li className="hidden text-center @min-[21rem]:block">
        <p className="font-medium">Imsak</p>
        <p>{displayTime(times.imsak) ?? '–'}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Fajr</p>
        <p>{displayTime(times.fajr) ?? '–'}</p>
      </li>
      <li className="hidden text-center @min-[17rem]:block">
        <p className="font-medium">Sunrise</p>
        <p>{displayTime(times.sunrise) ?? '–'}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Dhuhr</p>
        <p>{displayTime(times.dhuhr) ?? '–'}</p>
      </li>
      <li className="hidden text-center @min-[17rem]:block">
        <p className="font-medium">Sunset</p>
        <p>{displayTime(times.sunset) ?? '–'}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Maghrib</p>
        <p>{displayTime(times.maghrib) ?? '–'}</p>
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
  prayerTimes,
}: {
  startOfMonth: Dayjs
  endOfMonth: Dayjs
  primaryCalendar: PrimaryCalendar
  todayJump: number
  calendarEvents: CalendarEvent[]
  jaffariEvents: CalendarEvent[]
  prayerTimes: ReturnType<typeof useNojumiPrayerTimes>
}) {
  const [days, setDays] = useState<Day[]>([])
  useEffect(() => {
    setDays(
      generateCalendarArray(
        startOfMonth.startOf('week'),
        endOfMonth.endOf('week'),
        startOfMonth,
        endOfMonth,
      ),
    )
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
      const rem = Number.parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      )
      const gap = Number.parseFloat(getComputedStyle(gridElement).rowGap)
      const weekHeight =
        (gridElement.clientHeight - (weekCount - 1) * gap) / weekCount
      const eventGap = 0.125
      const availableHeight =
        (weekHeight - dateHeader.offsetHeight) / rem - 0.25
      setEventLineLimit(
        Math.max(
          0,
          Math.floor((availableHeight + eventGap) / (1.25 + eventGap)),
        ),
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
            const primaryDay =
              primaryCalendar === 'hijri' ? day.hijriDay : gregorianDay
            const secondaryDay =
              primaryCalendar === 'hijri' ? gregorianDay : day.hijriDay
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
                  ref={
                    day.isToday && day.isCurrentMonth ? todayCell : undefined
                  }
                  disabled={primaryDay === null}
                  aria-haspopup="dialog"
                  aria-label={`${day.isToday ? 'Today, ' : ''}${dayjs(
                    day.englishDate,
                  ).format('dddd, MMMM Do, YYYY')}, day details`}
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
                      const time = start.format(
                        start.minute() === 0 ? 'ha' : 'h:mma',
                      )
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
                    <span
                      className={
                        eventLineLimit
                          ? 'pointer-events-none block h-5 truncate px-1 leading-5'
                          : 'sr-only'
                      }
                    >
                      +{eventLines.length - visibleEventCount}
                      <span className="sr-only sm:not-sr-only"> more</span>
                    </span>
                  )}
                </span>
                <DayDetails
                  day={day}
                  primaryCalendar={primaryCalendar}
                  events={[...communityEvents, ...personalEvents]}
                  prayerTimes={prayerTimes}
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
  prayerTimes,
}: {
  day: Day
  primaryCalendar: PrimaryCalendar
  events: CalendarEvent[]
  prayerTimes: ReturnType<typeof useNojumiPrayerTimes>
}) {
  const date = dayjs(day.englishDate)
  const hijriDate =
    day.hijriDay === null ? null : date.format('iDo iMMMM iYYYY')
  const gregorianDate = date.format('ddd, MMM Do, YYYY')
  const title =
    primaryCalendar === 'hijri' ? hijriDate ?? gregorianDate : gregorianDate
  const subtitle = primaryCalendar === 'hijri' ? gregorianDate : hijriDate
  const heading = useId()
  return (
    <PopoverPanel
      role="dialog"
      aria-labelledby={heading}
      anchor={{ to: 'bottom end', gap: 6, padding: 8 }}
      className="z-30 max-h-[min(30rem,calc(100dvh-1rem))] w-96 max-w-[calc(100dvw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl"
    >
      {({ close }) => (
        <PopoverGroup>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={heading}
                className="text-lg font-semibold leading-tight text-slate-900"
              >
                {title}
              </h2>
              <p className="text-sm leading-tight text-slate-600">{subtitle}</p>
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

          <Agenda day={day} events={events} prayerTimes={prayerTimes} />
        </PopoverGroup>
      )}
    </PopoverPanel>
  )
}

function Agenda({
  day,
  events,
  prayerTimes,
}: {
  day: Day
  events: CalendarEvent[]
  prayerTimes: ReturnType<typeof useNojumiPrayerTimes>
}) {
  const sortedEvents = [...events].sort(
    (left, right) =>
      Number(right.allDay) - Number(left.allDay) ||
      Date.parse(left.start) - Date.parse(right.start),
  )
  return (
    <>
      {!day.events.length && !events.length && (
        <p className="mt-3 text-sm text-slate-500">No events</p>
      )}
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
                  {event.allDay
                    ? 'All day'
                    : dayjs(event.start).format('h:mm A')}
                </span>
                {event.title}
                {event.calendarName && (
                  <span className="block text-xs opacity-80">
                    {event.calendarName}
                  </span>
                )}
              </EventDetails>
            </li>
          ))}
        </ul>
      )}
      <section className="@container mt-4 border-t border-slate-200 pt-3">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          Prayer times · {prayerTimes.locationName}
        </h3>
        <PrayerTimes
          key={day.englishDate}
          date={day.englishDate}
          prayerTimes={prayerTimes}
        />
      </section>
      <PrayerTracker date={day.englishDate} />
    </>
  )
}

function CalendarMenu({
  local,
  calendar,
  primaryCalendar,
  onCalendarChange,
  prayerTimes,
}: {
  local: ReturnType<typeof useLocalState>
  calendar: ReturnType<typeof useGoogleCalendar>
  primaryCalendar: PrimaryCalendar
  onCalendarChange: (value: PrimaryCalendar) => void
  prayerTimes: ReturnType<typeof useNojumiPrayerTimes>
}) {
  const [scriptReady, setScriptReady] = useState(false)
  const [scriptFailed, setScriptFailed] = useState(false)
  const itemClass =
    'block w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-slate-100 disabled:opacity-50'
  const accountError =
    calendar.error || (scriptFailed ? 'Google sign-in could not load.' : '')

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
        <Bars3Icon className="h-6 w-6" aria-hidden="true" />
      </PopoverButton>
      <PopoverPanel
        anchor="bottom end"
        className="z-20 max-h-[calc(100dvh-4rem)] overflow-y-auto w-72 rounded-md border border-slate-200 bg-white p-3 text-slate-900 shadow-lg"
      >
        <label className="block text-sm font-medium">
          Primary calendar
          <select
            value={primaryCalendar}
            onChange={(event) =>
              onCalendarChange(
                event.currentTarget.value === 'gregorian'
                  ? 'gregorian'
                  : 'hijri',
              )
            }
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-normal"
          >
            <option value="hijri">Hijri</option>
            <option value="gregorian">Gregorian</option>
          </select>
        </label>
        <label className="mt-3 block text-sm font-medium">
          Community centre
          <select
            value={local.centre}
            onChange={(event) =>
              local.save('centre', event.currentTarget.value)
            }
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-normal"
          >
            {Object.entries(centres).map(([id, name]) => (
              <option key={id} value={id}>
                {name} ({id.toUpperCase()})
              </option>
            ))}
          </select>
        </label>
        <div className="mt-3 border-t border-slate-200 pt-2">
          <p className="px-2 text-sm font-medium">Prayer times</p>
          <p className="px-2 text-xs text-slate-600">
            {prayerTimes.locationName}
          </p>
          <button
            type="button"
            className={itemClass}
            disabled={prayerTimes.locating}
            onClick={prayerTimes.requestDeviceLocation}
          >
            {prayerTimes.locating
              ? 'Getting location…'
              : prayerTimes.usesDeviceLocation
              ? 'Update location'
              : 'Use my location'}
          </button>
          {prayerTimes.usesDeviceLocation && (
            <button
              type="button"
              className={itemClass}
              disabled={prayerTimes.locating}
              onClick={prayerTimes.resetLocation}
            >
              Use {centres[local.centre]}
            </button>
          )}
          {prayerTimes.locationError && (
            <p role="status" className="px-2 pt-1 text-xs text-slate-600">
              {prayerTimes.locationError}
            </p>
          )}
        </div>
        {googleClientId && (
          <div className="mt-3 border-t border-slate-200 pt-2">
            {calendar.account?.email && (
              <p className="break-all px-2 pb-1 text-xs text-slate-600">
                {calendar.account.email}
              </p>
            )}
            {calendar.connected && (
              <button
                type="button"
                className={itemClass}
                onClick={local.importGuest}
              >
                Copy guest prayers and preferences to this account
              </button>
            )}
            {calendar.connected && (
              <button
                type="button"
                className={itemClass}
                disabled={calendar.loading}
                onClick={() => {
                  calendar.refresh()
                  local.refresh()
                }}
              >
                Refresh
              </button>
            )}
            {!calendar.account && (
              <button
                type="button"
                className={itemClass}
                disabled={!scriptReady || !calendar.ready || calendar.connecting}
                onClick={calendar.connect}
              >
                {calendar.connecting ? 'Connecting…' : 'Sign in with Google'}
              </button>
            )}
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
            {accountError && (
              <p role="status" className="px-2 pt-1 text-xs text-slate-600">
                {accountError}
              </p>
            )}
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
const lastSupportedDate = followingHijriMonth(last.year, last.month).subtract(
  1,
  'day',
)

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
  const session = useGoogleSession()
  const subject = session.account?.sub ?? guest
  const local = useLocalState(subject, session.token?.value)
  const { calendar: primaryCalendar, centre } = local
  const [view, setView] = useState<View>('Month')
  const [anchorDate, setAnchorDate] = useState(() =>
    supportedDate(dayjs()).format('YYYY-MM-DD'),
  )
  useEffect(() => {
    if (!session.ready) return
    async function migrate() {
      const value = localStorage.getItem(primaryCalendarKey)
      if (value !== 'hijri' && value !== 'gregorian') return
      if (!(await readState(subject, 'calendar')))
        await writeState(subject, 'calendar', value)
      localStorage.removeItem(primaryCalendarKey)
    }
    void migrate().catch(() => {})
  }, [subject, session.ready])

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey
      )
        return
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input,textarea,select,[contenteditable],[role="dialog"],[id^="headlessui-popover-panel"]',
        )
      )
        return
      const next = views.find(
        (view) => view[0].toLowerCase() === event.key.toLowerCase(),
      )
      if (next) {
        event.preventDefault()
        setView(next)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const [todayJump, setTodayJump] = useState(0)
  const [feed, setFeed] = useState<{
    centre: string
    events: CalendarEvent[]
  }>()
  const jaffariEvents = feed?.centre === centre ? feed.events : []
  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function refreshJaffari() {
      if (loading) return
      loading = true
      try {
        const response = await fetch(`/api/jaffari?centre=${centre}`, {
          signal: controller.signal,
        })
        if (!response.ok) return
        const events: CalendarEvent[] = await response.json()
        if (!controller.signal.aborted) {
          setFeed({ centre, events })
          void feeds.put(events, centre).catch(() => {})
        }
      } catch {
        // Keep the last successful response available if the feed is down.
      } finally {
        loading = false
      }
    }

    void feeds
      .get(centre)
      .then((events) => {
        if (events && !controller.signal.aborted)
          setFeed((previous) =>
            previous?.centre === centre ? previous : { centre, events },
          )
      })
      .catch(() => {})
    void refreshJaffari()
    const stopWatching = watchCalendarRefresh(refreshJaffari)
    return () => {
      stopWatching()
      controller.abort()
    }
  }, [centre])

  const date = dayjs(anchorDate)
  const isHijri = primaryCalendar === 'hijri'
  const startOfMonth = isHijri
    ? hijriMonthStart(date.iYear(), date.iMonth() + 1)
    : date.startOf('month')
  const endOfMonth = isHijri
    ? followingHijriMonth(date.iYear(), date.iMonth() + 1).subtract(1, 'day')
    : date.endOf('month').startOf('day')
  const month = view === 'Month'
  const week = view === 'Week'
  const startDate = month
    ? startOfMonth.startOf('week')
    : week
    ? supportedDate(date.startOf('week'))
    : date
  const endDate = month
    ? endOfMonth.endOf('week')
    : week
    ? supportedDate(date.endOf('week')).endOf('day')
    : date.endOf('day')
  const start = month ? startOfMonth : startDate
  const end = month ? endOfMonth : endDate
  const previousDate = month
    ? start.subtract(1, 'day')
    : date.subtract(1, week ? 'week' : 'day')
  const nextDate = month
    ? end.add(1, 'day')
    : date.add(1, week ? 'week' : 'day')
  const prayerTimes = useNojumiPrayerTimes(startDate.year(), endDate.year(), centre)
  // All-day events are interpreted in the Google calendar's time zone.
  const calendar = useGoogleCalendar(
    startDate.subtract(2, 'day').toISOString(),
    endDate.add(2, 'day').toISOString(),
    session,
  )
  const schedule =
    view === 'Day' ? prayerTimes.scheduleFor(anchorDate) : undefined
  const times = schedule?.[anchorDate]
  const gregorianRange = new Intl.DateTimeFormat('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
    .formatRange(start.toDate(), end.toDate())
    .replace(/\s*–\s*/g, ' – ')

  const hijriRange =
    view === 'Day'
      ? date.format('iD iMMMM iYYYY')
      : formatHijriRange(start, end)
  const gregorianLabel =
    view === 'Day' ? date.format('dddd, MMM D, YYYY') : gregorianRange
  const title = month
    ? start.format(isHijri ? 'iMMMM iYYYY' : 'MMMM YYYY')
    : isHijri
    ? hijriRange
    : gregorianLabel

  return (
    <PrayerSession.Provider
      value={session.ready ? { subject, save: local.save } : null}
    >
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
            <div
              role="group"
              aria-label="Calendar view"
              className="flex rounded-lg bg-slate-100 p-1 text-sm"
            >
              {views.map((option) => (
                <button
                  key={option}
                  type="button"
                  title={`${option} (${option[0]})`}
                  aria-keyshortcuts={option[0]}
                  aria-pressed={option === view}
                  className={clsx(
                    'rounded-md px-2 py-1 sm:px-4',
                    option === view
                      ? 'bg-white font-medium text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                  onClick={() => setView(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="flex items-center">
              {googleClientId && (
                <NewEvent
                  date={anchorDate}
                  session={session}
                  onSaved={(date) => {
                    setAnchorDate(
                      supportedDate(dayjs(date)).format('YYYY-MM-DD'),
                    )
                    calendar.refresh()
                  }}
                />
              )}
              <CalendarMenu
                calendar={calendar}
                primaryCalendar={primaryCalendar}
                local={local}
                onCalendarChange={(value) => local.save('calendar', value)}
                prayerTimes={prayerTimes}
              />
            </div>
          </div>

          <div className="flex justify-center px-3 py-4 sm:px-6">
            <div className="grid w-full max-w-sm grid-cols-[2rem_minmax(0,1fr)_2rem] items-start">
              <button
                type="button"
                aria-label={`Previous ${view.toLowerCase()}`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                disabled={!start.isAfter(firstSupportedDate, 'day')}
                onClick={() =>
                  setAnchorDate(
                    supportedDate(previousDate).format('YYYY-MM-DD'),
                  )
                }
              >
                <ChevronLeftIcon className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="px-1 text-center">
                <h1 className="text-lg font-semibold leading-8 text-slate-900 sm:text-xl">
                  {title}
                </h1>
                <p className="text-xs text-slate-600 sm:text-sm">
                  {isHijri ? gregorianLabel : hijriRange}
                </p>
              </div>

              <button
                type="button"
                aria-label={`Next ${view.toLowerCase()}`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                disabled={!end.isBefore(lastSupportedDate, 'day')}
                onClick={() =>
                  setAnchorDate(supportedDate(nextDate).format('YYYY-MM-DD'))
                }
              >
                <ChevronRightIcon className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
        {local.error && (
          <p role="alert" className="text-center text-xs text-red-700">
            {local.error}
          </p>
        )}
        {view === 'Day' && (
          <div className="border-b border-slate-200 px-3">
            <PrayerTracker date={anchorDate} />
          </div>
        )}
        {month ? (
          <MonthView
            startOfMonth={startOfMonth}
            endOfMonth={endOfMonth}
            primaryCalendar={primaryCalendar}
            todayJump={todayJump}
            calendarEvents={calendar.snapshot?.events ?? []}
            jaffariEvents={jaffariEvents}
            prayerTimes={prayerTimes}
          />
        ) : (
          <TimeGrid
            key={`${view}-${todayJump}`}
            columns={generateCalendarArray(start, end).map((day) => {
              const civil = dayjs(day.englishDate).date()
              return {
                date: day.englishDate,
                primary: isHijri ? day.hijriDay : civil,
                secondary: isHijri ? civil : day.hijriDay,
                events: [
                  ...occasionEvents(day),
                  ...eventsOnDay(jaffariEvents, day.englishDate),
                  ...eventsOnDay(
                    calendar.snapshot?.events ?? [],
                    day.englishDate,
                  ),
                  ...(times
                    ? prayerEvents(
                        day.englishDate,
                        times,
                        prayerTimes.locationName,
                      )
                    : []),
                ],
              }
            })}
            onDay={
              week
                ? (date) => {
                    setAnchorDate(date)
                    setView('Day')
                  }
                : undefined
            }
            status={
              week || times
                ? undefined
                : schedule === undefined
                ? 'Loading prayer times…'
                : 'Prayer times unavailable.'
            }
          />
        )}
      </div>
    </PrayerSession.Provider>
  )
}
