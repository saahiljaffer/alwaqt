import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/google/maintenance/route'

export const Route = createFileRoute('/api/google/maintenance')({
  server: {
    handlers: {
      POST: ({ request }) => api.POST(request),
    },
  },
})
