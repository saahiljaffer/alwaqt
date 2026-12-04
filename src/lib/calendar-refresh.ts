const refreshInterval = 5 * 60 * 1000
const returnRefreshDelay = 30 * 1000

export function watchCalendarRefresh(refresh: () => void) {
  let lastRefresh = Date.now()

  function refreshWhenVisible(force = false) {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return
    const now = Date.now()
    if (!force && now - lastRefresh < returnRefreshDelay) return
    lastRefresh = now
    refresh()
  }

  const onReturn = () => refreshWhenVisible()
  const onReconnect = () => refreshWhenVisible(true)
  const timer = window.setInterval(onReturn, refreshInterval)
  document.addEventListener('visibilitychange', onReturn)
  window.addEventListener('focus', onReturn)
  window.addEventListener('online', onReconnect)

  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onReturn)
    window.removeEventListener('focus', onReturn)
    window.removeEventListener('online', onReconnect)
  }
}
