# Local development and sync

Run Node 24 and npm ci. Keep the Google client ID in .env.local as NEXT_PUBLIC_GOOGLE_CLIENT_ID. Register the development origin with the Google OAuth client. Generate a local password with openssl rand -hex 24 and use it in both entries below.

```dotenv
ALWAQT_DB_PASSWORD=<generated-password>
DATABASE_URL=postgres://alwaqt:<generated-password>@127.0.0.1:55438/alwaqt
```

Run npm run db:start with Docker running, then npm run db:migrate and npm run dev. The Compose volume retains Postgres data between restarts. Use docker compose --env-file .env.local stop db to stop it. To change the schema, edit src/lib/schema.ts, run npm run db:generate and review the migration before applying it.

For Neon set DATABASE_URL on the server to the project's TLS connection string. Run db:migrate once per environment with the direct connection string. Never expose the URL through a NEXT_PUBLIC variable. Guest mode needs no database.

## Sync behavior

Dexie stores each prayer per civil date and each preference separately. Pending account records form a durable, coalescing queue. A Google access token stays in memory. The API checks the Google client and subject and scopes every operation to the verified subject. Existing signed-in data is cached on this browser. Without server credentials, reconnect Google after reload or expiry. Disconnect switches back to the guest profile. Local account records remain on the device for offline use, so clear site data before handing off a shared device. Clearing data also discards unsynced edits.

Copying guest data from settings fills missing account keys and leaves the guest copy in place. The latest timestamp per key wins, with a UUID tie-breaker. Keep device clocks accurate. Unchecking stores a zero so older devices cannot restore a stale checkmark. The server rejects timestamps more than five minutes ahead. Postgres serializes sync per account and returns changes since the last acknowledged revision, plus the winning values for submitted keys. The app retries on reconnect, focus and manual refresh.

Public centre feeds and default schedules are cached separately. Device coordinates stay out of IndexedDB and Postgres. Google event snapshots remain in the existing account cache. In push mode the server also stores a bounded copy of Google events. An open tab works offline with cached data. There is no offline app shell for cold starts.

## Tests

Run `npm run build` followed by `npm test` for IndexedDB and compiled HTTP tests. Set TEST_DATABASE_URL to a migrated local database to include the Postgres/API and notification tests. They use simulated Google responses, real Postgres transactions and isolated test accounts.

## Google Calendar push

Use a long-running Node deployment with streaming HTTP support and a direct Postgres connection for LISTEN/NOTIFY. Transaction poolers are unsuitable for LISTEN. Run `npm run db:migrate` before enabling push.

Set these values in the server environment. Only the Google client ID is public. Restart the server after configuration.

| Variable | Purpose |
|---|---|
| NEXT_PUBLIC_GOOGLE_CLIENT_ID | Web client from the Google Cloud project with Calendar API enabled |
| GOOGLE_CLIENT_SECRET | Secret matching that web client |
| APP_ORIGIN | Exact authorized JavaScript origin without a trailing slash, e.g. `http://localhost:3001` for development |
| GOOGLE_WEBHOOK_ORIGIN | Public HTTPS origin, e.g. `https://api.example.com`. Google must be able to POST to `/api/google/webhook` without an interactive login. For local tests expose only this path through a trusted HTTPS reverse proxy. |
| GOOGLE_PUSH_KEY | Stable independent 32-byte key in hex. Generate once using `openssl rand -hex 32`. Losing it requires reconnecting users. |
| GOOGLE_MAINTENANCE_SECRET | Separate random bearer secret generated with `openssl rand -hex 32` |
| DATABASE_URL | Server-only direct Postgres URL |

Sign in again after enabling push. The Google popup sends an authorization code to the server. A 30-day HttpOnly session lets this browser resume. The server encrypts refresh tokens using AES-GCM and uses a separate per-channel verification token. Access tokens still support browser event creation and prayer sync. Disconnect removes the account's server sessions, watches and cached Google events across devices. It keeps prayer data. If Google does not issue an offline grant on reconnect, remove the app's existing Google authorization and sign in again.

Configure the host scheduler to run the following once every 12 hours with server secrets injected. The endpoint renews channels expiring within a day, cleans up expired sessions and reconciles missed changes. Monitor non-2xx responses. Run the scheduler independently of the Node server.

```sh
curl --fail --silent --show-error --request POST \
  --header "Authorization: Bearer ${GOOGLE_MAINTENANCE_SECRET}" \
  "${GOOGLE_WEBHOOK_ORIGIN}/api/google/maintenance"
```

Each readable calendar has a channel and an incremental cursor. A separate calendar-list channel detects membership changes. The initial mirror contains the previous, current and following UTC calendar years, including expanded recurring instances. The server stores titles, dates, descriptions and locations in Postgres, so use a private database with appropriate access controls and retention. Out-of-window views read Google directly. Notification processing commits event changes, deletions and the next cursor together. PostgreSQL signals the browser stream after commit. The browser refreshes its visible range and updates IndexedDB. The stream heartbeat sends only a comment, with no event fetch. Disable response buffering for `/api/google/stream`.

For a live check, open alwaqt, verify that settings show no configuration error, and modify a test event from another Google Calendar window. The open tab should update without focus changes. No Google event polling interval runs. See Google's [push notifications](https://developers.google.com/workspace/calendar/api/guides/push), [sync tokens](https://developers.google.com/workspace/calendar/api/guides/sync) and [authorization code flow](https://developers.google.com/identity/oauth2/web/guides/use-code-model).
