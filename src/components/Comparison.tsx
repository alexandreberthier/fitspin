import { useState } from 'react'
import { compareMeasurements, ratingFor, type ComparisonRow, type SavedMeasurement } from '../lib/history'
import { STATUS } from '../lib/status'
import type { BikeType } from '../settings'
import { formatDateTime, formatDelta, formatValue } from '../lib/format'

function StatusIcon({ row, value, bikeType }: { row: ComparisonRow; value: number | null; bikeType: BikeType | null }) {
  if (value === null) return null
  const rating = ratingFor(row.key, value, bikeType)
  if (!rating) return null
  const status = STATUS[rating]
  return (
    <span className="ml-1.5 text-xs" title={status.label} aria-label={status.label}>
      {status.icon}
    </span>
  )
}

interface Props {
  current: SavedMeasurement
  history: SavedMeasurement[]
}

/** Before/after table: this measurement vs. an earlier one (newest by default). */
export function Comparison({ current, history }: Props) {
  const earlier = history.filter((m) => m.id !== current.id)
  const [beforeId, setBeforeId] = useState<string | null>(null)
  const before = earlier.find((m) => m.id === beforeId) ?? earlier[0]

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Vorher / Nachher</h2>
      {!before ? (
        <p className="rounded-[2rem] bg-white/80 p-6">
          Das ist deine erste gespeicherte Messung. Stellst du etwas ein und misst neu, siehst du hier, was sich verändert
          hat.
        </p>
      ) : (
        <div className="rounded-[2rem] bg-white/80 p-5 sm:p-6">
          {earlier.length > 1 && (
            <label className="mb-4 flex flex-col gap-1.5 text-sm font-semibold sm:flex-row sm:items-center sm:gap-3">
              Vergleichen mit
              <select
                value={before.id}
                onChange={(e) => setBeforeId(e.target.value)}
                className="h-11 rounded-full border border-ink/15 bg-white px-4 font-normal sm:flex-1"
              >
                {earlier.map((m) => (
                  <option key={m.id} value={m.id}>
                    {formatDateTime(m.date)}
                    {m.note ? ` – ${m.note}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-soft">
                <tr>
                  <th className="py-2 pr-3 font-medium">Wert</th>
                  <th className="py-2 pr-3 font-medium">
                    Vorher
                    <span className="block font-normal">{formatDateTime(before.date)}</span>
                  </th>
                  <th className="py-2 pr-3 font-medium">
                    Jetzt
                    <span className="block font-normal">{formatDateTime(current.date)}</span>
                  </th>
                  <th className="py-2 text-right font-medium">Änderung</th>
                </tr>
              </thead>
              <tbody>
                {compareMeasurements(before, current).map((row) => (
                  <tr key={row.key} className="border-t border-line">
                    <td className="py-2.5 pr-3 font-semibold">{row.label}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">
                      {formatValue(row.before, row.unit)}
                      <StatusIcon row={row} value={row.before} bikeType={current.bikeType} />
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">
                      {formatValue(row.after, row.unit)}
                      <StatusIcon row={row} value={row.after} bikeType={current.bikeType} />
                    </td>
                    <td className="py-2.5 text-right font-semibold whitespace-nowrap tabular-nums">{formatDelta(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {before.note && <p className="mt-3 text-sm text-ink-soft">Notiz zur Vergleichsmessung: {before.note}</p>}
          <p className="mt-3 text-xs text-ink-soft">
            Kleine Unterschiede (ein, zwei Grad) liegen im Bereich der Messgenauigkeit. Am besten vergleichbar sind
            Messungen mit gleicher Kameraposition.
          </p>
        </div>
      )}
    </section>
  )
}
