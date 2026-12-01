import type { MetricSummary } from './analysis'
import type { ComparisonRow } from './history'

const DEGREES = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** "38,2°" – German decimal comma, one decimal place. */
export function formatDegrees(value: number): string {
  return `${DEGREES.format(value)}°`
}

/** "38,2° ± 1,4°" (median ± standard deviation), or "–" if not measurable. */
export function formatMetric(m: MetricSummary | null): string {
  return m ? `${formatDegrees(m.median)} ± ${formatDegrees(m.sd)}` : '–'
}

const DELTA_DEG = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})
const DELTA_MM = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })

export function formatValue(value: number | null, unit: '°' | 'mm'): string {
  if (value === null) return '–'
  return unit === '°' ? formatDegrees(value) : `${Math.round(value)} mm`
}

export function formatDelta(row: ComparisonRow): string {
  if (row.delta === null) return '–'
  return row.unit === '°' ? `${DELTA_DEG.format(row.delta)}°` : `${DELTA_MM.format(row.delta)} mm`
}

/** Video time as "m:ss", e.g. "3:12". */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Rough remaining time: "noch ca. 40 s" (in steps of 10 s) or "noch ca. 3 Min.". */
export function formatRemaining(seconds: number): string {
  const tens = Math.max(10, Math.ceil(seconds / 10) * 10)
  return tens < 60 ? `noch ca. ${tens} s` : `noch ca. ${Math.ceil(seconds / 60)} Min.`
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
