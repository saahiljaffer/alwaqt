// Use sibling HTTPS domains in production so the host-only session stays same-site.
const origin =
  import.meta.env.VITE_API_ORIGIN ||
  (location.hostname === 'localhost'
    ? 'http://localhost:3002'
    : location.origin)

export function apiFetch(path: `/api/${string}`, options?: RequestInit) {
  return fetch(new URL(path, origin), { ...options, credentials: 'include' })
}

export function googleStream() {
  return new EventSource(new URL('/api/google/stream', origin), {
    withCredentials: true,
  })
}
