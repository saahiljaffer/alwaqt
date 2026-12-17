import { createRoot } from 'react-dom/client'
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import '@/styles/tailwind.css'

import { Calendar } from '@/app/Calendar'
import { calendarDate, views, type View } from '@/lib/calendar-position'

const root = createRootRoute({
  notFoundComponent: () => (
    <main className="m-auto p-6 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <a className="text-blue-600 underline" href="/">
        Return to the calendar
      </a>
    </main>
  ),
})
const Route = createRoute({
  getParentRoute: () => root,
  path: '/',
  validateSearch: (input): { date?: string; view?: View } => ({
    date: typeof input.date === 'string' ? calendarDate(input.date) : undefined,
    view: views.find(
      (view) => view.toLowerCase() === String(input.view).toLowerCase(),
    ),
  }),
  component: CalendarRoute,
})

function CalendarRoute() {
  const { date, view } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <Calendar
      date={date}
      view={view}
      onChange={(change) =>
        void navigate({
          search: (previous) => ({ ...previous, ...change }),
          resetScroll: false,
        })
      }
    />
  )
}

const router = createRouter({ routeTree: root.addChildren([Route]) })
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
createRoot(document.getElementById('root')!).render(
  <RouterProvider router={router} />,
)
