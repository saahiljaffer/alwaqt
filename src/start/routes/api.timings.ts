import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/timings/route'

export const Route = createFileRoute('/api/timings')({
  server: {
    handlers: {
      GET: ({ request }) => api.GET(request),
    },
  },
})
