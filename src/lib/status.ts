import type { Rating } from './analysis'

/** Display of a rating – always icon + text, never colour alone. */
export const STATUS: Record<Rating, { icon: string; label: string; className: string }> = {
  ok: { icon: '✓', label: 'im Richtwert', className: 'bg-leaf-soft text-deep' },
  low: { icon: '▼', label: 'unter Richtwert', className: 'bg-brand-soft text-ink' },
  high: { icon: '▲', label: 'über Richtwert', className: 'bg-brand-soft text-ink' },
  info: { icon: 'i', label: 'nur Info', className: 'bg-line text-ink-soft' },
}
