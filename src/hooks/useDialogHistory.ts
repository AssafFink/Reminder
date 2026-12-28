import { useEffect, useRef, useState } from 'react'

const isDialogEntry = () => Boolean((history.state as { dialog?: boolean } | null)?.dialog)

/**
 * Holds the single open dialog and gives it one history entry, so the device's back
 * button closes the dialog rather than the app. Every close goes through popstate.
 */
export function useDialogHistory<T>() {
  const [dialog, setDialog] = useState<T | null>(null)
  const isOpen = useRef(false)
  // Guards against a second history.back(), which would leave the app.
  const isGoingBack = useRef(false)

  function goBack() {
    if (isGoingBack.current) return
    isGoingBack.current = true
    history.back()
  }

  useEffect(() => {
    // An entry without its dialog remains after a reload, or after going forward.
    const leaveStaleEntry = () => {
      if (!isOpen.current && isDialogEntry()) goBack()
    }
    const onPopState = () => {
      isGoingBack.current = false
      isOpen.current = false
      setDialog(null)
      leaveStaleEntry()
    }
    window.addEventListener('popstate', onPopState)
    leaveStaleEntry()
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function open(next: T) {
    if (isOpen.current || isGoingBack.current) return
    isOpen.current = true
    history.pushState({ dialog: true }, '')
    setDialog(next)
  }

  function requestClose() {
    if (isOpen.current) goBack()
  }

  return { dialog, open, requestClose }
}
