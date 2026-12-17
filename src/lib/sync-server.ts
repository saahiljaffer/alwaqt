import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { database } from './postgres'
import { userState } from './schema'
import type { Batch } from './state-model'

export function syncState({ subject, cursor, changes }: Batch) {
  return drizzle(database()).transaction(async (tx) => {
    // Keep revisions in commit order for each account, including simultaneous pulls.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${subject}))`)
    const owner = eq(userState.subject, subject)
    if (changes.length) {
      await tx
        .insert(userState)
        .values(
          changes.map(({ key, value, version }) => ({
            subject,
            key,
            value,
            version,
          })),
        )
        .onConflictDoUpdate({
          target: [userState.subject, userState.key],
          set: {
            value: sql`excluded.value`,
            version: sql`excluded.version`,
            revision: sql`excluded.revision`,
          },
          setWhere: sql`excluded.version COLLATE "C" > ${userState.version} COLLATE "C"`,
        })
    }
    // Include the winner of a rejected stale write even when below the cursor.
    const rows = await tx
      .select()
      .from(userState)
      .where(
        and(
          owner,
          changes.length
            ? sql`(${gt(userState.revision, cursor)} or ${inArray(
                userState.key,
                changes.map((c) => c.key),
              )})`
            : gt(userState.revision, cursor),
        ),
      )
    return {
      subject,
      cursor: rows.reduce((n, r) => Math.max(n, r.revision), cursor),
      changes: rows.map(({ key, value, version }) => ({ key, value, version })),
    }
  })
}
