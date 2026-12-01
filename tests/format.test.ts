import { describe, expect, it } from 'vitest'
import { formatClock, formatDegrees, formatMetric, formatRemaining } from '../src/lib/format'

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

  it('formats video times as m:ss', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(65.4)).toBe('1:05')
    expect(formatClock(192)).toBe('3:12')
  })

  it('rounds the remaining time up to 10 s or whole minutes', () => {
    expect(formatRemaining(3)).toBe('noch ca. 10 s')
    expect(formatRemaining(41)).toBe('noch ca. 50 s')
    expect(formatRemaining(55)).toBe('noch ca. 1 Min.')
    expect(formatRemaining(61)).toBe('noch ca. 2 Min.')
    expect(formatRemaining(180)).toBe('noch ca. 3 Min.')
  })
})
