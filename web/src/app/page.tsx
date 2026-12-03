'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import { XMarkIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import Script from 'next/script'
import {
  eventsOnDay,
  googleClientId,
  type CalendarEvent,
} from '@/lib/google-calendar'
import { useGoogleCalendar } from '@/lib/use-google-calendar'
import dayjs from 'dayjs'
import advancedFormat from 'dayjs/plugin/advancedFormat'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import hijri, { hijriMonthBounds } from '@/lib/hijri'
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react'

dayjs.extend(customParseFormat)
dayjs.extend(localizedFormat)
dayjs.extend(isSameOrBefore)
dayjs.extend(isSameOrAfter)
dayjs.extend(advancedFormat)
dayjs.extend(hijri)

type Holiday = {
  title: string
  date: string
  fallbackDate?: string
  color: string
  busyStatus?: string
}

type Day = {
  hijriDay: number | null
  englishDate: string
  isCurrentMonth: boolean
  isToday: boolean
  color: string | undefined
  events: Array<Holiday>
}

const holidays: Array<Holiday> = [
  {
    title: 'Ashura',
    date: '1/10',
    color: '11',
    busyStatus: 'BUSY',
  },
  {
    title: '10th of Imam Husayn (a)',
    date: '1/20',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Zayn al-Abidin (a)',
    date: '1/25',
    color: '11',
  },
  {
    title: '20th of Imam Husayn (a)',
    date: '1/30',
    fallbackDate: '2/1',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Hasan (a)',
    date: '2/7',
    color: '11',
  },
  {
    title: '30th of Imam Husayn (a)',
    date: '2/10',
    color: '11',
  },
  {
    title: '40th of Imam Husayn (a) (Chehlum/Arbain)',
    date: '2/20',
    color: '11',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wafat of Prophet Muhammad (s)',
    date: '2/28',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Ali ar-Ridha (a)',
    date: '2/29',
    color: '11',
  },
  {
    title: 'Wafat of Bibi Masuma Qum (a)',
    date: '3/4',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Hasan al-Askari (a)',
    date: '3/8',
    color: '11',
  },
  {
    title: 'Eid az-Zahra (a)',
    date: '3/9',
    color: '10',
  },
  {
    title: 'First Day of Imamat of Imam Mahdi (atfs)',
    date: '3/9',
    color: '10',
  },
  {
    title: 'Wiladat of Prophet Muhammad (s)',
    date: '3/17',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Jafar as-Sadiq (a)',
    date: '3/17',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Hasan al-Askari',
    date: '4/10',
    color: '10',
  },
  {
    title: 'Wiladat of Bibi Zaynab (a)',
    date: '5/5',
    color: '10',
  },
  {
    title: 'First Fatimiyya - Shahadat of Bibi Fatima (a)',
    date: '5/13',
    color: '11',
  },
  {
    title: 'Shahadat of Bibi Fatima (a)',
    date: '6/3',
    color: '11',
  },
  {
    title: 'Wiladat of Bibi Fatima (a)',
    date: '6/20',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Muhammad al-Baqir (a)',
    date: '7/1',
    color: '10',
  },
  {
    title: 'Shahadat of Imam Ali an-Naqi (a)',
    date: '7/3',
    color: '11',
  },
  {
    title: 'Wiladat of Imam Muhammad at-Taqi (a)',
    date: '7/10',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Ali (a)',
    date: '7/13',
    color: '10',
  },
  {
    title: 'Wafat of Bibi Zaynab (a)',
    date: '7/15',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Musa al-Kadhim (a)',
    date: '7/25',
    color: '11',
  },
  {
    title: 'Wafat of Hazarat Abu Talib (a)',
    date: '7/26',
    color: '11',
  },
  {
    title: 'Miraj & Mabath of Holy Prophet (s)',
    date: '7/27',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Husayn (a)',
    date: '8/3',
    color: '10',
  },
  {
    title: 'Wiladat of Hazarat Abbas (a)',
    date: '8/4',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Ali Zayn al-Abidin (a)',
    date: '8/5',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Mahdi (atfs)',
    date: '8/15',
    color: '10',
  },
  {
    title: 'Wafat of Bibi Khadija (a)',
    date: '9/10',
    color: '11',
  },
  {
    title: 'Wiladat of Imam Hasan (a)',
    date: '9/15',
    color: '10',
  },
  {
    title: 'Yawm-E-Zarbat of Imam Ali (a)',
    date: '9/19',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Ali (a)',
    date: '9/21',
    color: '11',
  },
  {
    title: 'Laylatul Qadr',
    date: '9/23',
    color: '10',
  },
  {
    title: 'Eid al-Fitr',
    date: '10/1',
    color: '10',
    busyStatus: 'BUSY',
  },
  {
    title: 'Shahadat of Imam Jafar as-Sadiq (a)',
    date: '10/25',
    color: '11',
  },
  {
    title: 'Wiladat of Imam Ali ar-Ridha (a)',
    date: '11/11',
    color: '10',
  },
  {
    title: 'Shahadat of Imam Muhammad at-Taqi (a)',
    date: '11/29',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Muhammad al-Baqir (a)',
    date: '12/7',
    color: '11',
  },
  {
    title: 'Shahadat of H. Muslim ibn Aqil (a)',
    date: '12/9',
    color: '11',
  },
  {
    title: 'Eid al-Adha',
    date: '12/10',
    color: '10',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wiladat of Imam Ali an-Naqi (a)',
    date: '12/15',
    color: '10',
  },
  {
    title: 'Eid al-Ghadir',
    date: '12/18',
    color: '10',
  },
  {
    title: 'Shahadat of sons of H. Muslim ibn Aqil (a)',
    date: '12/22',
    color: '11',
  },
  {
    title: 'Eid al-Mubahala',
    date: '12/24',
    color: '10',
  },
]

