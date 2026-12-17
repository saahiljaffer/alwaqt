import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/gToH/route'

export const Route = createFileRoute('/api/gToH')({
  server: {
    handlers: {
      GET: ({ request }) => api.GET(request),
    },
  },
})
