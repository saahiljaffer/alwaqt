import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone.js'
import utc from 'dayjs/plugin/utc.js'

export function GET() {
  dayjs.extend(utc)
  dayjs.extend(timezone)

  const today = dayjs().tz('America/Toronto')
  return new Response(null, {
    status: 307,
    headers: { Location: `/api/timings/${today.format('YYYY-MM-DD')}` },
  })
}
