import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from './App'

describe('home screen', () => {
  beforeEach(() => {
    render(<App />)
  })

  it('shows the main heading', () => {
    expect(screen.getByRole('heading', { level: 1, name: 'התזכורות שלי' })).toBeInTheDocument()
  })

  it('shows the add button as the only button', () => {
    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'הוספת תזכורת' }),
    ])
  })

  it('shows the empty state without sample reminders', () => {
    expect(screen.getByText('אין לך תזכורות כרגע')).toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('has no navigation or links', () => {
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })
})
