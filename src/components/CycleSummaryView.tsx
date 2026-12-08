import { ANALYSIS, PLAUSIBILITY } from '../config'
import type { CycleSummary, Finding } from '../lib/analysis'
import { formatMetric } from '../lib/format'
import { findingStatus } from '../lib/status'
import { EditBikeButton } from './EditBikeButton'

/** Extra explanation for values whose meaning is not obvious. */
const HINTS: Partial<Record<Finding['id'], string>> = {
  back: 'zur Waagerechten: 0° = waagerecht, 90° = aufrecht',
  elbow: '180° = gestreckter Arm',
}

/** Measurement quality: revolutions, cadence, usable frames. */
export function QualityStats({ summary }: { summary: CycleSummary }) {
  const stats = [
    { label: 'Umdrehungen', value: String(summary.revolutions.length) },
    { label: 'Trittfrequenz', value: summary.cadenceRpm ? `${Math.round(summary.cadenceRpm)} U/min` : '–' },
    { label: 'Brauchbare Bilder', value: `${Math.round(summary.validFrameShare * 100)} %` },
  ]
  return (
    <dl className="grid grid-cols-3 gap-2">
      {stats.map(({ label, value }) => (
        <div key={label} className="rounded-2xl bg-white/80 p-4">
          <dt className="text-xs text-ink-soft">{label}</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums sm:text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Explains why there is no reliable result; null if all is fine. */
export function QualityProblem({ summary }: { summary: CycleSummary }) {
  switch (summary.problem) {
    case 'no-person':
      return (
        <>
          Im Video wurde keine Person sicher erkannt. Achte darauf, dass du seitlich und vollständig im Bild bist und
          das Licht gut ist.
        </>
      )
    case 'not-pedalling':
      return (
        <>
          Die Bewegung im Video sieht nicht nach gleichmäßigem Treten aus – z. B. wenn jemand neben dem Rad steht
          oder die Trittfrequenz stark schwankt. Nimm erneut auf und tritt dabei gleichmäßig im normalen Tempo.
        </>
      )
    case 'too-few':
      return (
        <>
          Es wurden nur {summary.revolutions.length} vollständige Kurbelumdrehungen sicher erkannt – für eine
          verlässliche Auswertung braucht es mindestens {ANALYSIS.minRevolutions}. Nimm länger auf und achte darauf,
          dass Hüfte, Knie und Knöchel durchgehend gut sichtbar sind.
        </>
      )
    default:
      return null
  }
}

/** Rounded to 5 mm – the estimate is not more precise. */
const roundMm = (px: number | null, mmPerPx: number | null) => (px !== null && mmPerPx ? Math.round((px * mmPerPx) / 5) * 5 : null)

interface AllValuesProps {
  summary: CycleSummary
  findings: Finding[]
  /** Scale from crank length or body height; null = no mm values. */
  mmPerPx: number | null
  onEditBike?: () => void
}

/** Every measured value in one table: median ± spread, rating or "nur Info", and unreliable values marked. */
export function AllValues({ summary, findings, mmPerPx, onEditBike }: AllValuesProps) {
  const reach = roundMm(summary.reachPx, mmPerPx)
  const drop = roundMm(summary.dropPx, mmPerPx)
  return (
    <div className="overflow-hidden rounded-2xl bg-white/80">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-soft">
          <tr>
            <th className="p-3 font-medium">Messwert</th>
            <th className="p-3 text-right font-medium">Median ± Streuung</th>
          </tr>
        </thead>
        <tbody>
          {findings.map((f) => {
            const unreliable = f.metric !== null && f.metric.sd > PLAUSIBILITY.unreliableSpreadDeg
            const status = f.rating ? findingStatus(f.rating, f.borderline, f.optional) : null
            return (
              <tr key={f.id} className="border-t border-line align-top">
                <td className="p-3">
                  <span className="font-semibold">{f.title}</span>
                  <span className="block text-xs text-ink-soft">
                    {f.range
                      ? `Richtwert ${f.reference}`
                      : f.target !== undefined
                        ? `Orientierung ${f.reference}, ohne Toleranzbereich`
                        : 'ohne Richtwert'}
                    {HINTS[f.id] ? ` · ${HINTS[f.id]}` : ''}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <span className="font-semibold whitespace-nowrap tabular-nums">
                    {f.metric ? formatMetric(f.metric) : 'nicht messbar'}
                  </span>
                  {unreliable ? (
                    <span className="mt-1 block text-xs font-semibold">schwankt stark – unsicher erkannt</span>
                  ) : (
                    status && (
                      <span className="mt-1 block text-xs text-ink-soft">
                        <span aria-hidden="true">{status.icon}</span> {status.label}
                      </span>
                    )
                  )}
                </td>
              </tr>
            )
          })}
          {[
            { label: 'Reach', hint: 'Hüfte bis Handgelenk, waagerecht', value: reach },
            { label: 'Überhöhung', hint: 'Hüfte zu Handgelenk, senkrecht', value: drop },
          ].map(({ label, hint, value }) => (
            <tr key={label} className="border-t border-line align-top">
              <td className="p-3">
                <span className="font-semibold">{label}</span>
                <span className="block text-xs text-ink-soft">{hint} · ohne Richtwert, zum Vergleichen</span>
              </td>
              <td className="p-3 text-right font-semibold whitespace-nowrap tabular-nums">
                {value !== null ? `≈ ${value} mm` : '–'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line p-3 text-xs text-ink-soft">
        Streuung = Standardabweichung über die Umdrehungen. Große Streuung heißt: unruhiges Treten oder unsichere
        Erkennung (z. B. Arme hinter dem Lenker verdeckt) – solche Werte besser nicht vergleichen. Werte ohne Richtwert
        eignen sich zum Vergleich zwischen Messungen mit gleicher Kameraposition.
        {!mmPerPx && (
          <>
            {' '}
            Reach und Überhöhung in Millimetern gibt es mit Kurbellänge oder Körpergröße.{' '}
            <EditBikeButton onClick={onEditBike}>Angeben</EditBikeButton>
          </>
        )}
      </p>
    </div>
  )
}
