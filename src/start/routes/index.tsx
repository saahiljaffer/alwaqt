import { createFileRoute } from '@tanstack/react-router'
import { Calendar } from '@/app/Calendar'
import { calendarDate, views, type View } from '@/lib/calendar-position'

export const Route = createFileRoute('/')({
  ssr: false,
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
