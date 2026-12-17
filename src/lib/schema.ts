import { pgTable, text, serial, primaryKey, index } from 'drizzle-orm/pg-core'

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
