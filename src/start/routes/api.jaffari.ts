import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/jaffari/route'

export const Route = createFileRoute('/api/jaffari')({
  server: {
    handlers: {
      GET: ({ request }) => api.GET(request),
    },
  },
})
