import dayjs from 'dayjs'
import hijri, { hijriMonthBounds } from '../lib/hijri.js'
import { createEvents } from 'ics'
import { writeFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const eventsIcsPath = path.join(__dirname, '../../public/events.ics')

const events = [
  { title: '1st Muharram', date: '1/1', color: '11' },
  {
    title: 'Ashura',
    date: '1/10',
    color: '11',
    busyStatus: 'BUSY',
  },
  {
    title: 'Farewell Ziyara of the Martyrs of Karbala',
    date: '1/12',
    color: '11',
  },
  {
    title: '10th of Imam Husayn (a)',
    date: '1/20',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Zayn al-Abidin (a)',
    date: '1/25',
    color: '11',
  },
  {
    title: '20th of Imam Husayn (a)',
    date: '1/30',
    fallbackDate: '2/1',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Hasan (a)',
    date: '2/7',
    color: '11',
  },
  {
    title: '30th of Imam Husayn (a)',
    date: '2/10',
    color: '11',
  },
  {
    title: '40th of Imam Husayn (a) (Chehlum/Arbain)',
    date: '2/20',
    color: '11',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wafat of Prophet Muhammad (s)',
    date: '2/28',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Ali ar-Ridha (a)',
    date: '2/29',
    color: '11',
  },
  {
    title: 'Wafat of Bibi Masuma Qum (a)',
    date: '3/4',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Hasan al-Askari (a)',
    date: '3/8',
    color: '11',
  },
  {
    title: 'Eid az-Zahra (a) and First Day of Imamat of Imam Mahdi (atfs)',
    uidSlug: 'eidazzahraa',
    date: '3/9',
    color: '10',
  },
  {
    title: 'Wiladat of Prophet Muhammad (s) and Imam Jafar as-Sadiq (a)',
    uidSlug: 'wiladatofprophetmuhammads',
    date: '3/17',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Hasan al-Askari',
    date: '4/10',
    color: '10',
  },
  {
    title: 'Wiladat of Bibi Zaynab (a)',
    date: '5/5',
    color: '10',
  },
  {
    title: 'First Fatimiyya - Shahadat of Bibi Fatima (a)',
    date: '5/13',
    color: '11',
  },
  {
    title: 'Shahadat of Bibi Fatima (a)',
    date: '6/3',
    color: '11',
  },
  {
    title: 'Wafat of Sayyida Umm al-Banin (a)',
    date: '6/13',
    color: '11',
  },
  {
    title: 'Wiladat of Bibi Fatima (a)',
    date: '6/20',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Muhammad al-Baqir (a)',
    date: '7/1',
    color: '10',
  },
  {
    title: 'Shahadat of Imam Ali an-Naqi (a)',
    date: '7/3',
    color: '11',
  },
  {
    title: 'Imam Musa al-Kazim (a) Day',
    date: '7/7',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Muhammad at-Taqi (a)',
    date: '7/10',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Ali (a)',
    date: '7/13',
    color: '10',
  },
  {
    title: 'Wafat of Bibi Zaynab (a)',
    date: '7/15',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Musa al-Kadhim (a)',
    date: '7/25',
    color: '11',
  },
  {
    title: 'Wafat of Hazarat Abu Talib (a)',
    date: '7/26',
    color: '11',
  },
  {
    title: 'Miraj & Mabath of Holy Prophet (s)',
    date: '7/27',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Husayn (a)',
    date: '8/3',
    color: '10',
  },
  {
    title: 'Wiladat of Hazarat Abbas (a)',
    date: '8/4',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Ali Zayn al-Abidin (a)',
    date: '8/5',
    color: '10',
  },
  {
    title: 'Wiladat of Ali al-Akbar ibn al-Husayn (a)',
    date: '8/11',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Mahdi (atfs)',
    date: '8/15',
    color: '10',
  },
  { title: '1st Ramadhan', date: '9/1', color: '10' },
  {
    title: 'Wafat of Bibi Khadija (a)',
    date: '9/10',
    color: '11',
  },
  {
    title: 'Wiladat of Imam Hasan (a)',
    date: '9/15',
    color: '10',
  },
  {
    title: 'Yawm-E-Zarbat of Imam Ali (a)',
    date: '9/19',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Ali (a)',
    date: '9/21',
    color: '11',
  },
  {
    title: 'Laylatul Qadr',
    date: '9/23',
    color: '10',
  },
  {
    title: 'Eid al-Fitr',
    date: '10/1',
    color: '10',
    busyStatus: 'BUSY',
  },
  {
    title: 'Demolition of the graves at al-Baqi Cemetery',
    date: '10/8',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Jafar as-Sadiq',
    date: '10/25',
    color: '11',
  },
  {
    title: 'Wiladat of Sayyida Fatima al-Masuma (a)',
    date: '11/1',
    color: '10',
  },
  {
    title: 'Wiladat of Imam Ali ar-Ridha',
    date: '11/11',
    color: '10',
  },
  {
    title: 'Day of Dahw al-Ard',
    date: '11/25',
    color: '10',
  },
  {
    title: 'Shahadat of Imam Muhammad at-Taqi (a)',
    date: '11/29',
    color: '11',
  },
  {
    title: 'Shahadat of Imam Muhammad al-Baqir (a)',
    date: '12/7',
    color: '11',
  },
  {
    title: 'Shahadat of H. Muslim ibn Aqil (a)',
    date: '12/9',
    color: '11',
  },
  {
    title: 'Eid al-Adha',
    date: '12/10',
    color: '10',
    busyStatus: 'BUSY',
  },
  {
    title: 'Wiladat of Imam Ali an-Naqi (a)',
    date: '12/15',
    color: '10',
  },
  {
    title: 'Eid al-Ghadir',
    date: '12/18',
    color: '10',
  },
  {
    title: 'Shahadat of sons of H. Muslim ibn Aqil (a)',
    date: '12/23',
    color: '11',
  },
  {
    title: 'Eid al-Mubahala',
    date: '12/24',
    color: '10',
  },
]

dayjs.extend(hijri)

const format = 'iYYYY/iM/iD'
const { last } = hijriMonthBounds
const myEventsList = []

for (let year = 1448; year <= Math.min(1451, last.year); year++) {
  for (const event of events) {
    if (year === last.year && Number(event.date.split('/')[0]) > last.month) {
      continue
    }

    const requestedDate = `${year}/${event.date}`
    let startDate = dayjs(requestedDate, format, true)
    if (!startDate.isValid() && event.fallbackDate) {
      startDate = dayjs(`${year}/${event.fallbackDate}`, format, true)
    }
    if (!startDate.isValid()) {
      throw new Error(`Invalid Hijri date ${requestedDate} for ${event.title}`)
    }

    const endDate = startDate.add(1, 'day')
    const uidSlug = event.uidSlug ?? event.title.replace(/\W/g, '').toLowerCase()
    myEventsList.push({
      uid: `id_${uidSlug}_${year}`,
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
