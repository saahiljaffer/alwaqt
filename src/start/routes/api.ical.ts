import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/ical')({
  server: {
    handlers: {
      GET: ({ request }) =>
        Response.redirect(new URL('/events.ics', request.url), 308),
    },
  },
})
