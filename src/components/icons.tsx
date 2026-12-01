// Simple line icons (24×24, 1.5 px stroke) – drawn by hand to avoid an icon library.
import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

/** Logo mark: a joint angle inside a wheel. */
export function LogoMark(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M7.5 16 12 8.5 16.5 16" />
      <circle cx="12" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
    </Icon>
  )
}

/** Phone on a tripod. */
export function IconSetup(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="8" y="2.5" width="8" height="12" rx="1.5" />
      <path d="M12 14.5v3M12 17.5 7 21.5M12 17.5l5 4M12 17.5v4" />
    </Icon>
  )
}

/** Record button. */
export function IconRecord(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="6" width="13" height="12" rx="2" />
      <path d="m15.5 10 6-3v10l-6-3" />
      <circle cx="9" cy="12" r="2" fill="currentColor" stroke="none" />
    </Icon>
  )
}

/** Chart with a check mark. */
export function IconResult(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 3.5v17h17" />
      <path d="m7 15 3.5-4 3 2.5L19 7" />
    </Icon>
  )
}

/** Arrow out of a tray. */
export function IconUpload(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15.5v-12M7 8l5-5 5 5" />
      <path d="M4 14.5v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </Icon>
  )
}

/** Two arrows in a circle (switch camera). */
export function IconSwitch(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 10a8 8 0 0 1 14.3-4.3L20 7.5M20 3.5v4h-4" />
      <path d="M20 14a8 8 0 0 1-14.3 4.3L4 16.5M4 20.5v-4h4" />
    </Icon>
  )
}

export function IconClose(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Icon>
  )
}

export function IconLock(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </Icon>
  )
}

export function IconCheck(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  )
}

export function IconArrowRight(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 12h15M13.5 6l6 6-6 6" />
    </Icon>
  )
}

export function IconArrowLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19.5 12h-15M10.5 6l-6 6 6 6" />
    </Icon>
  )
}

export function IconInfo(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v6M12 7.5v.01" />
    </Icon>
  )
}
