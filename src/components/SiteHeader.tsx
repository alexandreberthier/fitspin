import { useState } from 'react'
import { href } from '../router'
import { savedMeasurementCount } from '../settings'
import { Logo } from './Logo'

interface Props {
  /** Show the "Analyse starten" button (hidden inside the analysis flow). */
  showCta?: boolean
}

export function SiteHeader({ showCta = true }: Props) {
  const [hasHistory] = useState(() => savedMeasurementCount() > 0)
  return (
    <header className="sticky top-0 z-20 bg-cream/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <a href={href('home')} aria-label="FitSpin – zur Startseite">
          <Logo className="h-9 text-[18px]" />
        </a>
        <nav className="flex items-center gap-2">
          {hasHistory && (
            <a href={href('history')} className="h-10 rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-white/70">
              Verlauf
            </a>
          )}
          {showCta && (
            <a href={href('start')} className="btn btn-primary h-10 px-5 text-sm whitespace-nowrap">
              <span className="sm:hidden">Start</span>
              <span className="hidden sm:inline">Analyse starten</span>
            </a>
          )}
        </nav>
      </div>
    </header>
  )
}
