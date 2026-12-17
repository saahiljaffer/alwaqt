import type { CalendarEvent } from './google-calendar'
import {
  pgTable,
  timestamp,
  jsonb,
  text,
  serial,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core'

export const userState = pgTable(
  'user_state',
  {
    subject: text().notNull(),
    key: text().notNull(),
    value: text().notNull(),
    version: text().notNull(),
    revision: serial().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.subject, table.key] }),
    index('user_changes').on(table.subject, table.revision),
  ],
)

export const googleAccounts = pgTable('google_accounts', {
  subject: text().primaryKey(),
  email: text(),
  refresh: text().notNull(),
})

export const googleSessions = pgTable('google_sessions', {
  digest: text().primaryKey(),
  subject: text()
    .notNull()
    .references(() => googleAccounts.subject, { onDelete: 'cascade' }),
  expires: timestamp({ withTimezone: true }).notNull(),
})

export const watches = pgTable(
  'google_watches',
  {
    id: text().primaryKey(),
    subject: text()
      .notNull()
      .references(() => googleAccounts.subject, { onDelete: 'cascade' }),
    // An empty ID watches calendar membership, all others watch individual calendars.
    calendar: text().notNull(),
    name: text().notNull(),
    resource: text().notNull(),
    expires: timestamp({ withTimezone: true }).notNull(),
    cursor: text(),
    windowStart: text().notNull(),
    windowEnd: text().notNull(),
  },
  (t) => [index('watch_owner').on(t.subject, t.calendar)],
)

export const googleEvents = pgTable(
  'google_events',
  {
    subject: text()
      .notNull()
      .references(() => googleAccounts.subject, { onDelete: 'cascade' }),
    calendar: text().notNull(),
    id: text().notNull(),
    event: jsonb().$type<CalendarEvent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.subject, t.calendar, t.id] })],
)
