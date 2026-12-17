import {
  createHash,
  createHmac,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  timingSafeEqual,
} from 'node:crypto'
import { drizzle } from 'drizzle-orm/postgres-js'
import { eq, gt, and } from 'drizzle-orm'
import { database } from '../postgres'
import { googleAccounts, googleSessions } from '../schema'
import { calendarScopes, fetchGoogleAccount } from '../google-calendar'

export const cookieName = 'alwaqt_session'
export const lifetime = 30 * 86400
export const db = () => drizzle(database())
export function enabled() {
  return Boolean(
    process.env.GOOGLE_CLIENT_SECRET &&
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_PUSH_KEY?.match(/^[a-f0-9]{64}$/i) &&
      process.env.DATABASE_URL &&
      process.env.GOOGLE_WEBHOOK_ORIGIN?.startsWith('https://') &&
      process.env.APP_ORIGIN,
  )
}
function key() {
  return Buffer.from(process.env.GOOGLE_PUSH_KEY!, 'hex')
}
function encrypt(value: string, subject: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  cipher.setAAD(Buffer.from(subject))
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
function decrypt(value: string, subject: string) {
  const data = Buffer.from(value, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12))
  cipher.setAAD(Buffer.from(subject))
  cipher.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([
    cipher.update(data.subarray(28)),
    cipher.final(),
  ]).toString('utf8')
}
export function channelToken(id: string) {
  return createHmac('sha256', key())
    .update('google-channel:' + id)
    .digest('hex')
}
export function matches(value: string | null, expected: string) {
  if (!value || !expected) return false
  const a = Buffer.from(value),
    b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
function digest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}
export async function sessionOwner(request: Request) {
  if (!enabled()) return
  const value = request.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  if (!value) return
  const [row] = await db()
    .select()
    .from(googleSessions)
    .where(
      and(
        eq(googleSessions.digest, digest(value)),
        gt(googleSessions.expires, new Date()),
      ),
    )
  return row
}

async function grant(data: Record<string, string>) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      ...data,
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  })
  if (!response.ok) throw new Error('Google authorization failed')
  const result = await response.json()
  if (!result.access_token || !Number(result.expires_in))
    throw new Error('Missing credentials')
  return {
    value: result.access_token as string,
    expiresAt: Date.now() + Number(result.expires_in) * 1000,
    refresh: result.refresh_token as string | undefined,
    scopes: (result.scope || '').split(' '),
  }
}

export async function signIn(code: string) {
  const { value, expiresAt, refresh, scopes } = await grant({
    code,
    grant_type: 'authorization_code',
    redirect_uri: process.env.APP_ORIGIN!,
  })
  if (!calendarScopes.every((scope) => scopes.includes(scope)))
    throw new Error('Missing scope')
  const account = await fetchGoogleAccount(value)
  const secret = randomBytes(32).toString('hex')
  const subject = account.sub
  await db().transaction(async (tx) => {
    if (refresh) {
      const row = {
        subject,
        email: account.email,
        refresh: encrypt(refresh, subject),
      }
      await tx
        .insert(googleAccounts)
        .values(row)
        .onConflictDoUpdate({ target: googleAccounts.subject, set: row })
    } else {
      const [saved] = await tx
        .select()
        .from(googleAccounts)
        .where(eq(googleAccounts.subject, subject))
      if (!saved) throw new Error('Offline consent required')
    }
    await tx
      .insert(googleSessions)
      .values({
        subject,
        digest: digest(secret),
        expires: new Date(Date.now() + lifetime * 1000),
      })
  })
  return { secret, account, token: { value, expiresAt } }
}

export async function credentials(subject: string) {
  const [row] = await db()
    .select()
    .from(googleAccounts)
    .where(eq(googleAccounts.subject, subject))
  if (!row) throw new Error('Disconnected')
  const { value, expiresAt, refresh } = await grant({
    grant_type: 'refresh_token',
    refresh_token: decrypt(row.refresh, subject),
  })
  if (refresh)
    await db()
      .update(googleAccounts)
      .set({ refresh: encrypt(refresh, subject) })
      .where(eq(googleAccounts.subject, subject))
  return {
    account: { sub: subject, email: row.email ?? undefined },
    token: { value, expiresAt },
  }
}
