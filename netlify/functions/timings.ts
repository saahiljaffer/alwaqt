import { GET as today } from '../../src/app/api/timings/route'
import { GET as forDate } from '../../src/app/api/timings/[date]/route'

export const config = {
  path: ['/api/timings', '/api/timings/:date'],
  method: 'GET',
}

export default async function timings(
  _request: Request,
  { params }: { params: { date?: string } },
) {
  return params.date ? forDate(params.date) : today()
}
