import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchNojumiPrayerTimes,
  type PrayerLocation,
  type PrayerSchedule,
} from './nojumi-prayer-times'

export function useNojumiPrayerTimes(firstYear: number, lastYear: number) {
  const [deviceLocation, setDeviceLocation] = useState<PrayerLocation | null>(
    null,
  )
  const [locating, setLocating] = useState(true)
  const locationRequest = useRef(false)
  const [locationError, setLocationError] = useState('')
  const [schedules, setSchedules] = useState<
    Record<string, PrayerSchedule | null>
  >({})
  const requests = useRef(new Map<string, Promise<PrayerSchedule>>())
  const locationPrefix = deviceLocation
    ? `${deviceLocation.latitude},${deviceLocation.longitude}:`
    : undefined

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
            ? 'Allow location access in your browser to see prayer times.'
            : 'Could not get your location.',
        )
        locationRequest.current = false
        setLocating(false)
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }, [])

  useEffect(() => {
    requestDeviceLocation()
  }, [requestDeviceLocation])

  useEffect(() => {
    if (!deviceLocation || !locationPrefix) return
    let active = true
    const cache = requests.current
    for (let year = firstYear; year <= lastYear; year++) {
      const key = `${locationPrefix}${year}`
      let request = cache.get(key)
      if (!request) {
        request = fetchNojumiPrayerTimes(year, deviceLocation).catch(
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
  }, [deviceLocation, firstYear, lastYear, locationPrefix])

  return {
    usesDeviceLocation: !!deviceLocation,
    locating,
    locationError,
    requestDeviceLocation,
    scheduleFor: (date: string) =>
      locationPrefix
        ? schedules[`${locationPrefix}${date.slice(0, 4)}`]
        : undefined,
  }
}
