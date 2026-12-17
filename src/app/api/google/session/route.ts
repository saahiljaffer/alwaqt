import {
  cookieName,
  credentials,
  enabled,
  lifetime,
  sessionOwner,
  signIn,
} from '@/lib/push/auth'
import { disconnectGoogle } from '@/lib/push/sync'

export const dynamic = 'force-dynamic'
function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
function allowed(request: Request) {
  return (
    enabled() &&
    request.headers.get('origin') === process.env.APP_ORIGIN &&
    request.headers.get('x-requested-with') === 'XMLHttpRequest'
  )
}
export async function GET(request: Request) {
  if (!enabled()) return reply({ enabled: false })
  try {
    const session = await sessionOwner(request)
    return reply({
      enabled: true,
      ...(session ? await credentials(session.subject) : {}),
    })
  } catch {
    return reply({ enabled: true }, 401)
  }
}
export async function POST(request: Request) {
  if (!allowed(request)) return reply(null, 403)
  try {
    const { code } = await request.json()
    if (typeof code !== 'string' || !code) return reply(null, 400)
    const { secret, ...session } = await signIn(code)
    const response = reply(session)
    const secure = process.env.APP_ORIGIN!.startsWith('https:')
      ? '; Secure'
      : ''
    response.headers.set(
      'Set-Cookie',
      `${cookieName}=${secret}; Path=/api/google; Max-Age=${lifetime}; HttpOnly; SameSite=Strict${secure}`,
    )
    return response
  } catch {
    return reply(null, 401)
  }
}
export async function DELETE(request: Request) {
  if (!allowed(request)) return reply(null, 403)
  const session = await sessionOwner(request)
  if (session) await disconnectGoogle(session.subject)
  const response = reply(null)
  response.headers.set(
    'Set-Cookie',
    `${cookieName}=; Path=/api/google; Max-Age=0; HttpOnly; SameSite=Strict`,
  )
  return response
}
