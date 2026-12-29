# Alwaqt

Alwaqt is a local-first Gregorian and Hijri calendar built with React, Vite and TanStack Router. Dexie stores offline data. Google Calendar push updates and account sync run on a dedicated Hono API with PostgreSQL.

## Run locally

Use Node 24 from the repository root. Guest mode works without credentials.

```sh
npm ci --ignore-scripts
npm run dev
```

Open [localhost:3001](http://localhost:3001/). The same command starts Hono on port 3002. Restart it after editing server code. For Google sign-in and database setup see [local development and sync](LOCAL_FIRST.md). The existing `NEXT_PUBLIC_GOOGLE_CLIENT_ID` name is retained for compatibility. Set it before building and at runtime. No other Google settings should enter the client bundle.

## Test on iOS

Install full Xcode with an iOS Simulator runtime. Use Node 24 or newer. From the repository root, run the following and select your simulator if prompted.

```sh
npm run ios:run
```

This rebuilds the web assets, syncs Capacitor, builds the native app and launches it. To choose a specific simulator, use `npm run ios:run -- --target-name "iPhone 15 Pro"`.

For the Xcode workflow, run `npm run ios:sync` and `npm run ios:open`. The open command only opens the project. Choose the App scheme and an iPhone simulator, then press Command-R. For a physical device, select your Personal Team under Signing & Capabilities and enable Developer Mode when prompted. Re-run `npm run ios:sync` after frontend or configuration changes and rebuild in Xcode. The native target bundles `dist/ios` and can launch in guest mode without a development server.

For Google access, create an iOS OAuth client for `com.saahiljaffer.alwaqt` in the same Google Cloud project as the existing web client. Set `VITE_IOS_GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local`. The sync script derives the URL scheme from the iOS ID. Keep client secrets on the server. For community events and prayer sync, also supply `VITE_API_ORIGIN` with the reachable HTTPS API origin and set the same public client IDs on Hono.

Native sign-in uses the Google iOS SDK. Calendar access runs in the foreground. Tap Reconnect Google Calendar after restarting or when the in-memory access token expires. The browser's background Google session is separate. Signing out on iOS clears the local connection and leaves existing web sessions intact.

### Alwaqt widget

Launch the app once so it can save the schedule. On the simulator, press Command-Shift-H to return Home, hold an empty spot, choose Edit → Add Widget and search for Alwaqt. Choose small for the next prayer or medium for the three prayer times and an occasion. The rectangular Lock Screen widget shows the next prayer and Hijri date.

Both targets use the App Group `group.com.saahiljaffer.alwaqt`. For a physical device, sign both with the same team and provision that App Group for both identifiers. A Personal Team may be unable to provision it. Simulator testing does not require device provisioning.

The app publishes up to 92 days of local prayer times, public occasions, Hijri dates and a location label. Coordinates, prayer history and Google data stay out of the shared file. Reopen Alwaqt to replenish the schedule or after changing locations. WidgetKit schedules updates at midnight and prayer boundaries and controls the actual refresh timing.

## Public calendar

Subscribe to `https://<your-host>/events.ics` in [Google Calendar](https://support.google.com/calendar/answer/37100?hl=en) under **Other calendars → From URL**. The feed contains public occasions only and works without a Google session. The existing `/events` and `/api/ical` URLs redirect to the same file.

After editing `src/lib/occasions.mjs` or extending the Hijri table, run `npm run calendar:generate`, review the changes to `public/events.ics` and rebuild. Keep event IDs stable so subscribers retain existing events.

## Deployment

Run `npm run build`, `npm run lint` and `npm test`. Set `TEST_DATABASE_URL` to a migrated, disposable local database for the integration tests.

### Netlify

Use a custom HTTPS domain such as `https://calendar.example.com`. Set `VITE_API_ORIGIN=https://api.example.com` and the public `NEXT_PUBLIC_GOOGLE_CLIENT_ID` before building. Keep all secrets on the API host. The two HTTPS origins must share a parent domain for the API's host-only SameSite=Strict cookie. A netlify.app preview paired with an unrelated API domain cannot use that session.

`netlify.toml` builds the static site with `npm run build:web` and publishes `dist/web`. The calendar URL uses query parameters. The feed, headers and aliases ship in that directory. The timings function bundles `prayertimes.db` and shares the Hono handlers. After deployment, check the feed aliases and verify that `curl -iL https://calendar.example.com/api/timings` follows a 307 to today’s Toronto date and returns JSON.

### Home server

Use Docker Compose v2.24.4 or newer. Create a private `.env.home.local` with the following settings and the Google values from [the sync guide](LOCAL_FIRST.md). Use a fresh hex password from `openssl rand -hex 24`. Compose assembles DATABASE_URL.

```text
APP_ORIGIN=https://calendar.example.com
GOOGLE_WEBHOOK_ORIGIN=https://api.example.com
ALWAQT_DB_PASSWORD=<hex password>
TUNNEL_TOKEN=<named tunnel token>
```

Register APP_ORIGIN as the authorized JavaScript origin in Google OAuth. Point the [named Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) hostname `api.example.com` to `http://api:3002` inside Compose. Disable caching for API traffic and allow the token-verified Google webhook through without an interactive login. Preserve `text/event-stream` for live updates.

```sh
docker compose -f compose.home.yaml --env-file .env.home.local up -d --build
```

The API applies migrations on startup. The database and API publish no host ports. The backup service takes a daily PostgreSQL dump in the backups volume and retains about a week. Monitor backup failures, copy dumps to encrypted off-site storage, keep the encryption key separately and test restores. Schedule the maintenance request in the sync guide every 12 hours.

For a standalone API without Docker, run `npm run build:api`, `npm run db:migrate` and `npm start` from the project root. The default binding is `127.0.0.1:3002`. The read-only prayer timetable uses Node's built-in SQLite.

See [LICENSE.md](LICENSE.md) for the original template license.
