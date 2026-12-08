import type { Finding } from '../lib/analysis'
import { formatMetric } from '../lib/format'
import type { BikeType } from '../settings'
import { EditBikeButton } from './EditBikeButton'

interface Props {
  /** Values without a rating (information only or not measurable). */
  findings: Finding[]
  bikeType: BikeType | null
  onEditBike?: () => void
}

/** Values that are not rated for this bike, compact in one list instead of one card each. */
export function InfoValues({ findings, bikeType, onEditBike }: Props) {
  if (findings.length === 0) return null
  return (
    <div className="rounded-[2rem] bg-white/80 p-6">
      <h3 className="font-display text-xl font-bold tracking-tight">Nur zur Info</h3>
      <p className="mt-1 text-sm text-ink-soft">
        {bikeType === null
          ? 'Ob diese Werte bewertet werden, hängt von deinem Rad ab.'
          : 'Für dein Rad gibt es hierfür keinen belegten Richtwert.'}{' '}
        Gut zum Vergleichen zwischen Messungen.{' '}
        {bikeType === null && <EditBikeButton onClick={onEditBike}>Rad angeben</EditBikeButton>}
      </p>
      <dl className="mt-3 divide-y divide-line">
        {findings.map((f) => (
          <div key={f.id} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="min-w-0">
              <span className="font-semibold">{f.title}</span>
              {f.id === 'elbow' && <span className="block text-xs text-ink-soft">180° = gestreckter Arm</span>}
              {f.target !== undefined && (
                <span className="block text-xs text-ink-soft">
                  Orientierung: ca. {f.target}°, ohne Toleranzbereich{f.source ? ` · Quelle: ${f.source}` : ''}
                </span>
              )}
            </dt>
            <dd className="shrink-0 text-right font-display font-bold tabular-nums">
              {f.metric ? formatMetric(f.metric) : 'nicht messbar'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
