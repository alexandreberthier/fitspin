import { href } from '../router'
import { LogoMark } from './icons'

interface Props {
  /** Show the "Analyse starten" button (hidden inside the analysis flow). */
  showCta?: boolean
}

export function SiteHeader({ showCta = true }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-100 bg-white/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <a href={href('home')} className="flex items-center gap-2 font-semibold tracking-tight">
          <LogoMark className="h-6 w-6 text-accent" />
          Bike-Fitting
        </a>
        {showCta && (
          <a href={href('analyse')} className="btn btn-primary h-10 px-5">
            Analyse starten
          </a>
        )}
      </div>
    </header>
  )
}
