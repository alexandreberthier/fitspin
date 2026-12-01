import { describe, expect, it } from 'vitest'
import { formatDegrees, formatMetric } from '../src/lib/format'

describe('format', () => {
  it('uses a German decimal comma and one decimal place', () => {
    expect(formatDegrees(38.24)).toBe('38,2°')
    expect(formatDegrees(5)).toBe('5,0°')
    expect(formatDegrees(-3.06)).toBe('-3,1°')
  })

  it('formats median ± spread, or a dash if missing', () => {
    expect(formatMetric({ median: 38.2, sd: 1.43, count: 6, values: [] })).toBe('38,2° ± 1,4°')
    expect(formatMetric(null)).toBe('–')
  })
})
