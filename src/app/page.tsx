'use client'

import { useState } from 'react'
import { Calendar } from './Calendar'
import { calendarDate, type CalendarPosition } from '@/lib/calendar-position'

export default function Page() {
  const [position, setPosition] = useState<CalendarPosition>(() => ({
    date: calendarDate(),
    view: 'Month',
  }))
  return (
    <Calendar
      {...position}
      onChange={(change) => setPosition((prev) => ({ ...prev, ...change }))}
    />
  )
}
