import { href } from '../router'
import { LogoMark } from './icons'

interface Props {
  /** Show the "Analyse starten" button (hidden inside the analysis flow). */
  showCta?: boolean
}

export function SiteHeader({ showCta = true }: Props) {
  return (
    <header className="sticky top-0 z-20 bg-cream/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <a href={href('home')} className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <LogoMark className="h-7 w-7 text-coral" strokeWidth={2} />
          Bike-Fitting
        </a>
        {showCta && (
          <a href={href('analyse')} className="btn btn-primary h-10 px-5 text-sm">
            Analyse starten
          </a>
        )}
      </div>
    </header>
  )
}
