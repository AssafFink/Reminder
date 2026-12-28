import { useEffect, useRef, useState } from 'react'
import { reloadPage } from '../pwa/page'
import { watchForUpdate } from '../pwa/serviceWorker'

/** Offers a new version, and reloads into it only while no dialog is open. */
export function useAppUpdate(isBusy: boolean) {
  const [isReady, setIsReady] = useState(false)
  const [isActivated, setIsActivated] = useState(false)
  const watcher = useRef<ReturnType<typeof watchForUpdate> | null>(null)

  useEffect(() => {
    const current = (watcher.current = watchForUpdate(() => setIsReady(true)))
    return () => current.stop()
  }, [])

  useEffect(() => {
    if (isActivated && !isBusy) reloadPage()
  }, [isActivated, isBusy])

  return { isReady, apply: () => watcher.current?.activate(() => setIsActivated(true)) }
}
