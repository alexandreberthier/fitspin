import type { Finding, Rating } from '../lib/analysis'
import { formatMetric } from '../lib/format'

const BADGE: Record<Rating, { icon: string; label: string; className: string }> = {
  ok: { icon: '✓', label: 'im Richtwert', className: 'bg-emerald-100 text-emerald-900' },
  low: { icon: '▼', label: 'unter Richtwert', className: 'bg-amber-100 text-amber-900' },
  high: { icon: '▲', label: 'über Richtwert', className: 'bg-amber-100 text-amber-900' },
  info: { icon: 'i', label: 'nur Info', className: 'bg-slate-100 text-slate-700' },
}

interface Props {
  findings: Finding[]
}

export function Findings({ findings }: Props) {
  return (
    <ul className="flex flex-col gap-3">
      {findings.map((f) => {
        const badge = f.rating ? BADGE[f.rating] : null
        return (
          <li key={f.id} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-semibold">{f.title}</h3>
              {badge && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                  <span aria-hidden="true">{badge.icon}</span>
                  {badge.label}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Gemessen: <span className="font-medium tabular-nums text-slate-800">{formatMetric(f.metric)}</span>
              {' · '}Richtwert: {f.reference}
            </p>
            <p className="mt-2 text-sm">{f.text}</p>
          </li>
        )
      })}
    </ul>
  )
}
