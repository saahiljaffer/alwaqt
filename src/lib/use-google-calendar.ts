import { useEffect, useState } from 'react'
import { watchCalendarRefresh } from './calendar-refresh'
import {
  calendarScopes,
  fetchCalendarEvents,
  fetchGoogleAccount,
  googleClientId,
  googleOAuth,
  GoogleRequestError,
  readCalendarCache,
  readCalendarSnapshot,
  rememberCalendarAccount,
  saveCalendarSnapshot,
  type CalendarSnapshot,
  type GoogleAccount,
} from './google-calendar'

export function useGoogleSession() {
  const [account, setAccount] = useState<GoogleAccount | null>(null)
  const [token, setToken] = useState<{
    value: string
    expiresAt: number
  } | null>(null)
  const [ready, setReady] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    readCalendarCache<GoogleAccount>('account')
      .then((cached) => {
        if (active && cached) setAccount(cached)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!token) return
    const timer = window.setTimeout(
      () => setToken(null),
      Math.max(0, token.expiresAt - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [token])

  function connect() {
    const oauth = googleOAuth()
    if (!oauth || !googleClientId || connecting || !ready) return
    setConnecting(true)
    setError('')
    try {
      oauth
        .initTokenClient({
          client_id: googleClientId,
          scope: ['openid', 'email', ...calendarScopes].join(' '),
          include_granted_scopes: false,
          callback: async (response) => {
            try {
              const value = response.access_token
              const grantedScopes = response.scope?.split(' ') ?? []
              if (
                !value ||
                !calendarScopes.every((scope) => grantedScopes.includes(scope))
              ) {
                setError('Allow calendar access to show your events.')
                return
              }
              const connected = await fetchGoogleAccount(value)
              await rememberCalendarAccount(connected).catch(() => {})
              setAccount(connected)
              setToken({
                value,
                expiresAt: Date.now() + Number(response.expires_in) * 1000,
              })
            } catch {
              setError('Could not connect Google Calendar.')
            } finally {
              setConnecting(false)
            }
          },
          error_callback: ({ type }) => {
            if (type !== 'popup_closed')
              setError('Could not open Google sign-in.')
            setConnecting(false)
          },
        })
        .requestAccessToken({ prompt: 'select_account' })
    } catch {
      setError('Could not open Google sign-in.')
      setConnecting(false)
    }
  }

  async function disconnect() {
    const previousToken = token
    setAccount(null)
    setToken(null)
    setError('')
    setReady(false)
    try {
      await rememberCalendarAccount(null)
    } catch {
      setError(
        'Could not clear saved events. Clear this site’s browser data to remove them.',
      )
    } finally {
      setReady(true)
    }
    if (previousToken) googleOAuth()?.revoke(previousToken.value, () => {})
  }

  return {
    account,
    token,
    setToken,
    connecting,
    ready,
    error,
    connect,
    disconnect,
  }
}

export function useGoogleCalendar(
  start: string,
  end: string,
  session: ReturnType<typeof useGoogleSession>,
) {
  const {
    account,
    token,
    setToken,
    error,
    ready,
    connecting,
    connect,
    disconnect,
  } = session
  const [load, setLoad] = useState<{
    key: string
    snapshot?: CalendarSnapshot
    error?: string
    loading?: boolean
  }>()
  const [refresh, setRefresh] = useState(0)
  const range = `${start}/${end}`
  const key = account ? `${account.sub}/${range}` : ''

  useEffect(() => {
    if (!token) return
    return watchCalendarRefresh(() => {
      if (Date.now() >= token.expiresAt) {
        setToken(null)
      } else {
        setRefresh((count) => count + 1)
      }
    }, { refreshOnReturn: true })
  }, [token, setToken])

  useEffect(() => {
    if (!account) return
    const controller = new AbortController()
    const { signal } = controller

    async function loadEvents(account: GoogleAccount) {
      setLoad((previous) => ({
        key,
        snapshot: previous?.key === key ? previous.snapshot : undefined,
        loading: !!token,
      }))
      const cached = await readCalendarSnapshot(account, start, end).catch(
        () => undefined,
      )
      if (signal.aborted) return
      if (cached) {
        setLoad((previous) =>
          previous?.key === key && previous.snapshot
            ? previous
            : { key, snapshot: cached, loading: !!token },
        )
      }
      if (!token) return

      try {
        const events = await fetchCalendarEvents(
          token.value,
          start,
          end,
          signal,
        )
        if (signal.aborted) return
        const snapshot = { events, syncedAt: Date.now() }
        setLoad({ key, snapshot })
        await saveCalendarSnapshot(account, range, snapshot).catch(() => {})
      } catch (error) {
        if (signal.aborted) return
        if (error instanceof GoogleRequestError && error.status === 401) {
          setToken(null)
        } else {
          setLoad((previous) => ({
            key,
            snapshot: previous?.snapshot,
            error: 'Could not refresh Google Calendar.',
          }))
        }
      }
    }

    void loadEvents(account)
    return () => controller.abort()
  }, [account, end, key, range, refresh, start, token, setToken])

  const current = key && load?.key === key ? load : undefined
  return {
    account,
    connected: !!token,
    connecting,
    ready,
    error: error || current?.error,
    snapshot: current?.snapshot,
    loading: current?.loading,
    connect,
    disconnect,
    refresh: () => setRefresh((count) => count + 1),
  }
}
