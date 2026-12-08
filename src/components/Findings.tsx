import type { Finding } from '../lib/analysis'
import { formatMetric } from '../lib/format'
import { findingStatus } from '../lib/status'
import { RangeBar } from './RangeBar'

interface Props {
  findings: Finding[]
}

export function Findings({ findings }: Props) {
  return (
    <ul className="flex flex-col gap-3">
      {findings.map((f) => {
        const status = f.rating ? findingStatus(f.rating, f.borderline, f.optional) : null
        return (
          <li key={f.id} className="rounded-[2rem] bg-white/80 p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-xl font-bold tracking-tight">{f.title}</h3>
              {status && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                >
                  <span aria-hidden="true">{status.icon}</span>
                  {status.label}
                </span>
              )}
            </div>
            {f.metric && (
              <RangeBar value={f.metric.median} spread={f.metric.sd} range={f.range} target={f.target} />
            )}
            <p className="text-sm text-ink-soft">
              Gemessen: <span className="font-semibold text-ink tabular-nums">{formatMetric(f.metric)}</span>
              {' · '}Richtwert: {f.reference}
            </p>
            <p className="mt-3">{f.text}</p>
            {f.source && <p className="mt-2 text-xs text-ink-soft">Quelle: {f.source}</p>}
          </li>
        )
      })}
    </ul>
  )
}
