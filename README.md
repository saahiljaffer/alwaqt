# Alwaqt

Alwaqt is a local-first Gregorian and Hijri calendar built with React and TanStack Start. Dexie stores offline data. Google Calendar push updates and account sync use PostgreSQL.

## Run locally

Use Node 24 from the repository root. Guest mode works without credentials.

```sh
npm ci --ignore-scripts
npm run dev
```

Open [localhost:3001](http://localhost:3001/). For Google sign-in and database setup see [local development and sync](LOCAL_FIRST.md). The existing `NEXT_PUBLIC_GOOGLE_CLIENT_ID` name is retained for compatibility. Set it before building and at runtime. No other Google settings should enter the client bundle.

## Public calendar

Subscribe to `https://<your-host>/events.ics` in [Google Calendar](https://support.google.com/calendar/answer/37100?hl=en) under **Other calendars → From URL**. The feed contains public occasions only and works without a Google session. The existing `/events` and `/api/ical` URLs redirect to the same file.

After editing `src/lib/occasions.mjs` or extending the Hijri table, run `npm run calendar:generate`, review the changes to `public/events.ics` and rebuild. Keep event IDs stable so subscribers retain existing events.

## Production and home hosting

Run `npm run build`, `npm run lint` and `npm test` before deploying. HTTP tests exercise the compiled server. Set `TEST_DATABASE_URL` to a migrated, disposable local PostgreSQL database to include the integration tests.

Run `npm start` in the project directory with the production environment and built assets. The Node server binds to `127.0.0.1:3001` by default. Set `PORT` to change it. Use a service manager to restart the process after reboots.

A [named Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) can forward a public HTTPS hostname to `http://127.0.0.1:3001` when cloudflared runs on the same machine. Keep PostgreSQL private. Use the production server, never the Vite development server, as the tunnel origin.

- Set both `APP_ORIGIN` and `GOOGLE_WEBHOOK_ORIGIN` to the public HTTPS origin without a trailing slash. Register that origin with Google OAuth.
- Allow Google to fetch `/events.ics` and POST to `/api/google/webhook` without an interactive challenge. Keep the webhook's channel-token checks enabled.
- Bypass CDN caching for `/api/*`. Preserve `text/event-stream` for live updates. [Quick Tunnels do not support SSE](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/).
- Schedule the maintenance request in [the sync guide](LOCAL_FIRST.md) every 12 hours. Monitor failures, keep the host awake, and back up PostgreSQL and the encryption key separately.

After deployment, check that the public feed returns HTTP 200 with `Content-Type: text/calendar` and starts with `BEGIN:VCALENDAR`. Verify that a Google Calendar change reaches a signed-in tab without refreshing it.

See [LICENSE.md](LICENSE.md) for the original template license.
