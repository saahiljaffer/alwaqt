process.env.NODE_ENV = 'production'
const { startServer } = await import('./src/http.mjs')
await startServer(Number(process.env.PORT ?? 3001)).ready()
