export type PrayerLocation = { latitude: number; longitude: number }

export type PrayerTimes = {
  imsak?: string
  fajr?: string
  sunrise?: string
  dhuhr?: string
  sunset?: string
  maghrib?: string
}

export type PrayerSchedule = Record<string, PrayerTimes>

const endpoint = 'https://english.nojumi.org/api/api_prayertimes.aspx'
const publicKey = 'NJ5M14WSIA8PI'

type NojumiDay = {
  prayerDate: string
  fajr?: string
  sunrise?: string
  dhuhr?: string
  sunset?: string
  maghreb?: string
}

function clockMinutes(value?: string) {
  const match = value?.match(/^([01]\d|2[0-3]):([0-5]\d)$/)
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined
}

function displayTime(minutes?: number) {
  if (minutes === undefined) return undefined
  const time = (minutes + 1440) % 1440
  return `${Math.floor(time / 60) % 12 || 12}:${String(time % 60).padStart(
    2,
    '0',
  )}`
}

export async function fetchNojumiPrayerTimes(
  year: number,
  { latitude, longitude }: PrayerLocation,
): Promise<PrayerSchedule> {
  const query = new URLSearchParams({
    key: publicKey,
    lat: String(latitude),
    lng: String(longitude),
    startdate: `${year}-01-01`,
    enddate: `${year}-12-31`,
    lang: 'en',
  })
  const response = await fetch(`${endpoint}?${query}`, {
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Could not load Nojumi prayer times')
  const payload: {
    status?: string | number
    data?: { prayerTimes?: NojumiDay[] }
  } = await response.json()
  const rows = payload.data?.prayerTimes
  if (String(payload.status) !== '200' || !Array.isArray(rows)) {
    throw new Error('Nojumi did not return prayer times')
  }

  const schedule: PrayerSchedule = {}
  for (const row of rows) {
    const date = row.prayerDate?.replaceAll('/', '-')
    if (!date?.startsWith(`${year}-`) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      continue
    const fajr = clockMinutes(row.fajr)
    schedule[date] = {
      imsak: displayTime(fajr === undefined ? undefined : fajr - 5),
      fajr: displayTime(fajr),
      sunrise: displayTime(clockMinutes(row.sunrise)),
      dhuhr: displayTime(clockMinutes(row.dhuhr)),
      sunset: displayTime(clockMinutes(row.sunset)),
      maghrib: displayTime(clockMinutes(row.maghreb)),
    }
  }
  const dayCount = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  if (Object.keys(schedule).length !== dayCount) {
    throw new Error('Nojumi did not return the full year')
  }
  return schedule
}
