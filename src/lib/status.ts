import type { Rating } from './analysis'

export interface StatusDisplay {
  icon: string
  label: string
  className: string
}

/** Display of a rating – always icon + text, never colour alone. */
export const STATUS: Record<Rating, StatusDisplay> = {
  ok: { icon: '✓', label: 'im Richtwert', className: 'bg-leaf-soft text-deep' },
  low: { icon: '▼', label: 'unter Richtwert', className: 'bg-brand-soft text-ink' },
  high: { icon: '▲', label: 'über Richtwert', className: 'bg-brand-soft text-ink' },
  info: { icon: 'i', label: 'nur Info', className: 'bg-line text-ink-soft' },
}

/**
 * Display of a rating that may be borderline (bound within the spread): "knapp …", or optional
 * (more upright than the range, fine for comfort).
 */
export function findingStatus(rating: Rating, borderline = false, optional = false): StatusDisplay {
  const base = STATUS[rating]
  if (optional && !borderline) return { ...base, label: 'aufrecht – für Komfort ok', className: 'bg-sun-soft text-ink' }
  if (!borderline || rating === 'info') return base
  if (rating === 'ok') return { ...base, label: 'knapp im Richtwert' }
  return { ...base, label: `knapp ${base.label}`, className: 'bg-sun-soft text-ink' }
}
