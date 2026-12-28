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
