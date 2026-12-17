import { createFileRoute } from '@tanstack/react-router'
import * as api from '@/app/api/gToH/[date]/route'

export const Route = createFileRoute('/api/gToH/$date')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        api.GET(request, { params: Promise.resolve(params) }),
    },
  },
})
