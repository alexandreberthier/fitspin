// FitSpin logo: mark "Kurbel" (spinning crank) + wordmark. Colours come from the
// design tokens (index.css); public/favicon.svg contains the same mark.

interface MarkProps {
  className?: string
  /** Light strokes for dark backgrounds. */
  inverted?: boolean
}

/** Square logo mark (32×32 grid): ring with a gap, crank arm and pedal. */
export function LogoMark({ className, inverted = false }: MarkProps) {
  const ink = inverted ? 'var(--color-cream)' : 'var(--color-ink)'
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M19.76 5.66A11 11 0 1 1 8.93 7.57"
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth={3.4}
        strokeLinecap="round"
      />
      <path d="M16 16 8.93 7.57" stroke={ink} strokeWidth={3} strokeLinecap="round" />
      <circle cx={8.93} cy={7.57} r={3.1} fill={ink} />
      <circle cx={16} cy={16} r={2.6} fill="var(--color-brand)" stroke={ink} strokeWidth={1.6} />
    </svg>
  )
}

interface LogoProps extends MarkProps {
  /** Show the word "FitSpin" next to the mark. */
  wordmark?: boolean
}

/** Mark + "FitSpin" wordmark. */
export function Logo({ className = 'h-8', wordmark = true, inverted = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark inverted={inverted} className="h-full w-auto" />
      {wordmark && (
        <span className="font-display text-[1.35em] leading-none font-extrabold tracking-tight">
          <span className={inverted ? 'text-cream' : 'text-ink'}>Fit</span>
          <span className={inverted ? 'text-brand' : 'text-brand-strong'}>Spin</span>
        </span>
      )}
    </span>
  )
}
