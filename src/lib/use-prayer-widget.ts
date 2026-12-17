import { registerPlugin } from '@capacitor/core'
import { useEffect } from 'react'
import { isIOS } from './ios-google'
import type { PrayerSchedule } from './nojumi-prayer-times'
import { widgetSchedule } from './widget-schedule'

const widget = registerPlugin<{
  publish(options: { snapshot: string }): Promise<void>
}>('PrayerWidget')

export function usePrayerWidget(
  today: string,
  location: string,
  current?: PrayerSchedule | null,
  following?: PrayerSchedule | null,
) {
  useEffect(() => {
    if (!isIOS || current === undefined) return
    const snapshot = JSON.stringify(
      widgetSchedule(today, location, current ?? {}, following),
    )
    void widget
      .publish({ snapshot })
      .catch(() => console.warn('Unable to share the widget schedule'))
  }, [today, location, current, following])
}
