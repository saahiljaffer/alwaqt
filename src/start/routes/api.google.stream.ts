import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/google/stream/route'

export const Route = createFileRoute('/api/google/stream')({
  server: {
    handlers: {
      GET: ({ request }) => api.GET(request),
    },
  },
})
