import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

export async function GET(request: Request) {
  dayjs.extend(utc)
  dayjs.extend(timezone)

  const today = dayjs().tz('America/Toronto')
  return Response.redirect(
    new URL(`/api/timings/${today.format('YYYY-MM-DD')}`, request.url),
    307,
  )
}

export const dynamic = 'force-dynamic'
