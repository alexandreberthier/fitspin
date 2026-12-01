import type { MetricSummary } from './analysis'

const DEGREES = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** "38,2°" – German decimal comma, one decimal place. */
export function formatDegrees(value: number): string {
  return `${DEGREES.format(value)}°`
}

/** "38,2° ± 1,4°" (median ± standard deviation), or "–" if not measurable. */
export function formatMetric(m: MetricSummary | null): string {
  return m ? `${formatDegrees(m.median)} ± ${formatDegrees(m.sd)}` : '–'
}
