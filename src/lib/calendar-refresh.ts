const returnRefreshDelay = 30 * 1000

export function watchCalendarRefresh(
  refresh: () => void,
  { refreshOnReturn = false } = {},
) {
  let lastRefresh = Date.now()

  function refreshWhenVisible(force = false) {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return
    const now = Date.now()
    if (!force && now - lastRefresh < returnRefreshDelay) return
    lastRefresh = now
    refresh()
  }

  // A tab switch often fires both visibilitychange and focus.
  let returnTimer: number | undefined
  function onReturn() {
    window.clearTimeout(returnTimer)
    returnTimer = window.setTimeout(
      () => refreshWhenVisible(refreshOnReturn),
      150,
    )
  }
  const onReconnect = () => refreshWhenVisible(true)
  document.addEventListener('visibilitychange', onReturn)
  window.addEventListener('focus', onReturn)
  window.addEventListener('online', onReconnect)

  return () => {
    window.clearTimeout(returnTimer)
    document.removeEventListener('visibilitychange', onReturn)
    window.removeEventListener('focus', onReturn)
    window.removeEventListener('online', onReconnect)
  }
}
