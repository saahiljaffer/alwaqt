import { apiFetch } from '@/lib/api'
import { resolveCentre } from './centres'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { watchCalendarRefresh } from './calendar-refresh'
import {
  importGuest,
  outgoing,
  pendingCount,
  readState,
  receive,
  writeState,
} from './local-state'
import { guest } from './state-model'

export function useLocalState(subject: string, token?: string) {
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const data = useLiveQuery(
    async () => ({
      subject,
      calendar: await readState(subject, 'calendar'),
      centre: await readState(subject, 'centre'),
      pending: await pendingCount(subject),
    }),
    [subject],
  )
  const current = data?.subject === subject ? data : undefined
  const count = current?.pending

  useEffect(() => {
    setError('')
  }, [subject, token])

  useEffect(() => {
    if (!token || subject === guest || count === undefined) return
    const controller = new AbortController()
    let running = false
    async function sync() {
      if (running || controller.signal.aborted) return
      if (!navigator.onLine) return
      running = true
      try {
        do {
          const batch = await outgoing(subject)
          const response = await apiFetch('/api/sync', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(batch),
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(18000),
            ]),
          })
          if (!response.ok) throw new Error()
          const result = await response.json()
          if (result.subject !== subject || controller.signal.aborted) return
          await receive(result)
        } while (!controller.signal.aborted && (await pendingCount(subject)))
      } catch {
        // Pending edits stay in IndexedDB for the next retry.
      } finally {
        running = false
      }
    }
    const timer = window.setTimeout(sync, 250)
    const stop = watchCalendarRefresh(sync)
    return () => {
      clearTimeout(timer)
      stop()
      controller.abort()
    }
  }, [subject, token, count, refresh])

  function save(key: string, value: string) {
    setError('')
    void writeState(subject, key, value).catch(() =>
      setError('Could not save on this device.'),
    )
  }

  return {
    calendar:
      current?.calendar === 'hijri'
        ? ('hijri' as const)
        : ('gregorian' as const),
    centre: resolveCentre(current?.centre),
    save,
    error,
    refresh: () => setRefresh((n) => n + 1),
    importGuest: async () => {
      try {
        await importGuest(subject)
        setError('')
      } catch {
        setError('Could not copy guest data.')
      }
    },
  }
}
