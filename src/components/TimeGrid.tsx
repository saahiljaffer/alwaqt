import { MoonIcon } from '@heroicons/react/20/solid'
import { useEffect, useRef, useState } from 'react'
import { PopoverGroup } from '@headlessui/react'
import clsx from 'clsx'
import dayjs, { type Dayjs } from 'dayjs'
import { EventDetails } from './EventDetails'
import type { CalendarEvent } from '@/lib/google-calendar'
import type { PrayerTimes } from '@/lib/nojumi-prayer-times'

type Column = {
  date: string
  fast: boolean
  primary: number | null
  secondary: number | null
  events: CalendarEvent[]
}

const hours = Array.from({ length: 24 }, (_, hour) => hour)
const hourHeight = 60

export function prayerEvents(
  date: string,
  times: PrayerTimes,
  location: string,
): CalendarEvent[] {
  return (['fajr', 'dhuhr', 'maghrib'] as const).flatMap((name) => {
    const minutes = times[name]
    if (minutes === undefined) return []
    const start = dayjs(date)
      .hour(Math.floor(minutes / 60))
      .minute(minutes % 60)
      .format()
    return [
      {
        id: `prayer:${date}:${name}`,
        title: name[0].toUpperCase() + name.slice(1),
        calendarName: `Prayer times · ${location}`,
        allDay: false,
        start,
        end: start,
      },
    ]
  })
}

function minutesOfDay(time: Dayjs) {
  return time.hour() * 60 + time.minute()
}

