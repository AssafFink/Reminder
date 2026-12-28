import type { ReactNode } from 'react'

type IconProps = { size?: number }

// Shared outline style. Icons are decorative; the adjacent text carries the meaning.
function Icon({ size = 24, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function BellIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <path d="M12 4a6 6 0 0 0-6 6v4l-2 3.5h16L18 14v-4a6 6 0 0 0-6-6Z" />
      <path d="M12 4V2.5M10 20.5a2.2 2.2 0 0 0 4 0" />
    </Icon>
  )
}

export function PlusIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <path d="M12 4v16M4 12h16" />
    </Icon>
  )
}

export function TrashIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <path d="M4 6.5h16M9 6.5V4h6v2.5M6 6.5 7 20.5h10l1-14M10 10v7M14 10v7" />
    </Icon>
  )
}

export function CalendarIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <rect x="4" y="5" width="16" height="15.5" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </Icon>
  )
}

export function ClockIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3 2" />
    </Icon>
  )
}

export function ArrowRightIcon({ size }: IconProps) {
  return (
    <Icon size={size}>
      <path d="M4 12h16M14 6l6 6-6 6" />
    </Icon>
  )
}
