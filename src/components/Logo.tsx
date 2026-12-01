// FitSpin logo: mark + wordmark. Three mark variants for choosing; the app uses
// LOGO_VARIANT. Colours come from the design tokens (index.css).

export type LogoVariant = 'crank' | 'tile' | 'knee'

/** The variant used throughout the app (see also public/favicon.svg). */
export const LOGO_VARIANT: LogoVariant = 'crank'

interface MarkProps {
  variant?: LogoVariant
  className?: string
  /** Light strokes for dark backgrounds. */
  inverted?: boolean
}

/** Square logo mark (32×32 grid). */
export function LogoMark({ variant = LOGO_VARIANT, className, inverted = false }: MarkProps) {
  const ink = inverted ? 'var(--color-cream)' : 'var(--color-ink)'
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {variant === 'crank' && (
        <>
          {/* spinning crank: ring with a gap, crank arm and pedal */}
          <path
            d="M19.76 5.66A11 11 0 1 1 8.93 7.57"
            fill="none"
            stroke="var(--color-coral)"
            strokeWidth={3.4}
            strokeLinecap="round"
          />
          <path d="M16 16 8.93 7.57" stroke={ink} strokeWidth={3} strokeLinecap="round" />
          <circle cx={8.93} cy={7.57} r={3.1} fill={ink} />
          <circle cx={16} cy={16} r={2.6} fill="var(--color-coral)" stroke={ink} strokeWidth={1.6} />
        </>
      )}
      {variant === 'tile' && (
        <>
          {/* leg angle (hip – knee – ankle) on a coral tile */}
          <rect x={1} y={1} width={30} height={30} rx={9} fill="var(--color-coral)" />
          <path
            d="M9.5 8.5 19.5 17.5 14 25"
            fill="none"
            stroke={ink}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M15.5 14A5 5 0 0 0 16.6 21.4" fill="none" stroke="var(--color-cream)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={19.5} cy={17.5} r={2.6} fill="var(--color-cream)" stroke={ink} strokeWidth={1.6} />
        </>
      )}
      {variant === 'knee' && (
        <>
          {/* knee angle with measuring arc inside a filled circle */}
          <circle cx={16} cy={16} r={15} fill="var(--color-coral)" />
          <path
            d="M8 11.5 16.5 20 11 26"
            fill="none"
            stroke={ink}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12.6 16.2A5.2 5.2 0 0 0 13.7 22.8" fill="none" stroke="var(--color-cream)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={16.5} cy={20} r={2.4} fill="var(--color-cream)" stroke={ink} strokeWidth={1.5} />
          <circle cx={22.5} cy={9.5} r={2.2} fill={ink} />
        </>
      )}
    </svg>
  )
}

interface LogoProps extends MarkProps {
  /** Show the word "FitSpin" next to the mark. */
  wordmark?: boolean
}

/** Mark + "FitSpin" wordmark ("Fit" in ink, "Spin" in coral). */
export function Logo({ variant = LOGO_VARIANT, className = 'h-8', wordmark = true, inverted = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark variant={variant} inverted={inverted} className="h-full w-auto" />
      {wordmark && (
        <span className="font-display text-[1.35em] leading-none font-extrabold tracking-tight">
          <span className={inverted ? 'text-cream' : 'text-ink'}>Fit</span>
          <span className={inverted ? 'text-coral' : 'text-coral-dark'}>Spin</span>
        </span>
      )}
    </span>
  )
}
