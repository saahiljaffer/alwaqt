import { Capacitor } from '@capacitor/core'

const native = Capacitor.isNativePlatform()
// Use sibling HTTPS domains in production so the host-only session stays same-site.
const origin =
  import.meta.env.VITE_API_ORIGIN ||
  (location.hostname === 'localhost'
    ? 'http://localhost:3002'
    : location.origin)

export function apiFetch(path: `/api/${string}`, options?: RequestInit) {
  if (native && !import.meta.env.VITE_API_ORIGIN)
    return Promise.reject(new Error('No native API configured'))
  return fetch(new URL(path, origin), {
    ...options,
    credentials: native ? 'omit' : 'include',
  })
}

export function googleStream() {
  return new EventSource(new URL('/api/google/stream', origin), {
    withCredentials: true,
  })
}
