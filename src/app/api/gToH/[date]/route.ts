import dayjs from 'dayjs'
import hijri from '@/lib/hijri'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ date: string }> },
) {
  dayjs.extend(hijri)

  const date = dayjs((await params).date)

  return Response.json({
    year: date.format('iYYYY'),
    month: date.format('iMMMM'),
    day: date.format('iD'),
  })
}
