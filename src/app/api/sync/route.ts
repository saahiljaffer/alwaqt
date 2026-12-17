import { syncState } from '@/lib/sync-server'
import { batchSize, validChange, type Batch } from '@/lib/state-model'

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization')
  const client = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  if (!client || !authorization?.startsWith('Bearer ')) return reply(null, 401)
  const body: Batch = await request.json().catch(() => null)
  if (
    !body ||
    !Number.isSafeInteger(body.cursor) ||
    body.cursor < 0 ||
    !Array.isArray(body.changes) ||
    body.changes.length > batchSize ||
    !body.changes.every(validChange) ||
    new Set(body.changes.map((c) => c.key)).size !== body.changes.length
  )
    return reply(null, 400)
  try {
    const response = await fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: {
        authorization,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return reply(null, response.status >= 500 ? 503 : 401)
    const info = await response.json()
    const ios = process.env.VITE_IOS_GOOGLE_CLIENT_ID
    const webToken = info.aud === client && (!info.azp || info.azp === client)
    const iosToken =
      !!ios &&
      ((info.aud === ios && (!info.azp || info.azp === ios)) ||
        (info.aud === client && info.azp === ios))
    if (
      !(webToken || iosToken) ||
      !(Number(info.expires_in) > 0) ||
      !info.sub ||
      info.sub !== body.subject
    )
      return reply(null, 401)
    return reply(await syncState({ ...body, subject: info.sub }))
  } catch {
    return reply(null, 503)
  }
}
