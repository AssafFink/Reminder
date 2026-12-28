import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// The build test runs without a DOM.
const hasDom = typeof window !== 'undefined'

// jsdom does not implement modal dialogs.
if (hasDom) {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

afterEach(() => {
  if (hasDom) cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (!hasDom) return
  localStorage.clear()
  history.replaceState(null, '')
})
