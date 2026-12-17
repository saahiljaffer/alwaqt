import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/gToH/[date]/route'

export const Route = createFileRoute('/api/gToH/$date')({
  server: {
    handlers: {
      GET: ({ params }) => api.GET(params.date),
    },
  },
})
