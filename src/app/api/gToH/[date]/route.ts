import dayjs from 'dayjs'
import hijri from '@/lib/hijri'

export function GET(dateString: string) {
  dayjs.extend(hijri)

  const date = dayjs(dateString)

  return Response.json({
    year: date.format('iYYYY'),
    month: date.format('iMMMM'),
    day: date.format('iD'),
  })
}
