import { ANALYSIS } from '../config'
import type { CycleSummary } from '../lib/analysis'
import { formatMetric } from '../lib/format'

const ROWS: { key: 'kneeAtBdc' | 'hipAtTdc' | 'ankleAtBdc' | 'shoulder'; label: string }[] = [
  { key: 'kneeAtBdc', label: 'Kniebeugung am unteren Totpunkt' },
  { key: 'hipAtTdc', label: 'Hüftwinkel am oberen Totpunkt' },
  { key: 'ankleAtBdc', label: 'Plantarflexion am unteren Totpunkt (Näherung)' },
  { key: 'shoulder', label: 'Schulterwinkel (Mittel je Umdrehung)' },
]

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

/** Explains why there is no result (no person / too few revolutions); null if all is fine. */
export function QualityProblem({ summary }: { summary: CycleSummary }) {
  if (summary.validFrameShare === 0) {
    return (
      <>
        Im Video wurde keine Person sicher erkannt. Achte darauf, dass du seitlich und vollständig im Bild bist und
        das Licht gut ist.
      </>
    )
  }
  if (!summary.enoughRevolutions) {
    return (
      <>
        Es wurden nur {summary.revolutions.length} vollständige Kurbelumdrehungen sicher erkannt – für eine
        verlässliche Auswertung braucht es mindestens {ANALYSIS.minRevolutions}. Nimm länger auf und achte darauf,
        dass Hüfte, Knie und Knöchel durchgehend gut sichtbar sind.
      </>
    )
  }
  return null
}

/** Median ± standard deviation over all detected revolutions. */
export function MetricsTable({ summary }: { summary: CycleSummary }) {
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
          {ROWS.map(({ key, label }) => (
            <tr key={key} className="border-t border-line">
              <td className="p-3">{label}</td>
              <td className="p-3 text-right font-semibold tabular-nums">{formatMetric(summary[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line p-3 text-xs text-ink-soft">
        Streuung = Standardabweichung über die Umdrehungen. Eine große Streuung deutet auf unruhiges Treten oder
        unsichere Erkennung hin.
      </p>
    </div>
  )
}
