import { GET as today } from '../../src/app/api/gToH/route'
import { GET as forDate } from '../../src/app/api/gToH/[date]/route'

export const config = {
  path: ['/api/gToH', '/api/gToH/:date'],
  method: 'GET',
}

export default async function gregorianToHijri(
  _request: Request,
  { params }: { params: { date?: string } },
) {
  return params.date ? forDate(params.date) : today()
}
