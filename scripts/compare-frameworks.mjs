import { spawn, execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { setTimeout as wait } from 'node:timers/promises'
import { readdirSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
// Run after both production builds. Next emits a separate legacy polyfill.
const js = {
  Next: [
    ...readFileSync('.next/server/app/index.html', 'utf8').matchAll(
      /<script[^>]*src="\/_next\/(.*?\.js)"[^>]*>/g,
    ),
  ]
    .filter((m) => !/nomodule/i.test(m[0]))
    .map((m) => '.next/' + m[1]),
  Start: readdirSync('dist/client/assets')
    .filter((f) => f.endsWith('.js'))
    .map((f) => 'dist/client/assets/' + f),
}
for (const [name, files] of Object.entries(js))
  console.log(
    name,
    'JS files',
    files.length,
    'gzip bytes',
    files.reduce((sum, f) => sum + gzipSync(readFileSync(f)).length, 0),
  )
for (let i = 0; i < 3; i++)
  for (const [name, args] of Object.entries({
    Next: [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      '3178',
    ],
    Start: [
      'node_modules/srvx/bin/srvx.mjs',
      '--prod',
      '--dir',
      '.',
      '--entry',
      './dist/server/server.mjs',
      '--static',
      './dist/client',
      '--host',
      '127.0.0.1',
      '--port',
      '3178',
    ],
  })) {
    const server = spawn(process.execPath, args, {
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    })
    const start = performance.now()
    try {
      const url = 'http://127.0.0.1:3178'
      while (true) {
        if (server.exitCode !== null || performance.now() - start > 10000)
          throw Error('startup failed')
        try {
          const r = await fetch(url)
          await r.text()
          if (r.ok) break
        } catch {}
        await wait(25)
      }
      const ready = Math.round(performance.now() - start)
      for (let j = 0; j < 4; j++)
        for (const path of [
          '/',
          '/api/google/session',
          '/api/gToH/2026-12-17',
          '/api/timings/2026-12-17',
        ]) {
          const r = await fetch(url + path)
          if (!r.ok) throw Error(path + r.status)
          await r.text()
        }
      await wait(500)
      console.log(
        name,
        'first HTTP 200 (ms)',
        ready,
        'RSS (MiB)',
        Number(
          execFileSync('ps', ['-p', String(server.pid), '-o', 'rss='], {
            encoding: 'utf8',
          }),
        ) / 1024,
      )
    } finally {
      if (server.exitCode === null) {
        const end = once(server, 'exit')
        server.kill('SIGTERM')
        await end
      }
    }
  }
