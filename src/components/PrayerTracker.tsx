import { createContext, useContext } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CheckIcon } from '@heroicons/react/20/solid'
import { prayers } from '@/lib/prayers'
import { readState } from '@/lib/local-state'
import clsx from 'clsx'

export const PrayerSession = createContext<{
  subject: string
  save: (key: string, value: string) => void
} | null>(null)

export function PrayerTracker({ date }: { date: string }) {
  const session = useContext(PrayerSession)
  const subject = session?.subject
  const data = useLiveQuery(async () => {
    if (!subject) return null
    const values = await Promise.all(
      prayers.map((name) => readState(subject, `prayer:${date}:${name}`)),
    )
    return { subject, date, values }
  }, [subject, date])
  if (!session || !data || data.subject !== subject || data.date !== date)
    return null
  return (
    <fieldset className="mx-auto w-full max-w-xl py-2">
      <legend className="float-left mb-1 w-full text-xs text-slate-600">
        Prayers completed ·{' '}
        {data.values.filter((value) => value === '1').length}/5
      </legend>
      <div className="grid clear-both grid-cols-5 gap-1">
        {prayers.map((name, index) => {
          const checked = data.values[index] === '1'
          return (
            <button
              key={name}
              type="button"
              aria-pressed={checked}
              onClick={() =>
                session.save(`prayer:${date}:${name}`, checked ? '0' : '1')
              }
              className={clsx(
                'flex min-h-8 items-center justify-center gap-0.5 rounded-md border text-[11px] font-medium sm:text-xs',
                checked
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              )}
            >
              {checked && <CheckIcon aria-hidden className="size-3 shrink-0" />}
              {name}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
