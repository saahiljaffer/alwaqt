import postgres from 'postgres'

let client: ReturnType<typeof postgres> | undefined
export function database() {
  if (!process.env.DATABASE_URL) throw new Error('Missing DATABASE_URL')
  client ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 4,
    idle_timeout: 15,
    connect_timeout: 6,
  })
  return client
}
