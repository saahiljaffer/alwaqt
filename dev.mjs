import { createServer } from 'vite'
import { serve } from '@hono/node-server'
import api from './src/api.ts'

const web = await createServer()
await web.listen()
web.printUrls()
serve({ fetch: api.fetch, hostname: '127.0.0.1', port: 3002 })
