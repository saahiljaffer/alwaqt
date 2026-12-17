export const prayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
export type Prayer = (typeof prayers)[number]
