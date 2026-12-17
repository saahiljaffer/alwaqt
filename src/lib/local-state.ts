import Dexie, { type Table } from 'dexie'
import { batchSize, guest, type Batch, type Change } from './state-model'
import type { CalendarEvent } from './google-calendar'
import type { PrayerSchedule } from './nojumi-prayer-times'

type Row = Change & { subject: string; pending: number }
const db = new Dexie('alwaqt') as Dexie & {
  state: Table<Row, [string, string]>
  cursors: Table<number, string>
  feeds: Table<CalendarEvent[], string>
  schedules: Table<PrayerSchedule, number | string>
}
db.version(1).stores({
  state: '[subject+key],[subject+pending],subject',
  cursors: '',
  feeds: '',
  schedules: '',
})
export const { feeds, schedules } = db

export function readState(subject: string, key: string) {
  return db.state.get([subject, key]).then((row) => row?.value)
}

export function writeState(subject: string, key: string, value: string) {
  return db.transaction('rw', db.state, async () => {
    const previous = await db.state.get([subject, key])
    const stamp = Math.max(
      Date.now(),
      Number(previous?.version.slice(0, 13) ?? 0) + 1,
    )
    await db.state.put({
      subject,
      key,
      value,
      version: `${stamp}-${crypto.randomUUID()}`,
      pending: subject === guest ? 0 : 1,
    })
  })
}

export function importGuest(subject: string) {
  if (subject === guest) return
  return db.transaction('rw', db.state, async () => {
    const rows = await db.state.where('subject').equals(guest).toArray()
    for (const row of rows) {
      if (row.value !== '0' && !(await db.state.get([subject, row.key]))) {
        await db.state.put({ ...row, subject, pending: 1 })
      }
    }
  })
}

function pending(subject: string) {
  return db.state.where('[subject+pending]').equals([subject, 1])
}
export function pendingCount(subject: string) {
  return pending(subject).count()
}

export function outgoing(subject: string): Promise<Batch> {
  if (subject === guest) throw new Error('Guest data stays local')
  return db.transaction('r', db.state, db.cursors, async () => ({
    subject,
    cursor: (await db.cursors.get(subject)) ?? 0,
    changes: (await pending(subject).limit(batchSize).toArray()).map(
      ({ key, value, version }) => ({ key, value, version }),
    ),
  }))
}

export function receive(batch: Batch) {
  const { subject, cursor, changes } = batch
  return db.transaction('rw', db.state, db.cursors, async () => {
    for (const change of changes) {
      const local = await db.state.get([subject, change.key])
      // A newer edit may have been made while the request was in flight.
      if (!local || local.version <= change.version)
        await db.state.put({ ...change, subject, pending: 0 })
    }
    await db.cursors.put(
      Math.max(cursor, (await db.cursors.get(subject)) ?? 0),
      subject,
    )
  })
}
