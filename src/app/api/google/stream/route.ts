import { sessionOwner } from '@/lib/push/auth'
import { database } from '@/lib/postgres'

export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const owner = await sessionOwner(request)
  if (!owner) return new Response(null, { status: 401 })
  const encoder = new TextEncoder()
  let cleanup = () => {}
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false
      const emit = (message: string) => {
        if (!closed) controller.enqueue(encoder.encode(message + '\n\n'))
      }
      const listener = await database().listen(
        'alwaqt_calendar',
        (subject) => {
          if (subject === owner.subject) emit('data: changed')
        },
        () => emit('data: ready'),
      )
      // Keep intermediaries from timing out. No calendar reads on heartbeats.
      const timer = setInterval(() => {
        if (Date.now() >= owner.expires.getTime()) cleanup()
        else emit(': keepalive')
      }, 25000)
      cleanup = () => {
        if (closed) return
        closed = true
        clearInterval(timer)
        request.signal.removeEventListener('abort', cleanup)
        void listener.unlisten().catch(() => {})
        try {
          controller.close()
        } catch {}
      }
      request.signal.addEventListener('abort', cleanup)
      if (request.signal.aborted) cleanup()
    },
    cancel() {
      cleanup()
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'private, no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
