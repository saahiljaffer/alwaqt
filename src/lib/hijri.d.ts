import { PluginFunc } from 'dayjs'

declare const plugin: PluginFunc
export default plugin

export const hijriMonthBounds: {
  first: { year: number; month: number }
  last: { year: number; month: number }
}

declare module 'dayjs' {
  interface Dayjs {
    iYear(): number
    iMonth(): number
    iDay(): number
  }
}
