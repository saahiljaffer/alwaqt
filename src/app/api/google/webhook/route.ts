import { enabled, channelToken, matches } from '@/lib/push/auth'
import { handleChange } from '@/lib/push/sync'

export async function POST(request: Request) {
  const id = request.headers.get('x-goog-channel-id')
  const resource = request.headers.get('x-goog-resource-id')
  const state = request.headers.get('x-goog-resource-state')
  if (
    !enabled() ||
    !id ||
    !resource ||
    !matches(request.headers.get('x-goog-channel-token'), channelToken(id))
  )
    return new Response(null, { status: 403 })
  // Google can send the handshake before the watch response has arrived.
  if (state === 'sync') return new Response(null, { status: 204 })
  try {
    const found = await handleChange(id, resource)
    return new Response(null, { status: found ? 204 : 404 })
  } catch {
    return new Response(null, { status: 503 })
  }
}
