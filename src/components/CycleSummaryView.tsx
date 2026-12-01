import { ANALYSIS } from '../config'
import type { CycleSummary } from '../lib/analysis'
import { formatMetric } from '../lib/format'

interface Props {
  summary: CycleSummary
}

const ROWS: { key: 'kneeAtBdc' | 'hipAtTdc' | 'ankleAtBdc' | 'shoulder'; label: string }[] = [
  { key: 'kneeAtBdc', label: 'Kniebeugung am unteren Totpunkt' },
  { key: 'hipAtTdc', label: 'Hüftwinkel am oberen Totpunkt' },
  { key: 'ankleAtBdc', label: 'Plantarflexion am unteren Totpunkt (Näherung)' },
  { key: 'shoulder', label: 'Schulterwinkel (Mittel je Umdrehung)' },
]

/** Median ± standard deviation over all detected revolutions. */
export function CycleSummaryView({ summary }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-lg bg-white p-3 shadow-sm">
          <dt className="text-xs text-slate-500">Erkannte Umdrehungen</dt>
          <dd className="text-xl font-semibold">{summary.revolutions.length}</dd>
        </div>
        <div className="rounded-lg bg-white p-3 shadow-sm">
          <dt className="text-xs text-slate-500">Trittfrequenz</dt>
          <dd className="text-xl font-semibold">
            {summary.cadenceRpm ? `${Math.round(summary.cadenceRpm)} U/min` : '–'}
          </dd>
        </div>
        <div className="rounded-lg bg-white p-3 shadow-sm">
          <dt className="text-xs text-slate-500">Brauchbare Frames</dt>
          <dd className="text-xl font-semibold">{Math.round(summary.validFrameShare * 100)} %</dd>
        </div>
      </dl>

      {summary.validFrameShare === 0 && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Im Video wurde keine Person sicher erkannt. Achte darauf, dass du seitlich und vollständig im Bild bist
          und das Licht gut ist – siehe „So filmst du richtig“ auf der Startseite.
        </p>
      )}

      {summary.validFrameShare > 0 && !summary.enoughRevolutions && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          Es wurden nur {summary.revolutions.length} vollständige Kurbelumdrehungen sicher erkannt. Für eine
          verlässliche Auswertung braucht es mindestens {ANALYSIS.minRevolutions}. Bitte filme länger und achte
          darauf, dass Hüfte, Knie und Knöchel durchgehend gut sichtbar sind.
        </p>
      )}

      <table className="w-full overflow-hidden rounded-lg bg-white text-sm shadow-sm">
        <thead className="bg-slate-100 text-left text-xs text-slate-600">
          <tr>
            <th className="p-2 font-medium">Messwert</th>
            <th className="p-2 text-right font-medium">Median ± Streuung</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ key, label }) => (
            <tr key={key} className="border-t border-slate-100">
              <td className="p-2">{label}</td>
              <td className="p-2 text-right tabular-nums">{formatMetric(summary[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-slate-500">
        Streuung = Standardabweichung über die Umdrehungen. Eine große Streuung deutet auf unruhiges Treten oder
        unsichere Erkennung hin.
      </p>
    </div>
  )
}
