import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/sync/route'

export const Route = createFileRoute('/api/sync')({
  server: {
    handlers: {
      POST: ({ request }) => api.POST(request),
    },
  },
})
