import { connectIOS, disconnectIOS, isIOS, googleAvailable } from './ios-google'
import { apiFetch, googleStream } from '@/lib/api'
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
  type CalendarEvent,
  type CalendarSnapshot,
  type GoogleAccount,
} from './google-calendar'

const headers = {
  'X-Requested-With': 'XMLHttpRequest',
  'Content-Type': 'application/json',
}
type Token = { value: string; expiresAt: number }
type Session = { account: GoogleAccount; token: Token }

async function restore(
  signal: AbortSignal,
): Promise<Partial<Session> & { enabled: boolean }> {
  const response = await apiFetch('/api/google/session', {
    signal,
    cache: 'no-store',
  })
  if (!response.ok && response.status !== 401) throw new Error()
  return response.json()
}

export function useGoogleSession() {
  const [account, setAccount] = useState<GoogleAccount | null>(null)
  const [token, setToken] = useState<Token | null>(null)
  const [managed, setManaged] = useState(false)
  const [ready, setReady] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      const cached = await readCalendarCache<GoogleAccount>('account').catch(
        () => undefined,
      )
      if (signal.aborted) return
      if (cached) setAccount(cached)
      if (isIOS) {
        setReady(true)
        return
      }
      try {
        const restored = await restore(signal)
        if (signal.aborted) return
        setManaged(restored.enabled)
        if (restored.account && restored.token) {
          await rememberCalendarAccount(restored.account).catch(() => {})
          if (signal.aborted) return
          setAccount(restored.account)
          setToken(restored.token)
        }
      } catch {
        if (!signal.aborted) setError('Could not check the Google session.')
      } finally {
        if (!signal.aborted) setReady(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const timer = window.setTimeout(
      async () => {
        if (!managed) {
          setToken(null)
          return
        }
        const restored = await restore(controller.signal).catch(() => null)
        if (!controller.signal.aborted)
          setToken(
            restored?.account?.sub === account?.sub
              ? (restored?.token ?? null)
              : null,
          )
      },
      Math.max(0, token.expiresAt - Date.now() - (managed ? 60000 : 0)),
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [account, token, managed])

  function connect() {
    if (!googleAvailable || connecting || !ready) return
    if (isIOS) {
      setConnecting(true)
      setError('')
      void connectIOS(!!account)
        .then(async (session) => {
          await rememberCalendarAccount(session.account).catch(() => {})
          setAccount(session.account)
          setToken(session.token)
        })
        .catch((error) => {
          if (
            !['SIGN_IN_CANCELED', 'AUTHORIZATION_CANCELED'].includes(
              error?.code,
            )
          )
            setError(
              'Could not connect Google Calendar. Check calendar permissions.',
            )
        })
        .finally(() => setConnecting(false))
      return
    }
    const oauth = googleOAuth()
    if (!oauth || !googleClientId) return
    setConnecting(true)
    setError('')
    try {
      if (managed) {
        oauth
          .initCodeClient({
            client_id: googleClientId,
            scope: ['openid', 'email', ...calendarScopes].join(' '),
            ux_mode: 'popup',
            select_account: true,
            include_granted_scopes: false,
            callback: async ({ code }) => {
              try {
                if (!code) throw new Error()
                const response = await apiFetch('/api/google/session', {
                  method: 'POST',
                  headers,
                  body: JSON.stringify({ code }),
                })
                if (!response.ok) throw new Error()
                const session: Session = await response.json()
                await rememberCalendarAccount(session.account).catch(() => {})
                setAccount(session.account)
                setToken(session.token)
              } catch {
                setError(
                  'Could not enable Google background access. Check your Google permissions.',
                )
              } finally {
                setConnecting(false)
              }
            },
            error_callback: () => setConnecting(false),
          })
          .requestCode()
        return
      }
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
                setError('Allow calendar listing and event editing to connect.')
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
    if (isIOS) {
      setConnecting(true)
      try {
        await disconnectIOS()
      } catch {
        setError('Could not sign out of Google. Please retry.')
        return
      } finally {
        setConnecting(false)
      }
    } else if (managed) {
      setConnecting(true)
      try {
        const response = await apiFetch('/api/google/session', {
          method: 'DELETE',
          headers,
        })
        if (!response.ok) throw new Error()
      } catch {
        setError(
          'Could not disconnect Google. Reconnect to the internet and retry.',
        )
        return
      } finally {
        setConnecting(false)
      }
    }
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
    if (!isIOS && previousToken)
      googleOAuth()?.revoke(previousToken.value, () => {})
  }

  return {
    managed,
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

  const connected = !!token
  const push = session.managed && connected
  const [pushError, setPushError] = useState('')
  const [streamError, setStreamError] = useState('')
  const [reconcile, setReconcile] = useState(0)
  useEffect(() => {
    if (!connected || !account) return
    if (!push)
      return watchCalendarRefresh(() => setRefresh((count) => count + 1), {
        refreshOnReturn: true,
      })
    const source = googleStream()
    source.onmessage = () => setRefresh((count) => count + 1)
    source.onerror = () =>
      setStreamError('Live updates interrupted. Reconnecting…')
    source.onopen = () => setStreamError('')
    return () => source.close()
  }, [account, push, connected])

  useEffect(() => {
    if (!push || !account) return
    const controller = new AbortController()
    apiFetch('/api/google/events', {
      method: 'POST',
      headers,
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error()
        if (!controller.signal.aborted) {
          setPushError('')
          setRefresh((count) => count + 1)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setPushError('Could not activate live updates. Try Refresh.')
      })
    return () => controller.abort()
  }, [account, push, reconcile])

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
        const params = new URLSearchParams({ subject: account.sub, start, end })
        const mirror =
          push && !pushError
            ? await apiFetch(`/api/google/events?${params}`, {
                cache: 'no-store',
                signal,
              })
            : null
        const events: CalendarEvent[] = mirror?.ok
          ? await mirror.json()
          : await fetchCalendarEvents(token.value, start, end, signal)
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
  }, [
    account,
    end,
    key,
    range,
    refresh,
    start,
    token,
    setToken,
    push,
    pushError,
  ])

  const current = key && load?.key === key ? load : undefined
  return {
    account,
    connected: !!token,
    connecting,
    ready,
    error: error || current?.error || (push ? pushError || streamError : ''),
    snapshot: current?.snapshot,
    loading: current?.loading,
    connect,
    disconnect,
    refresh: () =>
      push ? setReconcile((n) => n + 1) : setRefresh((n) => n + 1),
  }
}
