import { measurementScale } from '../lib/adjust'
import type { CycleSummary, Finding } from '../lib/analysis'
import { formatDegrees } from '../lib/format'
import { findingStatus } from '../lib/status'
import type { BikeProfile } from '../settings'
import { EditBikeButton } from './EditBikeButton'
import { RangeBar } from './RangeBar'

interface Props {
  summary: CycleSummary
  back: Finding | undefined
  profile: BikeProfile
  /** Opens the bike details (crank length / body height). */
  onEditBike?: () => void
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

/** Back angle as aerodynamics indicator plus reach and drop for comparing measurements. */
export function AeroSection({ summary, back, profile, onEditBike }: Props) {
  const scale = measurementScale(summary, profile)?.mmPerPx ?? null
  const reach = scale && summary.reachPx !== null ? Math.round((summary.reachPx * scale) / 5) * 5 : null
  const drop = scale && summary.dropPx !== null ? Math.round((summary.dropPx * scale) / 5) * 5 : null
  const status = back?.rating ? findingStatus(back.rating, back.borderline) : null

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Aero &amp; Maße</h2>

      {back?.metric && (
        <div className="rounded-[2rem] bg-white/80 p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display text-xl font-bold tracking-tight">{back.title}</h3>
            {status && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
              >
                <span aria-hidden="true">{status.icon}</span>
                {status.label}
              </span>
            )}
          </div>
          <div className="mt-3 flex items-center gap-4">
            <BackAngleSketch angle={back.metric.median} />
            <div>
              <p className="font-display text-5xl leading-none font-bold tabular-nums">
                {formatDegrees(back.metric.median)}
              </p>
              <p className="mt-1 text-sm text-ink-soft">zur Waagerechten · flacher = aerodynamischer</p>
            </div>
          </div>
          {back.range && <RangeBar value={back.metric.median} spread={back.metric.sd} range={back.range} />}
          <p className="mt-3">{back.text}</p>
          {back.source && <p className="mt-2 text-xs text-ink-soft">Quelle: {back.source}</p>}
          <p className="mt-2 text-sm text-ink-soft">
            Den echten Luftwiderstand kann die App von der Seite nicht messen – der Rückenwinkel ist nur ein grober
            Anzeiger. Er stimmt nur, wenn die Kamera gerade stand (Wasserwaage).
          </p>
        </div>
      )}

      <div className="rounded-[2rem] bg-white/80 p-6">
        <h3 className="font-display text-xl font-bold tracking-tight">Maße zum Vergleichen</h3>
        {scale ? (
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-cream p-4">
              <dt className="text-xs text-ink-soft">Reach (Hüfte bis Hand, waagerecht)</dt>
              <dd className="mt-1 font-display text-xl font-bold whitespace-nowrap tabular-nums sm:text-2xl">{reach !== null ? `≈ ${reach} mm` : '–'}</dd>
            </div>
            <div className="rounded-2xl bg-cream p-4">
              <dt className="text-xs text-ink-soft">Überhöhung (Hüfte zu Hand, senkrecht)</dt>
              <dd className="mt-1 font-display text-xl font-bold whitespace-nowrap tabular-nums sm:text-2xl">{drop !== null ? `≈ ${drop} mm` : '–'}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-ink-soft">
            Mit deiner Kurbellänge (oder deiner Körpergröße) schätzt die App Reach und Überhöhung in Millimetern.{' '}
            <EditBikeButton onClick={onEditBike} />
          </p>
        )}
        <p className="mt-3 text-sm text-ink-soft">
          Näherungen aus dem Video (gemessen an Hüfte und Handgelenk, nicht am Rahmen). Gut geeignet, um Messungen vor
          und nach einer Änderung zu vergleichen – ohne Bewertung, weil die passenden Maße sehr individuell sind.
        </p>
      </div>
    </section>
  )
}
