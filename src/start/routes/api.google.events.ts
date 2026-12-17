import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/google/events/route'

export const Route = createFileRoute('/api/google/events')({
  server: {
    handlers: {
      POST: ({ request }) => api.POST(request),
      GET: ({ request }) => api.GET(request),
    },
  },
})