const generateCalendarArray = (startDate: any, endDate: any, month: number) => {
  const today = dayjs()
  let days: Array<Day> = []

  for (
    let date = startDate;
    date.isSameOrBefore(endDate);
    date = date.add(1, 'day')
  ) {
    const dayOfMonth = date.iDay()
    const hijriDay = Number.isFinite(dayOfMonth) ? dayOfMonth : null
    let englishDate = date.format('YYYY-MM-DD')

    let isCurrentMonth = false,
      isToday = false,
      color: string | undefined

    if (hijriDay !== null && date.iMonth() === month - 1) {
      isCurrentMonth = true
    }

    if (date.isSame(today, 'day')) {
      isToday = true
    }

    color = holidays.find((holiday) => holiday.date === date.format('iM/iD'))
      ?.color

    days.push({
      hijriDay,
      englishDate,
      isCurrentMonth,
      isToday,
      color,
      events: holidays.filter(
        (holiday) => holiday.date === date.format('iM/iD'),
      ),
    })
  }

  return days
}

function PrayerTimes({ date }: { date?: string }) {
  const [times, setTimes] = useState({
    imsak: '0:00',
    fajr: '0:00',
    sunrise: '0:00',
    dhuhr: '0:00',
    sunset: '0:00',
    maghrib: '0:00',
  })
  useEffect(() => {
    dayjs.extend(customParseFormat)

    const url = date ? `/api/timings/${date}` : '/api/timings'

    fetch(url)
      .then((res) => res.json())
      .then((data) => setTimes(data))
  }, [date])

  return (
    <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
      <li className="text-center">
        <p className="font-medium">Imsak</p>
        <p>{times.imsak}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Fajr</p>
        <p>{times.fajr}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Sunrise</p>
        <p>{times.sunrise}</p>
      </li>
      <li className="text-center">
        <p className="font-medium">Dhuhr</p>
        <p>{times.dhuhr}</p>
      </li>
      <li className="text-center">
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
  startDate,
  endDate,
  month,
  todayJump,
  calendarEvents,
}: {
  startDate: any
  endDate: any
  month: number
  todayJump: number
  calendarEvents: CalendarEvent[]
}) {
  const [days, setDays] = useState<Day[]>([])
  useEffect(() => {
    setDays(generateCalendarArray(startDate, endDate, month))
  }, [startDate, endDate, setDays, month])
  const todayCell = useRef<HTMLButtonElement>(null)
  const completedJump = useRef(0)
  useEffect(() => {
    if (todayJump !== completedJump.current && todayCell.current) {
      todayCell.current.scrollIntoView({ block: 'center' })
      completedJump.current = todayJump
    }
  }, [days, todayJump])
  const [selectedDay, setSelectedDay] = useState<Day | undefined>()
  const [open, setOpen] = useState(false)

  return (
    <div className="mx-2 flex flex-auto flex-col shadow ring-1 ring-black ring-opacity-5">
      <div className="grid grid-cols-7 gap-px border-b border-slate-300 bg-slate-200 text-center text-xs font-semibold leading-6 text-slate-700 lg:flex-none">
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
      <div className="flex flex-auto bg-slate-200 text-xs leading-6 text-slate-700">
        <div
          className={clsx(
            days.length === 42 ? 'grid-rows-6' : 'grid-rows-5',
            'grid w-full grid-cols-7 gap-px',
          )}
        >
          {days.map((day) => {
            const personalEvents = eventsOnDay(calendarEvents, day.englishDate)
            return (
              <button
                key={day.englishDate}
                ref={day.isToday && day.isCurrentMonth ? todayCell : undefined}
                disabled={day.hijriDay === null}
                className={clsx(
                  day.isCurrentMonth && day.color !== '10' && day.color !== '11'
                    ? 'bg-white'
                    : 'bg-slate-50 text-slate-500',
                  day.color === '10' && 'bg-teal-600 font-semibold text-white',
                  day.color === '11' && 'bg-slate-600 font-semibold text-white',
                  'relative flex w-full cursor-pointer flex-col justify-start text-start disabled:cursor-default',
                )}
                onClick={() => {
                  setSelectedDay(day)
                  setOpen(true)
                }}
              >
                <time
                  dateTime={day.englishDate}
                  className="flex w-full flex-col items-end gap-0.5 px-1 pt-2 leading-5 sm:px-3"
                >
                  <span
                    className={clsx(
                      'inline-flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold sm:h-9 sm:w-9',
                      day.isToday &&
                        'bg-olive-300 text-black ring-1 ring-white/80',
                    )}
                  >
                    {day.isToday && <span className="sr-only">Today, </span>}
                    {day.hijriDay}
                  </span>
                  <span className="w-8 text-center text-xs opacity-80 sm:w-9">
                    {Number(day.englishDate.slice(-2))}
                  </span>
                </time>
                {day.events.length > 0 && (
                  <ol className="hidden px-3 py-2 sm:block">
                    {day.events.slice(0, 2).map((event: any) => (
                      <li key={event.title}>
                        <a href={event.href} className="group flex">
                          <p className="flex-auto font-medium leading-4">
                            {event.title}
                          </p>
                          <time
                            dateTime={event.datetime}
                            className="ml-3 hidden flex-none xl:block"
                          >
                            {event.time}
                          </time>
                        </a>
                      </li>
                    ))}
                    {day.events.length > 2 && (
                      <li className="text-slate-500">
                        + {day.events.length - 2} more
                      </li>
                    )}
                  </ol>
                )}
                {personalEvents.length > 0 && (
                  <span className="mt-1 block w-full min-w-0 px-1 sm:px-3">
                    <span className="rounded bg-sky-100 px-1 text-sky-900 sm:hidden">
                      {personalEvents.length}
                      <span className="sr-only"> Google Calendar events</span>
                    </span>
                    <span className="hidden truncate rounded bg-sky-100 px-1 text-sky-900 sm:block">
                      {personalEvents[0].title}
                    </span>
                    {personalEvents.length > 1 && (
                      <span className="hidden sm:block">
                        + {personalEvents.length - 1} more
                      </span>
                    )}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <Modal
        selectedDay={selectedDay}
        open={open}
        setOpen={setOpen}
        calendarEvents={
          selectedDay
            ? eventsOnDay(calendarEvents, selectedDay.englishDate)
            : []
        }
      />
    </div>
  )
}

function Modal({
  selectedDay,
  open,
  setOpen,
  calendarEvents,
}: {
  selectedDay: Day | undefined
  open: boolean
  setOpen: (open: boolean) => void
  calendarEvents: CalendarEvent[]
}) {
  return (
    <Dialog open={open} onClose={setOpen} className="relative z-10">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity data-[closed]:opacity-0 data-[enter]:duration-300 data-[leave]:duration-200 data-[enter]:ease-out data-[leave]:ease-in"
      />

      <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
          <DialogPanel
            transition
            className="relative transform overflow-hidden rounded-lg bg-white px-4 pb-4 pt-5 text-left shadow-xl transition-all data-[closed]:translate-y-4 data-[closed]:opacity-0 data-[enter]:duration-300 data-[leave]:duration-200 data-[enter]:ease-out data-[leave]:ease-in sm:my-8 sm:w-full sm:max-w-lg sm:p-6 data-[closed]:sm:translate-y-0 data-[closed]:sm:scale-95"
          >
            <div className="absolute right-0 top-0 hidden pr-4 pt-4 sm:block">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md bg-white text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <span className="sr-only">Close</span>
                <XMarkIcon aria-hidden="true" className="h-6 w-6" />
              </button>
            </div>
            <div className="sm:flex sm:items-start">
              <div className="mt-3 w-full text-center sm:mx-4 sm:mt-0 sm:text-left">
                <DialogTitle
                  as="h3"
                  className="text-base font-semibold leading-6 text-gray-900"
                >
                  {dayjs(selectedDay?.englishDate).format('iD iMMMM iYYYY')}
                </DialogTitle>
                <div className="my-2">
                  {selectedDay?.events.map((event) => (
                    <p key={event.title}>
                      <span className="font-semibold">{event.title}</span>
                    </p>
                  ))}
                </div>
                {calendarEvents.length > 0 && (
                  <ul
                    aria-label="Google Calendar events"
                    className="mb-4 space-y-1 text-sm"
                  >
                    {calendarEvents.map((event) => (
                      <li
                        key={event.id}
                        className="rounded bg-sky-50 px-2 py-1 text-sky-950"
                      >
                        <span className="mr-2 text-sky-800">
                          {event.allDay
                            ? 'All day'
                            : dayjs(event.start).format('h:mm A')}
                        </span>
                        {event.title}
                      </li>
                    ))}
                  </ul>
                )}
                <PrayerTimes date={selectedDay?.englishDate} />
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  )
}

function GoogleCalendarControl({
  calendar,
}: {
  calendar: ReturnType<typeof useGoogleCalendar>
}) {
  const [scriptReady, setScriptReady] = useState(false)
  const [scriptFailed, setScriptFailed] = useState(false)
  const buttonClass =
    'rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'
  const itemClass =
    'block w-full rounded px-3 py-2 text-left text-sm data-[focus]:bg-slate-100 disabled:opacity-50'

  if (!googleClientId) return null

  return (
    <div className="min-w-0 text-right">
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => setScriptReady(true)}
        onError={() => setScriptFailed(true)}
      />
      {calendar.account ? (
        <Menu as="div" className="relative">
          <MenuButton className={buttonClass}>Google Calendar</MenuButton>
          <MenuItems
            anchor="bottom end"
            className="z-20 w-64 rounded-md border border-slate-200 bg-white p-1 text-left shadow-lg"
          >
            {calendar.account.email && (
              <p className="break-all px-3 py-2 text-xs text-slate-600">
                {calendar.account.email}
              </p>
            )}
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                disabled={
                  calendar.connected
                    ? calendar.loading
                    : !scriptReady || calendar.connecting
                }
                onClick={
                  calendar.connected ? calendar.refresh : calendar.connect
                }
              >
                {calendar.connected ? 'Refresh' : 'Reconnect'}
              </button>
            </MenuItem>
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                disabled={calendar.connecting}
                onClick={calendar.disconnect}
              >
                Disconnect
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      ) : (
        <button
          type="button"
          className={buttonClass}
          disabled={!scriptReady || !calendar.ready || calendar.connecting}
          onClick={calendar.connect}
        >
          {calendar.connecting ? 'Connecting…' : 'Connect Google Calendar'}
        </button>
      )}
      <div role="status" className="mt-1 text-xs text-slate-600 empty:mt-0">
        {calendar.status ||
          (scriptFailed
            ? 'Google sign-in could not load.'
            : calendar.loading
            ? 'Refreshing events…'
            : calendar.snapshot
            ? `Updated ${new Date(
                calendar.snapshot.updatedAt,
              ).toLocaleString()}`
            : calendar.account && !calendar.connected
            ? 'Reconnect to load events.'
            : '')}
      </div>
    </div>
  )
}

function getCurrentMonth() {
  const today = dayjs()
  if (Number.isFinite(today.iDay())) {
    return { year: today.iYear(), month: today.iMonth() + 1 }
  }

  const { first, last } = hijriMonthBounds
  const firstDate = dayjs(`${first.year}-${first.month}-01`, 'iYYYY-iM-iDD')
  return today.isBefore(firstDate) ? first : last
}

export default function Page() {
  const [{ year, month }, setMonth] = useState(getCurrentMonth)
  const [todayJump, setTodayJump] = useState(0)
  const { first, last } = hijriMonthBounds

  const startOfMonth = dayjs(`${year}-${month}-01`, 'iYYYY-iM-iDD')
  const nextMonth = month === 12 ? `${year + 1}-1` : `${year}-${month + 1}`
  const endOfMonth = dayjs(`${nextMonth}-01`, 'iYYYY-iM-iDD').subtract(1, 'day')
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
    <div className="col-span-3 flex h-full min-h-screen w-full flex-col tabular-nums">
      <header className="border-b border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 sm:px-6">
          <button
            type="button"
            aria-label="alwaqt, go to today"
            className="cursor-pointer appearance-none border-0 bg-transparent p-0 font-semibold text-slate-900"
            onClick={() => {
              setMonth(getCurrentMonth())
              setTodayJump((jump) => jump + 1)
            }}
          >
            alwaqt
          </button>
          <GoogleCalendarControl calendar={calendar} />
        </div>

        <div className="flex justify-center px-3 py-4 sm:px-6">
          <div className="grid w-full max-w-sm grid-cols-[2rem_minmax(0,1fr)_2rem] items-start">
            <button
              type="button"
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              disabled={year === first.year && month === first.month}
              onClick={() => {
                if (month === 1) {
                  setMonth({ year: year - 1, month: 12 })
                } else {
                  setMonth({ year, month: month - 1 })
                }
              }}
            >
              <ChevronLeftIcon className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="px-1 text-center">
              <h1 className="text-lg font-semibold leading-8 text-slate-900 sm:text-xl">
                {startOfMonth.format('iMMMM iYYYY')}
              </h1>
              <p className="text-xs text-slate-600 sm:text-sm">
                {gregorianRange}
              </p>
            </div>

            <button
              type="button"
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              disabled={year === last.year && month === last.month}
              onClick={() => {
                if (month === 12) {
                  setMonth({ year: year + 1, month: 1 })
                } else {
                  setMonth({ year, month: month + 1 })
                }
              }}
            >
              <ChevronRightIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <MonthView
        startDate={startDate}
        endDate={endDate}
        month={month}
        todayJump={todayJump}
        calendarEvents={calendar.snapshot?.events ?? []}
      />
    </div>
  )
}
