import dayjs from 'dayjs'
import { prayerLocation, scheduleKey, type Centre } from './centres'
import { schedules as cacheSchedules } from './local-state'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchNojumiPrayerTimes,
  type PrayerLocation,
  type PrayerSchedule,
} from './nojumi-prayer-times'

export function useNojumiPrayerTimes(
  firstYear: number,
  lastYear: number,
  centre: Centre,
  widgetDate?: string,
) {
  const [deviceLocation, setDeviceLocation] = useState<PrayerLocation | null>(
    null,
  )
  const [locating, setLocating] = useState(false)
  const locationRequest = useRef(false)
  const [locationError, setLocationError] = useState('')
  const [schedules, setSchedules] = useState<
    Record<string, PrayerSchedule | null>
  >({})
  const requests = useRef(new Map<string, Promise<PrayerSchedule>>())
  const { location, locationName } = prayerLocation(centre, deviceLocation)
  const locationPrefix = `${location.latitude},${location.longitude}:`

  const requestDeviceLocation = useCallback(() => {
    if (locationRequest.current) return
    if (!navigator.geolocation) {
      setLocationError('Location is unavailable in this browser.')
      setLocating(false)
      return
    }

    locationRequest.current = true
    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDeviceLocation({
          latitude: Number(coords.latitude.toFixed(4)),
          longitude: Number(coords.longitude.toFixed(4)),
        })
        locationRequest.current = false
        setLocating(false)
      },
      (error) => {
        setLocationError(
          error.code === 1
            ? 'Location access denied. Keeping the current prayer location.'
            : 'Could not get your location.',
        )
        locationRequest.current = false
        setLocating(false)
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }, [])

  useEffect(() => {
    let active = true
    const cache = requests.current
    const years = new Set([firstYear, lastYear])
    if (widgetDate) {
      years.add(dayjs(widgetDate).year())
      years.add(dayjs(widgetDate).add(91, 'day').year())
    }
    for (const year of years) {
      const key = `${locationPrefix}${year}`
      let request = cache.get(key)
      if (!request) {
        const publicKey = scheduleKey(centre, year)
        // Persist only public schedules. Device coordinates stay in memory.
        request = fetchNojumiPrayerTimes(year, location)
          .then((schedule) => {
            if (!deviceLocation)
              void cacheSchedules.put(schedule, publicKey).catch(() => {})
            return schedule
          })
          .catch((error) => {
            cache.delete(key)
            throw error
          })
        cache.set(key, request)
      }
      if (!deviceLocation) {
        void cacheSchedules
          .get(scheduleKey(centre, year))
          .then((cached) => {
            if (active && cached)
              setSchedules((previous) =>
                previous[key] ? previous : { ...previous, [key]: cached },
              )
          })
          .catch(() => {})
      }
      request.then(
        (schedule) => {
          if (active)
            setSchedules((previous) => ({ ...previous, [key]: schedule }))
        },
        () => {
          if (active)
            setSchedules((previous) => ({
              ...previous,
              [key]: previous[key] ?? null,
            }))
        },
      )
    }
    return () => {
      active = false
    }
  }, [
    centre,
    deviceLocation,
    location,
    firstYear,
    lastYear,
    locationPrefix,
    widgetDate,
  ])

  return {
    locationName,
    usesDeviceLocation: !!deviceLocation,
    resetLocation: () => {
      setDeviceLocation(null)
      setLocationError('')
    },
    locating,
    locationError,
    requestDeviceLocation,
    scheduleFor: (date: string) =>
      schedules[`${locationPrefix}${date.slice(0, 4)}`],
  }
}
