import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchNojumiPrayerTimes,
  type PrayerLocation,
  type PrayerSchedule,
} from './nojumi-prayer-times'

const jaffari = { latitude: 43.8417, longitude: -79.46073 }

export function useNojumiPrayerTimes(firstYear: number, lastYear: number) {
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
  const location = deviceLocation ?? jaffari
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
    for (let year = firstYear; year <= lastYear; year++) {
      const key = `${locationPrefix}${year}`
      let request = cache.get(key)
      if (!request) {
        request = fetchNojumiPrayerTimes(year, location).catch(
          (error) => {
            cache.delete(key)
            throw error
          },
        )
        cache.set(key, request)
      }
      request.then(
        (schedule) => {
          if (active)
            setSchedules((previous) => ({ ...previous, [key]: schedule }))
        },
        () => {
          if (active) setSchedules((previous) => ({ ...previous, [key]: null }))
        },
      )
    }
    return () => {
      active = false
    }
  }, [location, firstYear, lastYear, locationPrefix])

  return {
    locationName: deviceLocation ? 'My location' : 'Jaffari Community Centre',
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
