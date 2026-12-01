import { describe, expect, it } from 'vitest'
import type { CycleSummary, MetricSummary } from '../src/lib/analysis'
import {
  compareMeasurements,
  HISTORY_LIMIT,
  measurementFromSummary,
  parseHistory,
  ratingFor,
  upsertMeasurement,
  type SavedMeasurement,
} from '../src/lib/history'

const metric = (median: number): MetricSummary => ({ median, sd: 1.23, count: 6, values: [median] })

function summary(overrides: Partial<CycleSummary> = {}): CycleSummary {
  return {
    revolutions: Array(8).fill({ start: 0, end: 1, tdc: 0 }),
    rejectedRevolutions: 0,
    problem: null,
    pathAspect: 1,
    cameraWarning: false,
    ankleRadiusPx: 85,
    segments: { thigh: 290, shank: 290, torso: 300 },
    bdcTimes: [],
    tdcTimes: [],
    enoughRevolutions: true,
    validFrameShare: 1,
    cadenceRpm: 84.6,
    kneeAtBdc: metric(46.04),
    ankleAtBdc: metric(10),
    hipAtTdc: metric(60),
    shoulder: metric(90),
    back: metric(40),
    elbow: null,
    reachPx: 400,
    dropPx: 50,
    ...overrides,
  }
}

const meta = (id: string, date: string) => ({ id, date, source: 'live' as const, fileName: 'a.webm', note: '' })
const profile = { bikeType: 'road' as const, crankLengthMm: 170, saddleHeightMm: 742 }

describe('measurementFromSummary', () => {
  it('stores rounded values, cadence and mm measures (no video)', () => {
    const m = measurementFromSummary(summary(), profile, meta('1', '2026-12-01T10:00:00Z'))
    expect(m.values.kneeAtBdc).toEqual({ median: 46, sd: 1.2 })
    expect(m.values.elbow).toBeUndefined()
    expect(m.cadenceRpm).toBe(85)
    expect(m.revolutions).toBe(8)
    expect(m.reachMm).toBe(800) // 400 px × 2 mm/px
    expect(m.dropMm).toBe(100)
    expect(JSON.stringify(m)).not.toContain('blob')
  })

  it('has no mm measures without crank length', () => {
    const m = measurementFromSummary(summary(), { ...profile, crankLengthMm: null }, meta('1', '2026-12-01'))
    expect(m.reachMm).toBeNull()
  })
})

describe('history storage helpers', () => {
  const a = measurementFromSummary(summary(), profile, meta('a', '2026-12-01T10:00:00Z'))
  const b = measurementFromSummary(summary(), profile, meta('b', '2026-12-02T10:00:00Z'))

  it('keeps the newest first and replaces entries with the same id', () => {
    const history = upsertMeasurement(upsertMeasurement([], a), b)
    expect(history.map((m) => m.id)).toEqual(['b', 'a'])
    const updated = upsertMeasurement(history, { ...a, note: 'Sattel +5 mm' })
    expect(updated).toHaveLength(2)
    expect(updated.find((m) => m.id === 'a')!.note).toBe('Sattel +5 mm')
  })

  it('limits the number of entries', () => {
    let history: SavedMeasurement[] = []
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
      history = upsertMeasurement(history, { ...a, id: String(i), date: `2026-12-01T10:${String(i).padStart(2, '0')}:00Z` })
    }
    expect(history).toHaveLength(HISTORY_LIMIT)
    expect(history[0].id).toBe(String(HISTORY_LIMIT + 4)) // newest kept
  })

  it('survives broken or foreign storage content', () => {
    expect(parseHistory(null)).toEqual([])
    expect(parseHistory('kaputt')).toEqual([])
    expect(parseHistory('{"x":1}')).toEqual([])
    expect(parseHistory(JSON.stringify([a, { id: 3 }, { ...b, values: { kneeAtBdc: 'x' } }]))).toEqual([a])
  })
})

describe('compareMeasurements', () => {
  it('shows before, after and the difference per value', () => {
    const before = measurementFromSummary(summary(), profile, meta('a', '2026-12-01'))
    const after = measurementFromSummary(
      summary({ kneeAtBdc: metric(39.2), reachPx: 405 }),
      profile,
      meta('b', '2026-12-02'),
    )
    const rows = compareMeasurements(before, after)
    const knee = rows.find((r) => r.key === 'kneeAtBdc')!
    expect(knee).toMatchObject({ before: 46, after: 39.2, delta: -6.8, unit: '°' })
    expect(rows.find((r) => r.key === 'reachMm')).toMatchObject({ before: 800, after: 810, delta: 10, unit: 'mm' })
    expect(rows.find((r) => r.key === 'elbow')).toBeUndefined() // in neither measurement
  })
})

describe('ratingFor', () => {
  it('rates per bike type like the report does', () => {
    expect(ratingFor('kneeAtBdc', 46, null)).toBe('high')
    expect(ratingFor('hipAtTdc', 70, 'road')).toBe('high')
    expect(ratingFor('hipAtTdc', 70, 'gravel')).toBeNull()
    expect(ratingFor('back', 15, 'tt')).toBe('ok')
    expect(ratingFor('back', 15, 'road')).toBeNull()
    expect(ratingFor('reachMm', 800, 'tt')).toBeNull()
  })
})
