// March equinox in UTC for the years covered by the moon sighting table.
// https://www.timeanddate.com/calendar/seasons.html?n=1440
const equinox = new Map([
  [2019, '21:58'],
  [2020, '03:50'],
  [2021, '09:37'],
  [2022, '15:33'],
  [2023, '21:24'],
  [2024, '03:06'],
  [2025, '09:01'],
  [2026, '14:46'],
  [2027, '20:24'],
  [2028, '02:17'],
  [2029, '08:02'],
])

const specialDays = new Map([
  ['1/1', '1 Muḥarram'],
  ['1/3', '3 Muḥarram'],
  ['1/7', '7 Muḥarram'],
  ['3/17', 'Birthday of Prophet Muhammad (ṣ)'],
  ['5/15', '15 Jumādā al-Ūlā'],
  ['7/27', 'Mabaʿth of Prophet Muhammad (ṣ)'],
  ['11/25', '25 Dhū al-Qaʿdah'],
  ['11/29', '29 Dhū al-Qaʿdah'],
  ['12/9', 'Day of ʿArafah'],
  ['12/18', 'Eid al-Ghadīr'],
  ['12/24', 'Day of Mubāhalah'],
])

/**
 * https://www.sistani.org/english/book/48/2299/
 * @param {import('dayjs').Dayjs} date
 */
export function recommendedFast(date) {
  const month = date.iMonth() + 1
  const day = date.iDay()
  const key = `${month}/${day}`
  if (
    !Number.isFinite(day) ||
    month === 9 ||
    ['1/10', '10/1', '12/10'].includes(key)
  )
    return

  const reasons = []
  const notes = []
  const special = specialDays.get(key)
  if (special) reasons.push(special)
  if (key === '12/9')
    notes.push(
      'Fasting is disapproved if it would leave you too weak to recite the supplications of ʿArafah, or if you are unsure whether it is ʿArafah or Eid al-Aḍḥā.',
    )

  const time = equinox.get(date.year())
  if (
    date.month() === 2 &&
    time &&
    date.isSame(new Date(`${date.year()}-03-20T${time}:00Z`), 'day')
  )
    reasons.push('Eid of Nawrūz')

  if (month === 10 && day >= 4 && day <= 9) reasons.push('4–9 Shawwāl')
  if (month === 12 && day <= 9) reasons.push('1–9 Dhū al-Ḥijjah')
  if (day >= 13 && day <= 15) reasons.push('13th–15th of each Hijri month')

  let weekday
  if (date.day() === 4) {
    if (day <= 7) weekday = 'First Thursday of the month'
    else if (date.add(7, 'day').iMonth() !== date.iMonth())
      weekday = 'Last Thursday of the month'
  }
  if (date.day() === 3 && day > 10 && day <= 17)
    weekday = 'First Wednesday after the 10th'
  if (weekday) {
    reasons.push(weekday)
    notes.push(
      'If you miss this weekday fast, making it up is recommended. If you cannot fast at all, it is recommended to give a poor person one mudd of food or 12.6 nukhuds of minted silver for each missed day.',
    )
  }

  if (!reasons.length) return
  notes.push(
    'You may end a recommended fast early. If a fellow believer invites you to eat, accepting and breaking the fast is recommended, even after ẓuhr.',
  )
  return [reasons.join(' · '), ...notes, 'Sayyid al-Sistani, Ruling 1716'].join(
    '\n\n',
  )
}
