import type { ReactNode } from 'react'
import { href, type Route } from '../router'
import { IconArrowLeft, IconCheck } from './icons'
import { SiteHeader } from './SiteHeader'

const STEPS = ['Aufnahme wählen', 'Aufnehmen', 'Auswerten', 'Ergebnis']

interface Props {
  /** Current step, 0-based (see STEPS). */
  step: number
  /** Where the back link leads; omitted = no back link. */
  back?: { route: Route; label: string }
  children: ReactNode
}

/** Page frame for the analysis flow: header, step indicator, back link. */
export function FlowLayout({ step, back, children }: Props) {
  return (
    <>
      <SiteHeader showCta={false} />
      {/* Same width as the header and the landing page; pages use the room for columns on large screens. */}
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 pt-2 pb-16 print:max-w-none print:p-0">
        <ol className="flex items-center gap-2 print:hidden" aria-label="Fortschritt">
          {STEPS.map((label, i) => {
            const done = i < step
            const current = i === step
            return (
              <li key={label} className="flex min-w-0 flex-1 items-center gap-2" aria-current={current ? 'step' : undefined}>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    done ? 'bg-deep text-cream' : current ? 'bg-brand text-on-brand' : 'bg-line text-ink-soft'
                  }`}
                >
                  {done ? <IconCheck className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className={`hidden truncate text-sm sm:inline ${current ? 'font-semibold' : 'text-ink-soft'}`}>
                  {label}
                </span>
                {i < STEPS.length - 1 && <span className="h-px min-w-3 flex-1 bg-line" aria-hidden="true" />}
              </li>
            )
          })}
        </ol>
        {/* On small screens the labels are hidden; show the current step as text instead. */}
        <p className="-mt-3 text-sm text-ink-soft sm:hidden print:hidden">
          Schritt {step + 1} von {STEPS.length} · <span className="font-semibold text-ink">{STEPS[step]}</span>
        </p>
        {back && (
          <a
            href={href(back.route)}
            className="-mb-2 flex w-fit items-center gap-1 text-sm text-ink-soft hover:text-ink print:hidden"
          >
            <IconArrowLeft className="h-4 w-4" />
            {back.label}
          </a>
        )}
        {children}
      </main>
    </>
  )
}
