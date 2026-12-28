import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const isDialogEntry = () => Boolean((history.state as { dialog?: boolean } | null)?.dialog)

/**
 * Holds the single open dialog and gives it one history entry, so the device's back
 * button closes the dialog rather than the app. Every close goes through popstate.
 * While the dialog is covered by a due reminder, the back button leaves it as it is.
 */
export function useDialogHistory<T>(isCovered: boolean) {
  const [dialog, setDialog] = useState<T | null>(null)
  const isOpen = useRef(false)
  // Guards against a second history.back(), which would leave the app.
  const isGoingBack = useRef(false)

  const covered = useRef(isCovered)
  useLayoutEffect(() => {
    covered.current = isCovered
  }, [isCovered])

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
      if (covered.current && isOpen.current && !isGoingBack.current) {
        history.pushState({ dialog: true }, '')
        return
      }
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
