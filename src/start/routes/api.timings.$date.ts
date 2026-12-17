import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/timings/[date]/route'

export const Route = createFileRoute('/api/timings/$date')({
  server: {
    handlers: {
      GET: ({ params }) => api.GET(params.date),
    },
  },
})
