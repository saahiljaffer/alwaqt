import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/google/webhook/route'

export const Route = createFileRoute('/api/google/webhook')({
  server: {
    handlers: {
      POST: ({ request }) => api.POST(request),
    },
  },
})
