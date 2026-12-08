import type { Finding } from '../lib/analysis'
import { formatDegrees } from '../lib/format'
import { findingStatus } from '../lib/status'
import { RangeBar } from './RangeBar'

interface Props {
  /** Rated back angle (only triathlon / time trial and MTB have a reference). */
  back: Finding
  aero: boolean
}

/** Small drawing of the measured back angle (line against the horizontal). */
function BackAngleSketch({ angle }: { angle: number }) {
  const rad = (angle * Math.PI) / 180
  const x = 20 + Math.cos(rad) * 70
  const y = 80 - Math.sin(rad) * 70
  const arcX = 20 + Math.cos(rad) * 30
  const arcY = 80 - Math.sin(rad) * 30
  return (
    <svg viewBox="0 0 100 90" className="h-24 w-28 shrink-0" aria-hidden="true">
      <path d="M8 80h88" stroke="var(--color-line)" strokeWidth={3} strokeLinecap="round" />
      <path d={`M50 80A30 30 0 0 0 ${arcX} ${arcY}`} fill="none" stroke="var(--color-brand)" strokeWidth={3} />
      <path d={`M20 80L${x} ${y}`} stroke="var(--color-ink)" strokeWidth={5} strokeLinecap="round" />
      <circle cx={20} cy={80} r={6} fill="var(--color-brand)" stroke="var(--color-ink)" strokeWidth={2} />
      <circle cx={x} cy={y} r={6} fill="var(--color-brand)" stroke="var(--color-ink)" strokeWidth={2} />
    </svg>
  )
}

/**
 * Rated back angle with a sketch. Reach and drop (no reference) are only listed under
 * "Alle Messwerte", so the main report shows rated values only.
 */
export function BackSection({ back, aero }: Props) {
  if (!back.metric || !back.rating) return null
  const status = findingStatus(back.rating, back.borderline, back.optional)
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {aero ? 'Aero-Position' : 'Rückenhaltung'}
      </h2>
      <div className="rounded-[2rem] bg-white/80 p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-display text-xl font-bold tracking-tight">{back.title}</h3>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
          >
            <span aria-hidden="true">{status.icon}</span>
            {status.label}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <BackAngleSketch angle={back.metric.median} />
          <div>
            <p className="font-display text-5xl leading-none font-bold tabular-nums">
              {formatDegrees(back.metric.median)}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {aero ? 'zur Waagerechten · flacher = aerodynamischer' : 'zur Waagerechten · 0° = waagerecht, 90° = aufrecht'}
            </p>
          </div>
        </div>
        {back.range && <RangeBar value={back.metric.median} spread={back.metric.sd} range={back.range} />}
        <p className="mt-3">{back.text}</p>
        {back.source && <p className="mt-2 text-xs text-ink-soft">Quelle: {back.source}</p>}
        <p className="mt-2 text-sm text-ink-soft">
          {aero && 'Den echten Luftwiderstand kann die App von der Seite nicht messen – der Rückenwinkel ist nur ein grober Anzeiger. '}
          Der Winkel stimmt nur, wenn die Kamera gerade stand (Wasserwaage).
        </p>
      </div>
    </section>
  )
}
