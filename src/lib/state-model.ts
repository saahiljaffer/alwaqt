import { isCentre } from './centres'
import { prayers } from './prayers'

export type Change = { key: string; value: string; version: string }
export type Batch = { subject: string; cursor: number; changes: Change[] }
export const batchSize = 100
export const guest = 'guest'

export function validChange(change: Change) {
  if (
    !change ||
    typeof change.key !== 'string' ||
    typeof change.value !== 'string' ||
    typeof change.version !== 'string' ||
    !/^\d{13}-[0-9a-f-]{36}$/.test(change.version) ||
    Number(change.version.slice(0, 13)) > Date.now() + 300000
  )
    return false
  if (change.key === 'centre') return isCentre(change.value)
  if (change.key === 'calendar')
    return ['gregorian', 'hijri'].includes(change.value)
  const match = /^prayer:(\d{4}-\d{2}-\d{2}):([a-zA-Z]+)$/.exec(change.key)
  return (
    !!match &&
    prayers.some((name) => name === match[2]) &&
    ['0', '1'].includes(change.value) &&
    Number.isFinite(Date.parse(match[1])) &&
    new Date(match[1]).toISOString().slice(0, 10) === match[1]
  )
}
