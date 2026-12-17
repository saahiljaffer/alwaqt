'use client'

import { useId, type ReactNode } from 'react'
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import {
  ArrowTopRightOnSquareIcon,
  ClockIcon,
  MapPinIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import dayjs from 'dayjs'
import type { CalendarEvent } from '@/lib/google-calendar'

function eventSchedule(event: CalendarEvent) {
  const start = dayjs(event.start)
  const end = dayjs(event.end)
  const dateFormat = 'ddd, MMM D, YYYY'
  const startDate = start.format(dateFormat)

  if (event.allDay) {
    const lastDay = end.subtract(1, 'day')
    const dates = start.isSame(lastDay, 'day')
      ? startDate
      : `${startDate} – ${lastDay.format(dateFormat)}`
    return `All day • ${dates}`
  }

  const startTime = start.format('h:mm A')
  if (start.isSame(end)) return `${startDate} • ${startTime}`
  const endTime = end.format('h:mm A')
  return start.isSame(end, 'day')
    ? `${startDate} • ${startTime} – ${endTime}`
    : `${startDate}, ${startTime} – ${end.format(dateFormat)}, ${endTime}`
}

function descriptionText(value?: string) {
  if (!value || typeof document === 'undefined') return ''
  const template = document.createElement('template')
  template.innerHTML = value.replace(/<br\s*\/?\s*>|<\/(?:p|div|li)>/gi, '\n')
  return template.content.textContent?.trim()
}

function httpsLink(value?: string) {
  if (!value) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return url.href
  } catch {}
}

export function EventDetails({
  event,
  children,
  className,
  label,
}: {
  event: CalendarEvent
  children: ReactNode
  className: string
  label?: string
}) {
  const heading = useId()
  return (
    <Popover as="span" className="block min-w-0">
      <PopoverButton
        type="button"
        aria-haspopup="dialog"
        className={className}
        title={label}
      >
        {children}
      </PopoverButton>
      <PopoverPanel
        focus
        role="dialog"
        aria-labelledby={heading}
        anchor={{ to: 'bottom start', gap: 0, padding: 8 }}
        className="z-40 flex w-96 max-w-[calc(100dvw-1rem)] flex-col overflow-hidden! rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl"
      >
        {({ close }) => (
          <EventContent event={event} heading={heading} onClose={close} />
        )}
      </PopoverPanel>
    </Popover>
  )
}

function EventContent({
  event,
  heading,
  onClose,
}: {
  event: CalendarEvent
  heading: string
  onClose: () => void
}) {
  const description = descriptionText(event.description)
  const url = event.id.startsWith('jaffari:') ? httpsLink(event.url) : undefined
  return (
    <div
      tabIndex={0}
      className="min-h-0 rounded-[inherit] overflow-y-auto overscroll-contain p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {event.calendarName && (
            <p className="mb-1 text-sm text-slate-600">{event.calendarName}</p>
          )}
          <h2
            id={heading}
            className="wrap-break-word text-xl font-semibold leading-tight"
          >
            {event.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event details"
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
        >
          <XMarkIcon aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="mt-4 space-y-2 text-sm text-slate-700">
        <p className="flex items-start gap-2">
          <ClockIcon aria-hidden="true" className="size-5 shrink-0" />
          <span>{eventSchedule(event)}</span>
        </p>
        {event.location && (
          <p className="flex items-start gap-2">
            <MapPinIcon aria-hidden="true" className="size-5 shrink-0" />
            <span className="wrap-anywhere">{event.location}</span>
          </p>
        )}
      </div>

      {description && (
        <p className="mt-4 whitespace-pre-wrap wrap-anywhere border-t border-slate-200 pt-4 text-sm text-slate-700">
          {description}
        </p>
      )}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-olive-100 px-3 py-2 text-sm font-medium text-olive-950 hover:bg-olive-200"
        >
          Open original event
          <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
        </a>
      )}
    </div>
  )
}
