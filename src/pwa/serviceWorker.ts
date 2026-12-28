/** Follows a worker until it is active, or until a newer one has replaced it. */
function whenSettled(worker: ServiceWorker, onSettled: () => void) {
  const isSettled = () => worker.state === 'activated' || worker.state === 'redundant'
  if (isSettled()) {
    onSettled()
    return
  }
  const onStateChange = () => {
    if (!isSettled()) return
    worker.removeEventListener('statechange', onStateChange)
    onSettled()
  }
  worker.addEventListener('statechange', onStateChange)
}

/**
 * Registers the service worker and reports when a new version is waiting for approval.
 * Every failure is silent: the app works without the worker, only not offline.
 */
export function watchForUpdate(onReady: () => void) {
  const listeners = new AbortController()
  const { signal } = listeners
  let registration: ServiceWorkerRegistration | undefined

  function reportWaiting() {
    // Without an active worker this is the first installation, not an update.
    if (registration?.waiting && registration.active) onReady()
  }

  function trackInstalling() {
    registration?.installing?.addEventListener('statechange', reportWaiting, { signal })
  }

  async function start() {
    // The worker exists only in a production build.
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const base = import.meta.env.BASE_URL
    try {
      registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
    } catch {
      return
    }
    if (signal.aborted) return
    registration.addEventListener('updatefound', trackInstalling, { signal })
    trackInstalling()
    reportWaiting()
    // An installed app may stay in the background for days without being loaded again.
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'visible') registration?.update().catch(() => {})
      },
      { signal },
    )
  }
  void start()

  return {
    /** Activates the waiting version. Another window may already have done so. */
    activate(onActivated: () => void) {
      const waiting = registration?.waiting
      if (!waiting) {
        onActivated()
        return
      }
      whenSettled(waiting, onActivated)
      waiting.postMessage({ type: 'SKIP_WAITING' })
    },
    stop: () => listeners.abort(),
  }
}
