import type { Rating } from './analysis'

/** Display of a rating – always icon + text, never colour alone. */
export const STATUS: Record<Rating, { icon: string; label: string; className: string }> = {
  ok: { icon: '✓', label: 'im Richtwert', className: 'bg-sage text-forest' },
  low: { icon: '▼', label: 'unter Richtwert', className: 'bg-peach text-ink' },
  high: { icon: '▲', label: 'über Richtwert', className: 'bg-peach text-ink' },
  info: { icon: 'i', label: 'nur Info', className: 'bg-line text-ink-soft' },
}
