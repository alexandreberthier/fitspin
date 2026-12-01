import type { MetricSummary } from './analysis'

/** "38.2° ± 1.4°" (median ± standard deviation), or "–" if not measurable. */
export function formatMetric(m: MetricSummary | null): string {
  return m ? `${m.median.toFixed(1)}° ± ${m.sd.toFixed(1)}°` : '–'
}
