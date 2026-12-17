import { serve } from 'srvx/node'
import { staticMiddleware } from 'srvx/static'
import app from '../dist/server/server.js'

export function startServer(port) {
  return serve({
    hostname: '127.0.0.1',
    port,
    gracefulShutdown: true,
    middleware: [
      async (request, next) => {
        const response = await next()
        // srvx doesn't include .ics in its static MIME type table.
        if (new URL(request.url).pathname === '/events.ics' && response.ok) {
          response.headers.set('Content-Type', 'text/calendar; charset=utf-8')
          response.headers.set('Cache-Control', 'public, max-age=300')
        }
        return response
      },
      staticMiddleware({ dir: './dist/client' }),
    ],
    fetch: app.fetch,
  })
}
