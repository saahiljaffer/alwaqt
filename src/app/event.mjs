import dayjs from 'dayjs'
import hijri, { hijriMonthBounds } from '../lib/hijri.js'
import { occasions, resolveOccasionDate } from '../lib/occasions.mjs'
import { createEvents } from 'ics'
import { writeFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const eventsIcsPath = path.join(__dirname, '../../public/events.ics')

dayjs.extend(hijri)

const { last } = hijriMonthBounds
const myEventsList = []

for (let year = 1448; year <= Math.min(1451, last.year); year++) {
  for (const event of occasions) {
    if (year === last.year && Number(event.date.split('/')[0]) > last.month) {
      continue
    }

    const startDate = resolveOccasionDate(dayjs, year, event)
    if (!startDate.isValid()) {
      throw new Error(`Invalid Hijri date ${year}/${event.date} for ${event.title}`)
    }

    const endDate = startDate.add(1, 'day')
    const uidSlug = event.uidSlug ?? event.title.replace(/\W/g, '').toLowerCase()
    myEventsList.push({
      uid: `id_${uidSlug}_${year}_${startDate.month() + 1}_${startDate.date()}@alwaqt.saahiljaffer.com`,
      start: [startDate.year(), startDate.month() + 1, startDate.date()],
      end: [endDate.year(), endDate.month() + 1, endDate.date()],
      title: event.title,
      description: startDate.format('iD iMMMM iYYYY'),
      transp: event.busyStatus === 'BUSY' ? 'OPAQUE' : 'TRANSPARENT',
    })
  }
}

createEvents(myEventsList, (error, value) => {
  if (error) {
    console.error(error)
    process.exitCode = 1
    return
  }

  writeFileSync(eventsIcsPath, value, 'utf8')
  console.log(`Wrote ${myEventsList.length} events to ${eventsIcsPath}`)
})
