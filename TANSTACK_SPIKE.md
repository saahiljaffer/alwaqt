# TanStack Start calendar spike

Both apps run from this branch. The default npm commands still run Next.js. TanStack Start uses Vite for development and builds, with srvx for the production Node process. Use Node 24.

## Run locally

```sh
npm ci --ignore-scripts
npm run dev:tanstack
```

Open [the calendar](http://localhost:3100/) or [a specific week](http://localhost:3100/?date=2026-12-24&view=Week). Switch views, advance a week, refresh, then press Back. The date and view follow the URL. For a side-by-side comparison, run `npm run dev -- --port 3001` in a separate terminal. The two origins have separate IndexedDB data.

Guest mode needs no secrets. For Google sign-in, use a separate development configuration following [the sync guide](LOCAL_FIRST.md). Register the exact origin including port 3100. Set APP_ORIGIN to that origin and route the HTTPS webhook to this instance. The public Google client ID must be present at build time and runtime. The remaining server settings are read at runtime. Avoid using a production database or webhook channel for a spike.

## What the branch exercises

The Next.js page and TanStack route share the calendar, prayer tracker, Google sign-in, local data, and sync code. TanStack validates date and view search parameters and renders the calendar in the browser. The 11 API routes delegate to the same handlers. Both calendar download redirects work.

The TanStack app omits the three MDX documentation pages and their search pipeline. The Jaffari feed keeps its five-minute HTTP cache header. Only Next.js implements the additional one-hour fetch revalidation. Neither deployment automation nor the maintenance scheduler is part of the spike.

## Verification

```sh
npm run build:tanstack
npm run test:tanstack
npm run test:sync
npm run lint
npm run build
node scripts/compare-frameworks.mjs
```

Run the comparison on macOS or Linux with port 3178 free. To serve the compiled app yourself, stop the Vite server and run `npm run start:tanstack` on port 3100.

For all 15 tests use a disposable local PostgreSQL database. Set TEST_DATABASE_URL to its local connection string, then run `DATABASE_URL="$TEST_DATABASE_URL" npm run db:migrate` before both suites. Without it, three database tests skip. The compiled-app test uses real HTTP, session cookies, PostgreSQL, webhook handling and server-sent events, with simulated Google responses. It verifies the updated event is readable and logout invalidates the session. Real Google consent and public webhook delivery remain unverified.

## Local results

| Measurement | Next.js 16.5.3 | TanStack Start 1.170.1 |
| --- | ---: | ---: |
| Production build including type checks | 7.31 s | 3.05 s |
| Calendar JS, gzip | 224 KiB | 186 KiB |
| Launch to first homepage HTTP 200 | 380 ms | 371 ms |
| Resident memory after requests | 151 MiB | 233 MiB |

These are local Node 24.13.1 observations. Build time is one warm run per framework using `/usr/bin/time -p`. Next.js also builds docs and prerenders pages. The TanStack type check covers its route tree and imports. The benchmark sums gzip bytes for modern Next.js homepage scripts and both TanStack client chunks. It excludes CSS, HTML and remote scripts.

Startup and memory are medians of three fresh processes per framework. After the first response, each process served four rounds of the homepage, guest session, Hijri date and prayer timings endpoints. RSS was sampled 500 ms later. This measures the Node process only, without authenticated clients or a VPS load test. The first HTTP response does not measure time to an interactive calendar.

**Recommendation** — Keep Next.js for deployment for now. The spike demonstrates that live sync works under either framework. TanStack gives us URL-driven navigation and a smaller client bundle, with higher measured server memory. Before switching, decide how to serve the docs and cache the feed, then test real OAuth and long-lived streams through the intended reverse proxy.
