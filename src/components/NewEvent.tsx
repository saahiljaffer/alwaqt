import { isIOS } from '@/lib/ios-google'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react'
import { PlusIcon, XMarkIcon } from '@heroicons/react/20/solid'
import dayjs from 'dayjs'
import {
  googleOAuth,
  GoogleRequestError,
  listCalendars,
  type ReadableCalendar,
} from '@/lib/google-calendar'
import { eventBody, insertEvent } from '@/lib/create-event'
import type { useGoogleSession } from '@/lib/use-google-calendar'

type Props = {
  date: string
  session: ReturnType<typeof useGoogleSession>
  onSaved: (date: string) => void
}
const field =
  'mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 font-normal'
const primary =
  'rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50'

export function NewEvent({ date, session, onSaved }: Props) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [calendars, setCalendars] = useState<ReadableCalendar[]>()
  const [calendar, setCalendar] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState(date)
  const [end, setEnd] = useState(date)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [reload, setReload] = useState(0)
  const [reconnect, setReconnect] = useState(false)
  const attempt = useRef<{ signature: string; id: string } | undefined>(undefined)
  const token = session.token?.value

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(false), 3200)
    return () => clearTimeout(timer)
  }, [saved])

  useEffect(() => {
    if (!open || !token) return
    setReconnect(false)
    const controller = new AbortController()
    setError('')
    setCalendars(undefined)
    setCalendar('')
    listCalendars(token, controller.signal, 'writer')
      .then((items) => {
        if (controller.signal.aborted) return
        setCalendars(items)
        setCalendar((items.find((item) => item.primary) ?? items[0])?.id ?? '')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setReconnect(err instanceof GoogleRequestError && err.status === 401)
        setError('Could not load your calendars.')
      })
    return () => controller.abort()
  }, [token, open, reload])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !calendar || saving || reconnect) return
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '')
    const draft = {
      title: text('title'),
      location: text('location'),
      description: text('description'),
      startDate: start,
      endDate: end,
      startTime: text('start'),
      endTime: text('end'),
      allDay,
    }
    const signature = JSON.stringify([session.account?.sub, calendar, draft])
    if (attempt.current?.signature !== signature)
      attempt.current = {
        signature,
        id: crypto.randomUUID().replaceAll('-', ''),
      }
    let body
    try {
      body = eventBody(draft, attempt.current.id)
    } catch (err) {
      setError((err as Error).message)
      return
    }
    setError('')
    setSaving(true)
    try {
      await insertEvent(token, calendar, body)
      onSaved(start)
      setOpen(false)
      setSaved(true)
    } catch (err) {
      if (
        err instanceof GoogleRequestError &&
        [401, 403].includes(err.status)
      ) {
        setReconnect(true)
        setError('Reconnect Google or choose a calendar you can edit.')
      } else
        setError(
          'Could not confirm the save. Retry with the same details to avoid duplicates.',
        )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        title="New Google Calendar event"
        aria-label="New Google Calendar event"
        className="inline-flex h-9 items-center gap-1 rounded-full bg-blue-600 px-2 text-sm font-medium text-white hover:bg-blue-700 sm:pr-3"
        onClick={() => {
          setStart(date)
          setEnd(date)
          setAllDay(false)
          setError('')
          setReconnect(false)
          setCalendars(undefined)
          setCalendar('')
          attempt.current = undefined
          setOpen(true)
        }}
      >
        <PlusIcon className="size-5" />
        <span className="hidden sm:inline">Create</span>
      </button>
      {saved && (
        <p
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          Saved to Google Calendar
        </p>
      )}
      <Dialog
        open={open}
        onClose={() => {
          if (!saving) setOpen(false)
        }}
        className="relative z-50"
      >
        <div className="fixed inset-0 bg-slate-950/25" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-3">
          <DialogPanel className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 text-sm text-slate-900 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <DialogTitle className="text-lg font-semibold">
                New event
              </DialogTitle>
              <button
                type="button"
                disabled={saving}
                aria-label="Close new event"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 hover:bg-slate-100"
              >
                <XMarkIcon className="size-5" />
              </button>
            </div>
            <form onSubmit={submit}>
              <fieldset disabled={saving} className="min-w-0 space-y-3">
                <input
                  data-autofocus
                  required
                  name="title"
                  aria-label="Event title"
                  placeholder="Add title"
                  className="w-full border-b border-slate-300 py-2 text-xl"
                />
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                  />{' '}
                  All day
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Starts
                    <input
                      required
                      className={field}
                      type="date"
                      value={start}
                      onChange={(e) => {
                        const next = e.target.value
                        if (end === start || end < next) setEnd(next)
                        setStart(next)
                      }}
                    />
                  </label>
                  <label>
                    Ends
                    <input
                      required
                      className={field}
                      type="date"
                      min={start}
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  </label>
                  <input
                    hidden={allDay}
                    disabled={allDay}
                    aria-label="Start time"
                    className={field}
                    required
                    type="time"
                    name="start"
                    defaultValue="09:00"
                  />
                  <input
                    hidden={allDay}
                    disabled={allDay}
                    aria-label="End time"
                    className={field}
                    required
                    type="time"
                    name="end"
                    defaultValue="10:00"
                  />
                </div>
                {!allDay && (
                  <p className="text-xs text-slate-500">
                    {Intl.DateTimeFormat().resolvedOptions().timeZone}
                  </p>
                )}
                <input
                  className={field}
                  name="location"
                  aria-label="Location"
                  placeholder="Add location"
                />
                <textarea
                  className={field}
                  name="description"
                  aria-label="Description"
                  placeholder="Add description"
                  rows={2}
                />
                {token && calendars && calendars.length > 0 && (
                  <label className="block">
                    Calendar · {session.account?.email}
                    <select
                      className={field}
                      value={calendar}
                      onChange={(e) => setCalendar(e.target.value)}
                    >
                      {calendars.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.summaryOverride || item.summary}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {(error || session.error) && (
                  <p role="alert" className="text-red-700">
                    {error || session.error}
                  </p>
                )}
                {!token || reconnect ? (
                  <>
                    <p className="text-slate-600">
                      Sign in to choose a calendar and save this event.
                    </p>
                    <button
                      type="button"
                      disabled={!session.ready || session.connecting}
                      className={primary}
                      onClick={() => {
                        if (!isIOS && !googleOAuth()) {
                          setError(
                            'Google sign-in is unavailable. Try again later.',
                          )
                          return
                        }
                        setError('')
                        session.connect()
                      }}
                    >
                      {session.connecting
                        ? 'Connecting…'
                        : session.account
                        ? 'Reconnect Google Calendar'
                        : 'Sign in with Google'}
                    </button>
                  </>
                ) : !calendars ? (
                  error ? (
                    <button
                      type="button"
                      onClick={() => setReload((n) => n + 1)}
                    >
                      Retry
                    </button>
                  ) : (
                    <p>Loading calendars…</p>
                  )
                ) : !calendars.length ? (
                  <p>No writable calendars found.</p>
                ) : (
                  <div className="flex justify-end">
                    <button
                      disabled={!calendar || saving}
                      className={primary}
                      type="submit"
                    >
                      {saving ? 'Saving…' : 'Save to Google Calendar'}
                    </button>
                  </div>
                )}
              </fieldset>
            </form>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  )
}
