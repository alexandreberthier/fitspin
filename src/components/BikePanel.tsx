import { useId } from 'react'
import { describeBikeProfile, type BikeProfile } from '../settings'
import { BikeProfileForm } from './BikeProfileForm'

interface Props {
  profile: BikeProfile
  onChange: (profile: BikeProfile) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  /** Why the details matter, shown above the form. */
  hint?: string
  id?: string
  className?: string
}

/** "Dein Rad" as one line (summary + button); the short form opens on demand. */
export function BikePanel({ profile, onChange, open, onOpenChange, title = 'Dein Rad', hint, id, className = '' }: Props) {
  const bodyId = useId()
  const summary = describeBikeProfile(profile)
  return (
    <section id={id} className={`scroll-mt-24 rounded-[2rem] bg-white/70 p-5 sm:p-6 print:hidden ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
          <p className="text-sm text-ink-soft">{summary ?? 'Noch nicht angegeben'}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => onOpenChange(!open)}
          className="btn btn-secondary h-10 px-5 text-sm"
        >
          {open ? 'Fertig' : summary ? 'Ändern' : 'Angeben'}
        </button>
      </div>
      {open && (
        <div id={bodyId} className="mt-5">
          {hint && <p className="mb-5 text-sm text-ink-soft">{hint}</p>}
          <BikeProfileForm compact value={profile} onChange={onChange} />
        </div>
      )}
    </section>
  )
}
