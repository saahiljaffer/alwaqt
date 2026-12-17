import { lt } from 'drizzle-orm'
import { db, credentials, enabled, matches } from '@/lib/push/auth'
import { reconcile } from '@/lib/push/sync'
import { googleAccounts, googleSessions } from '@/lib/schema'

export async function POST(request: Request) {
  const secret = process.env.GOOGLE_MAINTENANCE_SECRET
  if (
    !enabled() ||
    !secret ||
    !matches(request.headers.get('authorization'), 'Bearer ' + secret)
  )
    return new Response(null, { status: 403 })
  await db()
    .delete(googleSessions)
    .where(lt(googleSessions.expires, new Date()))
  const users = await db()
    .select({ subject: googleAccounts.subject })
    .from(googleAccounts)
  let failed = 0
  for (const { subject } of users) {
    try {
      const { token } = await credentials(subject)
      await reconcile(subject, token.value)
    } catch {
      failed++
    }
  }
  return Response.json(
    { accounts: users.length, failed },
    { status: failed ? 503 : 200 },
  )
}
