import type { PrayerLocation } from './nojumi-prayer-times'

export const centres = {
  jcc: 'Jaffari Community Centre',
  mic: 'Masumeen Islamic Centre',
  rcc: 'Razavi Community Centre',
  zcc: 'Zainabiya Community Centre',
}
export type Centre = keyof typeof centres

export function isCentre(value: unknown): value is Centre {
  return typeof value === 'string' && Object.hasOwn(centres, value)
}

export function resolveCentre(value: unknown): Centre {
  return isCentre(value) ? value : 'jcc'
}

// Centre addresses: https://jaffari.org/contact/
export const centreLocations: Record<Centre, PrayerLocation> = {
  jcc: { latitude: 43.8417, longitude: -79.46073 },
  mic: { latitude: 43.66743, longitude: -79.71162 },
  rcc: { latitude: 43.25341, longitude: -79.78191 },
  zcc: { latitude: 44.27085, longitude: -79.72324 },
}

export function prayerLocation(centre: Centre, device: PrayerLocation | null) {
  return {
    location: device ?? centreLocations[centre],
    locationName: device ? 'My location' : centres[centre],
  }
}

// Numeric keys already hold JCC schedules from before centre selection.
export function scheduleKey(centre: Centre, year: number) {
  return centre === 'jcc' ? year : `${centre}:${year}`
}
