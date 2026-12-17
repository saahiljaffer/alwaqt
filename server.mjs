import { serve } from '@hono/node-server'
import api from './dist/api/api.js'

if (process.env.MIGRATE_ON_START === 'true') {
  const { default: postgres } = await import('postgres')
  const { drizzle } = await import('drizzle-orm/postgres-js')
  const { migrate } = await import('drizzle-orm/postgres-js/migrator')
  const client = postgres(process.env.DATABASE_URL, { max: 1 })
  try {
    await migrate(drizzle(client), { migrationsFolder: './drizzle' })
  } finally {
    await client.end()
  }
}

serve(
  {
    fetch: api.fetch,
    hostname: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT || 3002),
  },
  ({ port }) => console.log('Alwaqt API listening on port', port),
)
