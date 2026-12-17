import { Hono } from 'hono'
import { cors } from 'hono/cors'
import * as hijri from './app/api/gToH/route'
import * as hijriDate from './app/api/gToH/[date]/route'
import * as timings from './app/api/timings/route'
import * as timingsDate from './app/api/timings/[date]/route'
import * as jaffari from './app/api/jaffari/route'
import * as sync from './app/api/sync/route'
import * as session from './app/api/google/session/route'
import * as events from './app/api/google/events/route'
import * as stream from './app/api/google/stream/route'
import * as webhook from './app/api/google/webhook/route'
import * as maintenance from './app/api/google/maintenance/route'

const api = new Hono()
api.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      // Only the public feed and bearer-authenticated sync accept the app origin.
      if (origin === 'capacitor://localhost')
        return ['/api/jaffari', '/api/sync'].includes(c.req.path)
          ? origin
          : null
      return origin === (process.env.APP_ORIGIN || 'http://localhost:3001')
        ? origin
        : null
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'X-Requested-With', 'Authorization'],
    maxAge: 600,
  }),
)
api.get('/api/gToH', () => hijri.GET())
api.get('/api/gToH/:date', (c) => hijriDate.GET(c.req.param('date')))
api.get('/api/timings', () => timings.GET())
api.get('/api/timings/:date', (c) => timingsDate.GET(c.req.param('date')))
api.get('/api/jaffari', (c) => jaffari.GET(c.req.raw))
api.post('/api/sync', (c) => sync.POST(c.req.raw))
api.get('/api/google/session', (c) => session.GET(c.req.raw))
api.post('/api/google/session', (c) => session.POST(c.req.raw))
api.delete('/api/google/session', (c) => session.DELETE(c.req.raw))
api.get('/api/google/events', (c) => events.GET(c.req.raw))
api.post('/api/google/events', (c) => events.POST(c.req.raw))
api.get('/api/google/stream', (c) => stream.GET(c.req.raw))
api.post('/api/google/webhook', (c) => webhook.POST(c.req.raw))
api.post('/api/google/maintenance', (c) => maintenance.POST(c.req.raw))

export default api
