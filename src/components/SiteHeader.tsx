import { href } from '../router'
import { Logo } from './Logo'

interface Props {
  /** Show the "Analyse starten" button (hidden inside the analysis flow). */
  showCta?: boolean
}

export function SiteHeader({ showCta = true }: Props) {
  return (
    <header className="sticky top-0 z-20 bg-cream/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <a href={href('home')} aria-label="FitSpin – zur Startseite">
          <Logo className="h-9 text-[18px]" />
        </a>
        {showCta && (
          <a href={href('start')} className="btn btn-primary h-10 px-5 text-sm">
            Analyse starten
          </a>
        )}
      </div>
    </header>
  )
}