// Clip overnight events to the column and share space within each overlapping group.
function layoutEvents({ date, events }: Column) {
  const items = events
    .filter((event) => !event.allDay)
    .map((event) => {
      const start = dayjs(event.start)
      const end = dayjs(event.end)
      const top = start.isBefore(date, 'day') ? 0 : minutesOfDay(start)
      const bottom = end.isAfter(date, 'day') ? 1440 : minutesOfDay(end)
      return {
        event,
        top,
        bottom: Math.max(top + 24, bottom),
        lane: 0,
        count: 1,
      }
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom)

  let first = 0
  while (first < items.length) {
    const lanes: number[] = []
    let groupEnd = items[first].bottom
    let next = first
    while (next < items.length && items[next].top < groupEnd) {
      const item = items[next++]
      const free = lanes.findIndex((end) => end <= item.top)
      item.lane = free < 0 ? lanes.length : free
      lanes[item.lane] = item.bottom
      groupEnd = Math.max(groupEnd, item.bottom)
    }
    for (; first < next; first++) items[first].count = lanes.length
  }
  return items
}

function color(event: CalendarEvent) {
  if (event.id.startsWith('prayer:'))
    return 'bg-teal-100 text-teal-950 border-teal-600 hover:bg-teal-200'
  if (event.id.startsWith('occasion:') || event.id.startsWith('jaffari:'))
    return 'bg-olive-200 text-olive-950 border-olive-600 hover:bg-olive-300'
  return 'bg-blue-100 text-blue-950 border-blue-600 hover:bg-blue-200'
}

export function TimeGrid({
  columns,
  onDay,
  status,
}: {
  columns: Column[]
  onDay?: (date: string) => void
  status?: string
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => dayjs())
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = hourHeight * 5 - 12
    const timer = window.setInterval(() => setNow(dayjs()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const grid = {
    gridTemplateColumns: `var(--gutter) repeat(${columns.length}, minmax(0,1fr))`,
  }
  const today = now.format('YYYY-MM-DD')
  return (
    <div
      ref={scroll}
      className="min-h-0 flex-1 overflow-auto [--gutter:3rem] sm:[--gutter:4.5rem]"
    >
      <PopoverGroup className="text-xs text-slate-600">
        <div className="sticky top-0 z-10 border-b border-slate-300 bg-white shadow-sm">
          {onDay && (
            <div className="grid py-1" style={grid}>
              <div />
              {columns.map(({ date, primary, secondary, fast }) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => onDay(date)}
                  aria-label={`Open ${dayjs(date).format('dddd, MMM D, YYYY')}${fast ? ', recommended fast' : ''}`}
                  title={fast ? 'Recommended fast' : undefined}
                  aria-current={date === today ? 'date' : undefined}
                  className="group relative flex flex-col items-center gap-0.5"
                >
                  <span className="text-[10px] font-medium uppercase tracking-wide sm:text-xs">
                    {dayjs(date).format('ddd')}
                  </span>
                  <span
                    className={clsx(
                      'grid size-8 place-items-center rounded-full text-lg sm:size-10 sm:text-2xl',
                      date === today
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-900 group-hover:bg-slate-100',
                    )}
                  >
                    {primary}
                  </span>
                  <span className={clsx('text-[11px]', fast && 'pr-3 sm:pr-0')}>
                    {secondary}
                  </span>
                  {fast && (
                    <MoonIcon
                      aria-hidden="true"
                      className="absolute right-0.5 bottom-0.5 size-3 text-teal-700 sm:right-1 sm:size-3.5"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
          <div className="grid max-h-[20dvh] overflow-y-auto" style={grid}>
            <span className="py-2 pr-1 text-right text-[10px] sm:pr-3 sm:text-xs">
              All day
            </span>
            {columns.map(({ date, events }) => (
              <div
                key={date}
                className="space-y-0.5 border-l border-slate-200 px-0.5 py-1"
              >
                {events
                  .filter((event) => event.allDay)
                  .map((event) => (
                    <EventDetails
                      key={event.id}
                      event={event}
                      label={event.title}
                      className={clsx(
                        'block w-full truncate rounded border-l-2 px-1 py-1 text-left font-medium',
                        color(event),
                      )}
                    >
                      {event.title}
                    </EventDetails>
                  ))}
              </div>
            ))}
          </div>
          {status && (
            <p role="status" className="px-4 pb-1">
              {status}
            </p>
          )}
        </div>
        <div
          className="relative grid"
          style={{ ...grid, height: 24 * hourHeight }}
        >
          <div className="absolute inset-0">
            {hours.map((hour) => (
              <div
                key={hour}
                style={{ height: hourHeight }}
                className="relative"
              >
                {hour > 0 && (
                  <span className="absolute w-[var(--gutter)] -translate-y-1/2 pr-1 text-right text-[10px] sm:pr-3 sm:text-xs">
                    {hour % 12 || 12} {hour < 12 ? 'AM' : 'PM'}
                  </span>
                )}
                <div className="absolute left-[var(--gutter)] right-0 border-t border-slate-200" />
              </div>
            ))}
          </div>
          <div />
          {columns.map((column) => (
            <div
              key={column.date}
              className="relative border-l border-slate-200"
            >
              {layoutEvents(column).map(
                ({ event, top, bottom, lane, count }) => {
                  const time = dayjs(event.start).format('h:mm A')
                  const label = `${event.title}, ${time}`
                  return (
                    <div
                      key={event.id}
                      className="absolute"
                      style={{
                        top: (Math.min(top, 1416) * hourHeight) / 60,
                        height:
                          ((Math.min(bottom, 1440) - Math.min(top, 1416)) *
                            hourHeight) /
                          60,
                        left: `${(lane * 100) / count}%`,
                        width: `${100 / count}%`,
                      }}
                    >
                      <EventDetails
                        event={event}
                        label={label}
                        className={clsx(
                          'absolute inset-y-0 left-0 flex w-[calc(100%-2px)] flex-wrap content-start gap-x-2 overflow-hidden rounded-md border-l-2 px-1 py-1 text-left text-[11px] leading-4 sm:px-2 sm:text-xs',
                          color(event),
                        )}
                      >
                        <span className="truncate font-semibold">
                          {event.title}
                        </span>
                        <span className="truncate">{time}</span>
                      </EventDetails>
                    </div>
                  )
                },
              )}
              {column.date === today && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 border-t-2 border-red-500"
                  style={{ top: (minutesOfDay(now) * hourHeight) / 60 }}
                >
                  <span className="absolute -left-1 -top-1.5 size-2.5 rounded-full bg-red-500" />
                </div>
              )}
            </div>
          ))}
        </div>
      </PopoverGroup>
    </div>
  )
}
