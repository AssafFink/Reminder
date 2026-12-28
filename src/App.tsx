import { useEffect, useRef } from 'react'
import { AddReminderDialog } from './components/AddReminderDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { HomeScreen } from './components/HomeScreen'
import { useDialogHistory } from './hooks/useDialogHistory'
import { useReminders } from './hooks/useReminders'

type OpenDialog = { type: 'add' } | { type: 'delete'; id: string } | { type: 'reset' }

export function App() {
  const { state, create, remove, reset } = useReminders()
  const { dialog, open, requestClose } = useDialogHistory<OpenDialog>()
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  function openFrom(opener: HTMLElement, next: OpenDialog) {
    openerRef.current = opener
    open(next)
  }

  // Safari does not focus a tapped button, so the opener is remembered explicitly.
  useEffect(() => {
    if (dialog || !openerRef.current) return
    const opener = openerRef.current
    openerRef.current = null
    const target = opener.isConnected ? opener : addButtonRef.current
    target?.focus()
  }, [dialog])

  return (
    <>
      <HomeScreen
        state={state}
        addButtonRef={addButtonRef}
        onAdd={(opener) => openFrom(opener, { type: 'add' })}
        onDelete={(id, opener) => openFrom(opener, { type: 'delete', id })}
        onReset={(opener) => openFrom(opener, { type: 'reset' })}
      />
      {dialog?.type === 'add' && (
        <AddReminderDialog onSave={create} onRequestClose={requestClose} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="מחיקת תזכורת"
          message="האם למחוק את התזכורת?"
          confirmLabel="מחיקה"
          onConfirm={() => remove(dialog.id)}
          onRequestClose={requestClose}
        />
      )}
      {dialog?.type === 'reset' && (
        <ConfirmDialog
          title="איפוס התזכורות"
          message="כל התזכורות יימחקו ולא ניתן יהיה לשחזר אותן. להמשיך?"
          confirmLabel="איפוס"
          onConfirm={reset}
          onRequestClose={requestClose}
        />
      )}
    </>
  )
}
