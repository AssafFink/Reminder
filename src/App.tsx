import { useEffect, useRef } from 'react'
import { AddReminderDialog } from './components/AddReminderDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { DueReminderDialog } from './components/DueReminderDialog'
import { HomeScreen } from './components/HomeScreen'
import { useDialogHistory } from './hooks/useDialogHistory'
import { useReminders } from './hooks/useReminders'

type OpenDialog = { type: 'add' } | { type: 'delete'; id: string } | { type: 'reset' }

export function App() {
  const { state, due, create, remove, reset, acknowledge } = useReminders()
  const { dialog, open, requestClose } = useDialogHistory<OpenDialog>(due !== null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  function openFrom(opener: HTMLElement, next: OpenDialog) {
    openerRef.current = opener
    open(next)
  }

  // Acknowledging the reminder deletes it, so there is nothing left to ask underneath.
  const isDeletingDue = dialog?.type === 'delete' && dialog.id === due?.reminder.id
  useEffect(() => {
    if (isDeletingDue) requestClose()
  })

  // Safari does not focus a tapped button, so the opener is remembered explicitly.
  const isAnyOpen = dialog !== null || due !== null
  const wasAnyOpen = useRef(false)
  useEffect(() => {
    if (wasAnyOpen.current && !isAnyOpen) {
      const opener = openerRef.current
      openerRef.current = null
      const target = opener?.isConnected ? opener : addButtonRef.current
      target?.focus()
    }
    wasAnyOpen.current = isAnyOpen
  }, [isAnyOpen])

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
        <AddReminderDialog
          onSave={create}
          suspended={due !== null}
          onRequestClose={requestClose}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="מחיקת תזכורת"
          message="האם למחוק את התזכורת?"
          confirmLabel="מחיקה"
          onConfirm={() => remove(dialog.id)}
          suspended={due !== null}
          onRequestClose={requestClose}
        />
      )}
      {dialog?.type === 'reset' && (
        <ConfirmDialog
          title="איפוס התזכורות"
          message="כל התזכורות יימחקו ולא ניתן יהיה לשחזר אותן. להמשיך?"
          confirmLabel="איפוס"
          onConfirm={reset}
          suspended={due !== null}
          onRequestClose={requestClose}
        />
      )}
      {/* Last, so that a dialog underneath is hidden before this one opens. */}
      {due && (
        <DueReminderDialog
          key={due.reminder.id}
          {...due}
          onAcknowledge={() => acknowledge(due.reminder.id)}
        />
      )}
    </>
  )
}
