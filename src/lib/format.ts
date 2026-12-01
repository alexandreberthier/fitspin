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

const DEG = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const DELTA_DEG = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})
const DELTA_MM = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })

export function formatValue(value: number | null, unit: '°' | 'mm'): string {
  if (value === null) return '–'
  return unit === '°' ? `${DEG.format(value)}°` : `${Math.round(value)} mm`
}

export function formatDelta(row: ComparisonRow): string {
  if (row.delta === null) return '–'
  return row.unit === '°' ? `${DELTA_DEG.format(row.delta)}°` : `${DELTA_MM.format(row.delta)} mm`
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
